#!/usr/bin/env node
// The journey film and its measures (docs/art/ux-craft-plan.md, UX2): one journey walked in Chromium as a new
// player would, on the built showcase and a real table host with developer accounts, at 320 by 568 and 390 by
// 844. For each width it writes a contact sheet, the screens in order, numbered and named, and a file of
// measures, a line a screen. Two walks of one journey give the same measures.
//
//   node scripts/ux/journey.mjs doors                         # artifacts/journeys/doors-390.png, doors-390.measures.jsonl, and -320
//   node scripts/ux/journey.mjs --all --out <folder>          # every journey
//   node scripts/ux/journey.mjs lobby --width 390             # one width
//   node scripts/ux/journey.mjs match windows --width 700     # a journey walked wide too: 700 by 900, or 1280 by 800
//   node scripts/ux/journey.mjs match --width 844             # a phone held sideways: 844 by 390, or 568 by 320
//   node scripts/ux/journey.mjs lobby --strip create-window   # one interaction across time: lobby-create-window-390.png
//   node scripts/ux/journey.mjs --paint                       # the first paints on a slow phone: paint.json, held to
//                                                             # docs/art/page-budget.json (exit 1 when one is over)
//   node scripts/ux/journey.mjs --all --less-motion           # under the system's less motion: doors-390-less.png and
//                                                             # .measures.jsonl, each screen with what travelled (UX14)
//   node scripts/ux/journey.mjs --list                        # the journeys, their screens and their strips
//
// It needs the engine built, the content consolidated, the battle bundle and the browser suite's Playwright.

import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JOURNEYS } from './journeys.mjs';
import { checkScreen } from './access.mjs';
import { AXE_TAGS, TARGET, TARGET_MINIMUM, TEXT_FLOOR, axeInPage, measureInPage, measuresLines, watchShiftInPage } from './measures.mjs';
import { PAINT_RUNS, judgePaints, paints } from './paint.mjs';
import { measureContrast } from './contrast.mjs';
import { lessMotionFaults, travelWatchedInPage, watchTravel } from './motion.mjs';
import { installSeatViews } from '../../studio/browser/seat-views.js';
import { BETWEEN, DESKTOP, SIDEWAYS, VIEWPORTS, buildShowcase, missing, raiseSet, root } from './set.mjs';

export { BETWEEN, DESKTOP, SIDEWAYS, VIEWPORTS } from './set.mjs';
/** Under this width a walk is a phone's, with a finger; from it, a desktop's, with a mouse. */
const DESKTOP_FROM = 760;
/** At this height or less a window is a phone held sideways, touched whatever its width (`SIDEWAYS`). */
const SIDEWAYS_TALL = 500;

/** A walker's browser at one size: a phone touched, upright or sideways; a desktop pointed at. */
export function contextOptions(viewport) {
  const phone = viewport.width < DESKTOP_FROM || viewport.height <= SIDEWAYS_TALL;
  return { viewport, isMobile: phone, hasTouch: phone };
}
const COLUMNS = 5;
/** A page taller than this many screens is cut on its sheet, and its caption says how tall it is. */
const SCREENS_SHOWN = 3;
const STOP = Symbol('the strip is filmed');

// The browser suite's pinned Playwright when it is installed, or the machine's own; and its axe, when it has one.
const sources = [join(root, 'studio/browser/package.json'), import.meta.url];
function playwright() {
  for (const from of sources) {
    try { return createRequire(from)('playwright'); } catch { /* try the next one */ }
  }
  throw new Error('Playwright is not installed: run `npm --prefix studio/browser ci --ignore-scripts`.');
}
export async function axeSource() {
  for (const from of sources) {
    try { return await readFile(createRequire(from).resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* try the next one */ }
  }
  return null;
}

/** How many reads, 250 ms apart, a screen has to measure the same twice. */
const SETTLE_READS = 40;

/**
 * Wait until the screen measures the same twice: its fonts, its pictures and what the host sent are in. A screen
 * still moving after SETTLE_READS reads stops the walk: it is not measured as if it had come to rest (#1093).
 */
export async function settle(page) {
  await page.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].filter(image => image.loading !== 'lazy' && !image.complete)
    .map(image => new Promise(done => { image.addEventListener('load', done, { once: true }); image.addEventListener('error', done, { once: true }); })))));
  const read = () => page.evaluate(measureInPage, { floor: TEXT_FLOOR, target: TARGET, minimum: TARGET_MINIMUM });
  let last = JSON.stringify(await read()), calm = 0;
  for (let tries = 0; calm < 2 && tries < SETTLE_READS; tries++) {
    await page.waitForTimeout(250);
    const now = JSON.stringify(await read());
    calm = now === last ? calm + 1 : 0;
    last = now;
  }
  if (calm < 2) throw new Error(`The screen never came to rest in ${SETTLE_READS} reads: its last measures were ${last}`);
  return JSON.parse(last);
}

