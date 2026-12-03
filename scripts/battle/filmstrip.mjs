#!/usr/bin/env node
// The film strip of one effect (docs/art/battle-craft-plan.md, BC2): the effects bench (`/battle-lab?bench`)
// opened in Chromium at phone size, its clock stepped by a fixed interval, and twelve frames laid on one
// contact sheet with the millisecond under each. The bench stops the game's loop and pins `Date.now` and
// `Math.random` while it films, so two runs of one effect give the same sheet.
//
//   node scripts/battle/filmstrip.mjs spell:pummel:v1                       # artifacts/filmstrips/pummel.png
//   node scripts/battle/filmstrip.mjs spell:quill_shot:v1 --actor a2 --targets b1,b3 --speed 2 --out sheet.png
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --fizzle              # the spell fizzles
//   node scripts/battle/filmstrip.mjs spell:hateful_sacrifice:v1 --wound    # its caster pays in blood
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --damage 8 --defeat   # a heavy blow that defeats its target
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7     # the cast is a critical: the field says Crit! beside its caster
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --at 860,900,1040     # frames at these times, after the first
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --viewport 320x740    # on the small phone; 1440x1000 is the desktop
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --actor b3 --targets a1 --field 336   # the field as short as the live page's on a 568 px phone
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --motion              # and, beside the sheet, how the figures and the view stand at each frame
//   node scripts/battle/filmstrip.mjs spell:pummel:v1 --round 12            # on the ground as it stands at round 12
//   node scripts/battle/filmstrip.mjs --still --interval 1000               # the field at rest: the ground alone
//   node scripts/battle/filmstrip.mjs --all --out artifacts/filmstrips      # one sheet an entry
//
// `--crit` sets the frame's `crit` from the impact until the result leaves, as the live page does, and the cue's roll.
// Its sheet is not spread evenly: its twelve frames are the times the word's storyboard reads (docs/art/storyboards/
// movement.md, "A critical's word", On the film strip), which are 860, 900, 1040, 1160, 1800, 2600, 3000 and 3100 ms,
// and with them 0 and 600 (the windup, no word), 840 (the contact) and 3040 (the result leaves). At another speed they
// are the same moments, on whole ticks. `--interval` or `--frames` with it spreads the frames evenly instead, and `--at`
// names other times. A critical punches the zoom only on a blow that took health: say `--damage` with it. Less motion
// has no flag here: the bench's own setting plays it, and `studio/browser/battle-playback.spec.js` pictures it.
//
// `--field` sets the field's height in pixels, the bench's controls under it pushed out of the picture: the live page's
// field is 336 px tall on a phone 568 px tall, at 320 and at 390 (docs/art/storyboards/movement.md, "A critical's word"),
// where the bench's own field, its controls under it, lays the figures out as a short landscape row (#1362).
//
// It serves `table/` itself; the bundle must be built first (`npm --prefix battle run build`).

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FILM_TICK_MS } from '../../table/battle-bench.js';
import { playbackRate } from '../../table/battle-timing.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PHONE = { width: 390, height: 844 };
const COLUMNS = 4;
// Under this width the film is a phone's or a tablet's, with touch, as the browser suite's projects; from it on, a desktop's.
const DESKTOP_FROM = 1000;

// The frames of a critical's word, in ms of the play at 1× (the storyboard's On the film strip): the play's first
// frame and the windup, with no word; the contact, where it enters; its entry with the view's punch; the word at rest
// while a melee caster comes home; the settle; the frame the result leaves on, and one after.
export const CRIT_FILM_MS = Object.freeze([0, 600, 840, 860, 900, 1040, 1160, 1800, 2600, 3000, 3040, 3100]);

const onTicks = times => times.every(ms => Number.isInteger(ms) && ms >= 0 && ms % FILM_TICK_MS === 0);

/** When each frame after the first is taken, in ms of the bench's clock: the times asked, or `frames` of them an interval apart. */
export function filmTimes({ at, frames = 12, interval } = {}, spread) {
  if (!at) return Array.from({ length: frames - 1 }, (_, index) => (index + 1) * (interval ?? spread));
  if (!onTicks(at)) throw new Error(`The frames' times are multiples of ${FILM_TICK_MS} ms.`);
  return at.filter(ms => ms > 0);
}

/** Open the bench on a page and wait for its scene. `base` is where the laboratory's page is served. */
export async function openBench(page, base) {
  const address = new URL(base, 'http://localhost');
  const joint = address.search ? '&' : '?';
  await page.goto(address.searchParams.has('bench') ? base : `${base}${joint}bench`);
  await page.locator('#lab[data-bench][data-ready="true"]').waitFor();
  // The effects kit arrives after the first frame: a film that started before it would show a staged spell as
  // its motif. `missing` is an answer too: the kit's bundle was not built, and the motifs are what plays.
  await page.locator('#lab[data-kit]').waitFor();
}