async function picture(page, measures, viewport, asSeen = false) {
  // A screen the walk names `asSeen` (a section of a long page it scrolled to) is pictured as the visitor sees it.
  if (measures.window || measures.height <= viewport.height || asSeen) return page.screenshot();
  return page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: viewport.width, height: Math.min(measures.height, SCREENS_SHOWN * viewport.height) } });
}

/**
 * One interaction across time. Animations are stopped and every timer set from here on is held, then the
 * interaction is made and the page is stepped `interval` ms at a time: two films give the same frames.
 */
async function film(page, act, { frames = 12, interval = 40 } = {}) {
  const session = await page.context().newCDPSession(page);
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: 0 });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const step = ms => page.evaluate(at => {
    const born = (globalThis.__journeyBorn ??= new WeakMap());
    const all = document.getAnimations();
    for (const one of all) {
      if (!born.has(one)) born.set(one, at);
      one.currentTime = at - born.get(one);
    }
    return all.filter(one => one.playState !== 'finished').length;
  }, ms);
  const shots = [];
  await step(0);
  shots.push({ ms: 0, animating: 0, png: await page.screenshot() });
  await act();
  for (let frame = 1; frame < frames; frame++) {
    const ms = frame * interval;
    await page.clock.runFor(interval);
    const animating = await step(ms);
    shots.push({ ms, animating, png: await page.screenshot() });
  }
  return shots;
}

/**
 * Walk one journey at one size on a browser. Returns its screens in the order reached, each { name, staged,
 * measures, png }, with `blocked`, the choices it had to make by script; or, with `strip`, the frames of that
 * interaction. It throws when the walk misses a screen it
 * names or reaches one it does not. `scale` is the screen's density: 1 for a sheet, 2 for a picture a page shows.
 */
export async function walkJourney(browser, journey, viewport, { showcase, axe = null, access = false, lessMotion = false, strip = null, frames, interval, scale = 1 } = {}) {
  const filmed = strip ? journey.strips?.[strip] : null;
  if (strip && !filmed) throw new Error(`The ${journey.id} journey has no strip named ${strip}: ${Object.keys(journey.strips ?? {}).join(', ') || 'none'}.`);
  const set = await raiseSet(showcase);
  const contexts = [], watches = [];
  const person = async () => {
    // UX_JOURNEY_VIDEO=<folder> records each person's walk in real time, a clip of a stage's interaction (UX7-UX12).
    const video = process.env.UX_JOURNEY_VIDEO ? { recordVideo: { dir: join(process.env.UX_JOURNEY_VIDEO, String(viewport.width)), size: viewport } } : {};
    // `lessMotion`: the system's wish for less motion, the one every page reads (ADR 0197), and what travels kept.
    const context = await browser.newContext({ ...contextOptions(viewport), deviceScaleFactor: scale, ...video, ...(lessMotion ? { reducedMotion: 'reduce' } : {}) });
    await context.addInitScript(watchShiftInPage);
    if (lessMotion) watches.push(await watchTravel(context));
    // The seat's views as the page reads them, for the walks that play (studio/browser/seat-views.js).
    await context.addInitScript(`(${installSeatViews})(window, ${JSON.stringify({ seats: ['player1', 'player2'] })});`);
    contexts.push(context);
    return context.newPage();
  };
  const screens = [], blocks = [];
  let shots = null;
  try {
    const page = await person();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const walk = {
      page, set, viewport, person,
      seen: name => screens.some(screen => screen.name === name),
      // A choice the page left out of a player's reach: said once, with the screen it follows.
      blocked: async what => { const line = `after ${screens.at(-1)?.name ?? 'the start'}: ${what} could not be pressed`; if (!blocks.includes(line)) blocks.push(line); },
      // The screen a player is on now: settled, measured, pictured. `staged` says the walk opened it itself;
      // `asSeen` pictures the viewport where the page is scrolled, not the page from its top.
      async screen(name, { staged = false, on = page, asSeen = false } = {}) {
        if (!journey.screens.includes(name)) throw new Error(`The ${journey.id} journey reached "${name}", which it does not name.`);
        if (walk.seen(name)) throw new Error(`The ${journey.id} journey reached "${name}" twice.`);
        const measures = await settle(on);
        // What moved across the screen on the way here, under less motion (UX14): none is what a walk is held to.
        // Every person's pages are drained, so a page left behind or the friend's own says what moved on it.
        if (lessMotion) {
          if (!(await on.evaluate(travelWatchedInPage))) throw new Error(`${name}: the watch of less motion is not on this page, so nothing it read could be called still.`);
          measures.travel = [...new Set(watches.flatMap(watch => watch.take()))].sort((a, b) => a.localeCompare(b));
        }
        if (filmed?.at === name) {
          // What the strip needs on the screen before its first frame (a count that arrives by the stream), then its act.
          await filmed.before?.({ ...walk, page: on });
          shots = await film(on, () => filmed.act({ ...walk, page: on }), { frames, interval });
          throw STOP;
        }
        // Words on a painting hold 4.5:1 against its lightest pixel under them (contrast.mjs): on every screen that lays some.
        const contrast = await measureContrast(on);
        if (contrast) measures.contrast = contrast;
        if (axe) {
          await on.evaluate(axe);
          measures.axe = await on.evaluate(axeInPage, AXE_TAGS);
        }
        // UX13: the checks of accessibility, beside the measures and never in them, so a walk's line stays the same.
        const checks = access && axe ? await checkScreen(on, AXE_TAGS) : undefined;
        screens.push({ name, staged, measures, ...(checks ? { checks } : {}), png: await picture(on, measures, viewport, asSeen) });
      },
    };
    try { await journey.walk(walk); } catch (error) {
      if (error !== STOP && process.env.UX_JOURNEY_DEBUG) await page.screenshot({ path: process.env.UX_JOURNEY_DEBUG }).catch(() => {});
      if (error !== STOP) throw new Error(`The ${journey.id} journey stopped after "${screens.at(-1)?.name ?? 'nothing'}" at ${viewport.width} px: ${error.message}`, { cause: error });
    }
    return ended(journey, { strip, shots, screens, errors, blocks });
  } finally {
    for (const context of contexts) await context.close().catch(() => {});
    await set.close();
  }
}