/** Give the bench's field `height` pixels, whatever the viewport leaves it, and wait for the scene to lay it out. */
export async function setFieldHeight(page, height) {
  await page.evaluate(rows => {
    document.querySelector('#lab').style.gridTemplateRows = rows;
    window.dispatchEvent(new Event('resize'));
  }, `56px ${height}px auto`);
  await page.waitForFunction(asked => Math.round(document.querySelector('#battle-zone canvas')?.getBoundingClientRect().height ?? 0) === asked, height);
}

/**
 * Film one effect on an open bench: `frames` pictures of the field, `interval` milliseconds of the bench's clock
 * apart, the first at 0. Returns [{ ms, stage, png }] with the film's `title`, and leaves the bench at rest with its loop running.
 */
export async function filmFrames(page, { spell, actor, targets, speed, outcome = 'played', wound = false, crit = false, damage = null, defeat = false, round = 1, still = false, frames = 12, interval, at } = {}) {
  // Refused before the film starts: a started film has stopped the bench's loop.
  if (interval !== undefined && interval % FILM_TICK_MS !== 0) throw new Error(`The interval must be a multiple of ${FILM_TICK_MS} ms.`);
  filmTimes({ at }, 0);
  // The outcome and the wound are asked each time: a sheet never inherits the last one's.
  // The round's scenery is asked for before the film and waited for: a plate that arrived mid-film would change
  // the sheet from one run to the next.
  await page.evaluate(asked => window.battleBench.choose({ round: asked }), round);
  await page.waitForFunction(() => !window.battleBench.loading());
  const started = await page.evaluate(options => window.battleBench.film.start(options), { spell, actor, targets, speed, outcome, wound, crit, damage, defeat, round, still });
  const times = filmTimes({ at, frames, interval }, started.interval);
  const field = page.locator('#battle-zone');
  // What a sheet cannot show (a breath of a pixel, a tremor of the view) is read from the scene at each frame.
  const motion = () => page.evaluate(() => window.battleBench.motion());
  const shots = [{ ms: 0, stage: started.stage, png: await field.screenshot(), motion: await motion() }];
  let title = '';
  try {
    // One frame after the other, on purpose: each advances the bench's clock before its picture is taken.
    for (const time of times) {
      const { elapsed, stage } = await page.evaluate(ms => window.battleBench.film.advance(ms), time - shots.at(-1).ms);
      shots.push({ ms: elapsed, stage, png: await field.screenshot(), motion: await motion() });
    }
    // What the bench played, read while the film still runs: stopping it ends a film of the field at rest, and
    // the bench would name the spell it has chosen instead.
    title = await page.evaluate(() => window.battleBench.title());
  } finally {
    await page.evaluate(() => window.battleBench.film.stop());
  }
  return Object.assign(shots, { title });
}

const escape = text => String(text).replace(/[&<>"]/g, mark => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[mark]);

/** Lay the frames on one sheet, the millisecond and the stage under each, and return it as a PNG. */
export async function contactSheet(context, shots, { title = '', columns = COLUMNS } = {}) {
  const cells = shots.map(({ ms, stage, png }) =>
    `<figure><img src="data:image/png;base64,${png.toString('base64')}"><figcaption><b>${ms} ms</b> ${escape(stage)}</figcaption></figure>`).join('');
  const page = await context.newPage();
  try {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body { margin: 0; padding: 12px; background: #0b1519; color: #ece9dc; font: 13px system-ui, sans-serif; width: max-content; }
      h1 { font-size: 15px; font-weight: 600; margin: 0 0 10px; }
      main { display: grid; grid-template-columns: repeat(${columns}, auto); gap: 8px; }
      figure { margin: 0; } img { display: block; }
      figcaption { padding: 4px 2px 0; color: #adb8bd; } b { color: #e7c183; }
    </style><h1>${escape(title)}</h1><main>${cells}</main>`);
    return await page.locator('body').screenshot();
  } finally {
    await page.close();
  }
}

/** One effect, filmed and laid out: the PNG of its contact sheet. */
export async function filmSheet(page, options = {}) {
  return (await filmRecord(page, options)).sheet;
}

/**
 * The sheet, and beside it what no sheet can show: at each frame, how every figure stands (its place from its
 * home, its lean, its scale over its own, its alpha) and what the view does (its trauma, its offset, its zoom).
 */
export async function filmRecord(page, options = {}) {
  const shots = await filmFrames(page, options);
  // The title is what the bench played, read back from it: the spell, its mutation, the outcome and the speed.
  const { title } = shots;
  const sheet = await contactSheet(page.context(), shots, { title, columns: options.columns });
  return { sheet, motion: { title, frames: shots.map(({ ms, stage, motion }) => ({ ms, stage, ...motion })) } };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** Serve `table/` on a free local port, as the host does for what the laboratory loads. */
export async function serveTable() {
  const table = join(root, 'table');
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const file = resolve(table, `.${pathname === '/battle-lab' ? '/battle-lab.html' : pathname}`);
    if (!file.startsWith(`${table}/`)) { response.writeHead(404).end(); return; }
    try {
      const content = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(content);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { base: `http://127.0.0.1:${server.address().port}/battle-lab`, close: () => new Promise(done => server.close(done)) };
}

// The browser suite's pinned Playwright when it is installed, or the machine's own.
export function playwright() {
  for (const from of [join(root, 'studio/browser/package.json'), import.meta.url]) {
    try { return createRequire(from)('playwright'); } catch { /* try the next one */ }
  }
  throw new Error('Playwright is not installed: run `npm --prefix studio/browser ci --ignore-scripts`.');
}

// The flags that take no value, and what each sets: on the options, or on the film.
const SWITCHES = {
  '--all': options => { options.all = true; },
  '--motion': options => { options.motion = true; },
  '--fizzle': (_, film) => { film.outcome = 'fizzled'; },
  '--wound': (_, film) => { film.wound = true; },
  '--crit': (_, film) => { film.crit = true; },
  '--defeat': (_, film) => { film.defeat = true; },
  '--still': (_, film) => { film.still = true; },
};

// The flags that take a value, and where it goes.
const VALUED = {
  '--out': (text, options) => { options.out = text; },
  '--url': (text, options) => { options.base = text; },
  '--actor': (text, _, film) => { film.actor = text; },
  '--targets': (text, _, film) => { film.targets = text.split(',').filter(Boolean); },
  '--at': (text, _, film) => {
    film.at = text.split(',').filter(Boolean).map(Number);
    if (!film.at.length || !onTicks(film.at)) throw new Error(`--at names the frames' times, multiples of ${FILM_TICK_MS} ms: 860,900,1040.`);
    if (film.at.some((ms, index) => index > 0 && ms <= film.at[index - 1])) throw new Error('--at names rising times.');
  },
  '--viewport': (text, options) => {
    const [width, height] = /^(\d+)x(\d+)$/.exec(text)?.slice(1).map(Number) ?? [];
    if (!width || !height) throw new Error('--viewport is a width and a height in pixels: 320x740.');
    options.viewport = { width, height };
  },
  '--field': (text, options) => {
    options.field = Number(text);
    if (!Number.isInteger(options.field) || options.field < 120) throw new Error('--field is the field\'s height, a whole number of pixels from 120.');
  },
  '--damage': (text, _, film) => {
    film.damage = Number(text);
    if (!Number.isInteger(film.damage) || film.damage < 0) throw new Error('--damage is a whole number of health points.');
  },
};
for (const flag of ['--speed', '--frames', '--interval', '--columns', '--scale', '--round']) {
  VALUED[flag] = (text, options, film) => {
    const number = Number(text);
    if (!Number.isFinite(number) || number <= 0) throw new Error(`${flag} needs a positive number.`);
    if (flag === '--scale') options.scale = number; else film[flag.slice(2)] = number;
  };
}

// What the flags cannot say alone: the ones that do not go together.
function refuseConflicts(options, film) {
  if (film.still) {
    // The field at rest plays no spell: nothing that tells a play goes with it.
    if (options.all || options.spells.length > 0) throw new Error('--still films the field at rest: it names no effect and takes no --all.');
    if (film.outcome || film.wound || film.crit || film.defeat || 'damage' in film) throw new Error('--still plays nothing: no --fizzle, --wound, --crit, --damage or --defeat.');
  } else if (options.all === options.spells.length > 0) throw new Error('Name one or more effects (spell:pummel:v1), --all, or --still.');
  if (film.round !== undefined && (!Number.isInteger(film.round) || film.round > 30)) throw new Error('--round is a whole round, 1 to 30.');
  // The live page draws no outcome with a fizzle (`actionCue`): a wound with one would film what never plays.
  if (film.outcome === 'fizzled' && film.wound) throw new Error('--fizzle and --wound do not go together: a fizzle is drawn with no outcome.');
  if (film.outcome === 'fizzled' && (film.defeat || 'damage' in film)) throw new Error('--fizzle goes with no --damage and no --defeat: a fizzle harms nobody.');
  if (film.outcome === 'fizzled' && film.crit) throw new Error('--fizzle and --crit do not go together: a fizzle is no critical.');
  if (film.at && (film.interval !== undefined || film.frames !== undefined)) throw new Error('--at names every frame: it goes with no --interval and no --frames.');
  if (film.speed !== undefined && ![0.5, 1, 2].includes(film.speed)) throw new Error('--speed is 0.5, 1 or 2, as the page offers.');
  if (film.interval !== undefined && film.interval % FILM_TICK_MS !== 0) throw new Error(`--interval is a multiple of ${FILM_TICK_MS} ms.`);
  // The bench's header takes 56 px above the field (setFieldHeight): a taller field would run off the picture.
  if (options.field && options.field > options.viewport.height - 56) throw new Error('--field is no taller than the viewport less the bench\'s 56 px header.');
  if (options.out?.endsWith('.png') && (options.all || options.spells.length > 1)) throw new Error('--out names a folder when several effects are filmed.');
}

export function parseArguments(argv) {
  const options = { spells: [], all: false, out: null, base: null, scale: 1, motion: false, viewport: PHONE };
  const film = {};
  for (let index = 0; index < argv.length; index++) {
    const word = argv[index];
    if (Object.hasOwn(SWITCHES, word)) SWITCHES[word](options, film);
    else if (Object.hasOwn(VALUED, word)) {
      index += 1;
      if (index >= argv.length) throw new Error(`${word} needs a value.`);
      VALUED[word](argv[index], options, film);
    } else if (word.startsWith('--')) throw new Error(`Unknown option ${word}.`);
    else options.spells.push(word);
  }
  refuseConflicts(options, film);
  // A critical's sheet shows its word's moments unless the caller spreads or names the frames. A speed shortens the
  // play, so the same moments come sooner: each on the first tick at or after it.
  if (film.crit && !film.at && film.interval === undefined && film.frames === undefined) {
    const rate = playbackRate(film.speed ?? 1);
    film.at = [...new Set(CRIT_FILM_MS.map(ms => Math.ceil(ms / rate / FILM_TICK_MS) * FILM_TICK_MS))];
  }
  return { ...options, film };
}

/** The motion of a film as JSON Lines, read down by a person or line by line by a script: the title, then a frame a line. */
export function motionLines({ title, frames }) {
  return `${JSON.stringify({ title })}\n${frames.map(frame => JSON.stringify(frame)).join('\n')}\n`;
}

// A fizzle's or a wound's sheet beside the spell's own, not over it.
export function fileName(spell, { outcome, wound, crit, damage = null, defeat, round, still } = {}) {
  const asked = [outcome === 'fizzled' ? 'fizzled' : null, wound ? 'wound' : null, crit ? 'crit' : null, damage, defeat ? 'defeat' : null, round > 1 ? `round${round}` : null];
  return `${[still ? 'ground' : spell.split(':')[1] ?? spell, ...asked.filter(one => one !== null)].join('-')}.png`;
}

async function main(argv) {
  const options = parseArguments(argv);
  const { chromium } = playwright();
  const served = options.base ? null : await serveTable();
  // The launch is inside the cleanup: a browser that does not start must still close the server, or the
  // script prints its error and never exits.
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.STUDIO_CHROMIUM || undefined });
    const touch = options.viewport.width < DESKTOP_FROM;
    const context = await browser.newContext({ viewport: options.viewport, deviceScaleFactor: options.scale, isMobile: touch, hasTouch: touch });
    const page = await context.newPage();
    await openBench(page, options.base ?? served.base);
    if (options.field) await setFieldHeight(page, options.field);
    const all = options.all ? await page.evaluate(() => window.battleBench.entries.map(one => one.id)) : options.spells;
    // The field at rest is one film, of no effect.
    const spells = options.film.still ? [undefined] : all;
    const single = Boolean(options.out?.endsWith('.png'));
    const folder = single ? null : resolve(options.out ?? join(root, 'artifacts/filmstrips'));
    // One effect after the other, on purpose: they are all filmed on the one bench this page holds.
    for (const spell of spells) {
      const { sheet, motion } = await filmRecord(page, { ...options.film, spell });
      const path = single ? resolve(options.out) : join(folder, fileName(spell ?? '', options.film));
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, sheet);
      console.log(path);
      if (options.motion) {
        const beside = path.replace(/\.png$/, '.motion.jsonl');
        await writeFile(beside, motionLines(motion));
        console.log(beside);
      }
    }
  } finally {
    await browser?.close();
    await served?.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