/**
 * What a walk or a strip returns once it has ended: its screens, or the strip's frames, carrying what it pressed by
 * script. It throws when a screen it names was missed, when the strip's screen was never reached, or when the page
 * threw: a strip whose page threw does not write its sheet as if nothing happened (#1093).
 */
export function ended(journey, { strip = null, shots = null, screens, errors, blocks }) {
  if (strip && !shots) throw new Error(`The ${journey.id} journey never reached "${journey.strips[strip].at}", where ${strip} is filmed.`);
  if (!strip) {
    const missed = journey.screens.filter(name => !screens.some(screen => screen.name === name));
    if (missed.length) throw new Error(`The ${journey.id} journey never reached: ${missed.join(', ')}.`);
  }
  if (errors.length) throw new Error(`The ${journey.id} journey's page threw: ${errors.join(' | ')}`);
  // What the walk could not press rides on the screens: a walk with none is one a player can make.
  return walked(strip ? shots : screens, blocks);
}

const escape = text => String(text).replace(/[&<>"]/g, mark => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[mark]);

/** Lay pictures on one sheet, a caption under each, and return it as a PNG. */
export async function contactSheet(browser, cells, { title, columns = COLUMNS, width }) {
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  const page = await context.newPage();
  try {
    const figures = cells.map(({ png, caption, note }) =>
      `<figure><img src="data:image/png;base64,${png.toString('base64')}"><figcaption><b>${escape(caption)}</b>${note ? ` ${escape(note)}` : ''}</figcaption></figure>`).join('');
    // The sheet's colours are the brand's (docs/art/branding.css), written out: the sheet loads no stylesheet.
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body { margin: 0; padding: 12px; background: #0b1519; color: #ece9dc; font: 13px system-ui, sans-serif; width: max-content; }
      h1 { font-size: 15px; font-weight: 600; margin: 0 0 10px; }
      main { display: grid; grid-template-columns: repeat(${columns}, ${width}px); gap: 10px; align-items: start; }
      figure { margin: 0; } img { display: block; width: ${width}px; outline: 1px solid #2a3a41; }
      figcaption { padding: 4px 2px 0; color: #adb8bd; overflow-wrap: anywhere; } b { color: #e7c183; }
    </style><h1>${escape(title)}</h1><main>${figures}</main>`);
    return await page.locator('body').screenshot();
  } finally {
    await context.close();
  }
}

const journeySheet = (browser, journey, viewport, screens, lessMotion = false) => contactSheet(browser, screens.map((screen, index) => ({
  png: screen.png,
  caption: `${index + 1}. ${screen.name}`,
  note: [screen.staged ? 'staged' : null, !screen.measures.window && screen.measures.height > SCREENS_SHOWN * viewport.height ? `${screen.measures.height} px tall, cut` : null].filter(Boolean).join(', '),
})), { title: `${journey.title} · ${viewport.width} × ${viewport.height}${lessMotion ? ' · less motion' : ''}`, width: viewport.width });

const SWITCHES = { '--all': 'all', '--list': 'list', '--paint': 'paint', '--less-motion': 'lessMotion' };
const VALUED = {
  '--out': (text, options) => { options.out = text; },
  '--strip': (text, options) => { options.strip = text; },
  '--showcase': (text, options) => { options.showcase = text; },
  // Read against the sizes once the strip is known: a strip may name its own (`viewports`). Set only when given.
  '--width': (text, options) => { options.width = text; },
};
for (const flag of ['--frames', '--interval', '--runs']) {
  VALUED[flag] = (text, options) => {
    const number = Number(text);
    if (!Number.isInteger(number) || number <= 0) throw new Error(`${flag} needs a positive whole number.`);
    options[flag.slice(2)] = number;
  };
}

/** A walk's screens or a strip's frames, carrying what it had to press by script (`blocked`). */
export function walked(taken, blocks) {
  return Object.assign(taken, { blocked: blocks });
}

/** What a walk under less motion found moving, a line each, named by its journey and its width: any fails the run. */
export function lessMotionLines(id, viewport, screens) {
  return lessMotionFaults(screens).map(line => `${id} at ${viewport.width} px under less motion, ${line}`);
}

/** What a walk or a strip had to press by script, a line each, named by its journey and its width. */
export function blockedLines(id, viewport, taken) {
  return taken.blocked.map(line => `${id} at ${viewport.width} px, ${line}`);
}

export function parseArguments(argv) {
  const options = { journeys: [], all: false, list: false, paint: false, lessMotion: false, out: null, strip: null, showcase: null, viewports: VIEWPORTS, runs: PAINT_RUNS };
  const given = new Set();
  for (let index = 0; index < argv.length; index++) {
    const word = argv[index];
    if (Object.hasOwn(SWITCHES, word)) options[SWITCHES[word]] = true;
    else if (Object.hasOwn(VALUED, word)) {
      index += 1;
      if (index >= argv.length) throw new Error(`${word} needs a value.`);
      VALUED[word](argv[index], options);
      given.add(word.slice(2));
    } else if (word.startsWith('--')) throw new Error(`Unknown option ${word}.`);
    else if (JOURNEYS.some(journey => journey.id === word)) options.journeys.push(word);
    else throw new Error(`No journey is named ${word}: ${JOURNEYS.map(journey => journey.id).join(', ')}.`);
  }
  if (options.list) return options;
  // An option the chosen mode ignores is refused, not taken in silence (#1093).
  for (const flag of ['frames', 'interval']) if (given.has(flag) && !options.strip) throw new Error(`--${flag} films a strip: name --strip.`);
  if (given.has('runs') && !options.paint) throw new Error('--runs counts the paints: name --paint.');
  if (options.lessMotion && options.paint) throw new Error('--less-motion walks journeys: the paints are measured with full motion, apart.');
  if (options.lessMotion && options.strip) throw new Error('--less-motion walks journeys: a strip films with the animations stopped.');
  if (options.lessMotion && !options.all && !options.journeys.length) throw new Error('--less-motion walks journeys: name one, or --all.');
  if (options.all && options.journeys.length) throw new Error('Name journeys, or --all, not both.');
  if (!options.all && !options.journeys.length && !options.paint) throw new Error(`Name a journey (${JOURNEYS.map(journey => journey.id).join(', ')}), --all, --paint or --list.`);
  if (options.strip) {
    if (options.all || options.journeys.length !== 1) throw new Error('--strip films one interaction of one journey.');
    const journey = JOURNEYS.find(one => one.id === options.journeys[0]);
    if (!journey.strips?.[options.strip]) throw new Error(`The ${journey.id} journey has no strip named ${options.strip}: ${Object.keys(journey.strips ?? {}).join(', ') || 'none'}.`);
    options.viewports = journey.strips[options.strip].viewports ?? VIEWPORTS;
  }
  if (given.has('width')) {
    // A journey that says it is walked wide too (`desktop`) takes the tablet, the desktop and a phone held sideways
    // when one is named: a walk without `--width` stays the two phones, which the gates and the baseline read.
    const named = options.journeys.map(id => JOURNEYS.find(one => one.id === id));
    const sizes = !options.strip && named.length && named.every(one => one.desktop) ? [...options.viewports, BETWEEN, DESKTOP, ...SIDEWAYS] : options.viewports;
    const viewport = sizes.find(one => String(one.width) === options.width);
    if (!viewport) throw new Error(`--width is ${sizes.map(one => one.width).join(' or ')}.`);
    options.viewports = [viewport];
  }
  return options;
}

/** The journeys as `--list` prints them. */
export function listing() {
  return JOURNEYS.map(journey => [`${journey.id}: ${journey.title}`, `  screens: ${journey.screens.join(', ')}`,
    `  strips: ${Object.keys(journey.strips ?? {}).join(', ') || 'none'}`].join('\n')).join('\n');
}

async function main(argv) {
  const options = parseArguments(argv);
  if (options.list) { console.log(listing()); return; }
  const lacking = missing();
  if (lacking.length) throw new Error(lacking.join('\n'));
  const { chromium } = playwright();
  const out = resolve(options.out ?? join(root, 'artifacts/journeys'));
  await mkdir(out, { recursive: true });
  const axe = await axeSource();
  if (!axe) console.error('axe-core is not installed (`npm --prefix studio/browser ci --ignore-scripts`): the measures say axe was not run.');
  const built = options.showcase ? null : await mkdtemp(join(tmpdir(), 'ux-showcase-'));
  let browser;
  try {
    const showcase = options.showcase ? resolve(options.showcase) : await buildShowcase(join(built, 'dist'));
    browser = await chromium.launch({ executablePath: process.env.STUDIO_CHROMIUM || undefined });
    const journeys = options.all ? JOURNEYS : JOURNEYS.filter(journey => options.journeys.includes(journey.id));
    // One walk after the other, on purpose: each raises a host, and two at once would share the machine's time.
    for (const journey of journeys) {
      for (const viewport of options.viewports) {
        if (options.strip) {
          const shots = await walkJourney(browser, journey, viewport, { showcase, strip: options.strip, frames: options.frames, interval: options.interval });
          const path = join(out, `${journey.id}-${options.strip}-${viewport.width}.png`);
          await writeFile(path, await contactSheet(browser, shots.map(shot => ({ png: shot.png, caption: `${shot.ms} ms`, note: `${shot.animating} animating` })),
            { title: `${journey.title} · ${options.strip} · ${viewport.width} × ${viewport.height}`, columns: 6, width: viewport.width }));
          console.log(path);
          for (const line of blockedLines(journey.id, viewport, shots)) console.error(line);
          continue;
        }
        const { lessMotion } = options;
        const screens = await walkJourney(browser, journey, viewport, { showcase, axe, lessMotion }); // NOSONAR S9382: one walk at a time, on purpose (above).
        const name = `${journey.id}-${viewport.width}${lessMotion ? '-less' : ''}`;
        const sheet = join(out, `${name}.png`), measures = join(out, `${name}.measures.jsonl`);
        await writeFile(sheet, await journeySheet(browser, journey, viewport, screens, lessMotion)); // NOSONAR S9382: written before the next walk starts.
        await writeFile(measures, measuresLines({ journey: journey.id, viewport, axe: Boolean(axe), lessMotion, blocked: screens.blocked, screens })); // NOSONAR S9382: as above.
        console.log(sheet); console.log(measures);
        const moving = lessMotion ? lessMotionLines(journey.id, viewport, screens) : [];
        for (const line of moving) console.error(line);
        if (moving.length) process.exitCode = 1;
        for (const line of blockedLines(journey.id, viewport, screens)) console.error(line);
      }
    }
    if (options.paint) {
      const path = join(out, 'paint.json');
      const painted = await paints(browser, showcase, { runs: options.runs });
      await writeFile(path, `${JSON.stringify(painted, null, 2)}\n`);
      console.log(path);
      // Held to ADR 0197's two times, as the budget file holds them (#962): a page over its budget fails the run.
      const verdict = judgePaints(painted, JSON.parse(await readFile(join(root, 'docs/art/page-budget.json'), 'utf8')));
      for (const line of verdict.lines) console.log(line);
      if (verdict.over) { console.error('A page is over its paint budget (docs/art/page-budget.json).'); process.exitCode = 1; }
    }
  } finally {
    await browser?.close();
    if (built) await rm(built, { recursive: true, force: true });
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
