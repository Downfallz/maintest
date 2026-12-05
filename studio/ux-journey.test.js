// The journey film's own rules (docs/art/ux-craft-plan.md, UX2), the ones that need no browser: what the script
// accepts, what the journeys name, how the measures are written and compared, and that the docs name them. The
// walk itself is played on the real engine by studio/browser/table.journey.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JOURNEYS, SIGHTS, account, attack } from '../scripts/ux/journeys.mjs';
import { BETWEEN, DESKTOP, SIDEWAYS, VIEWPORTS, blockedLines, contextOptions, ended, listing, parseArguments, settle, walked } from '../scripts/ux/journey.mjs';
import { differences, measuresLines, parseMeasures } from '../scripts/ux/measures.mjs';
import { PAINTED, judgePaints, paintedPages, readPaintInPage, signIn, spread, summary } from '../scripts/ux/paint.mjs';
import { END_WORD, confirm, waitAhead } from '../scripts/ux/play.mjs';
import { roundBar } from '../table/battle-upkeep.js';
import { hostArguments, neverAskedInPage, serveShowcase, startHost, stopProcess } from '../scripts/ux/set.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const script = new URL('../scripts/ux/journey.mjs', import.meta.url).pathname;
const baselineScript = new URL('../scripts/ux/baseline.mjs', import.meta.url).pathname;

test('the five journeys of the plan and the match\'s windows are walked, each with screens named once', () => {
  assert.deepEqual(JOURNEYS.map(journey => journey.id), ['doors', 'lessons', 'lobby', 'pages', 'match', 'windows']);
  for (const journey of JOURNEYS) {
    assert.ok(journey.screens.length >= 5, `${journey.id} names its screens`);
    assert.equal(new Set(journey.screens).size, journey.screens.length, `${journey.id} names a screen twice`);
    for (const name of journey.screens) assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${journey.id}: ${name}`);
  }
});

test('a strip is filmed at a screen its journey names', () => {
  for (const journey of JOURNEYS) {
    assert.ok(Object.keys(journey.strips).length >= 1, `${journey.id} has a strip`);
    for (const [name, strip] of Object.entries(journey.strips)) {
      assert.ok(journey.screens.includes(strip.at), `${journey.id}: ${name} is filmed at ${strip.at}`);
      assert.equal(typeof strip.act, 'function');
    }
  }
});

// The lessons film their first cast (#978): the coach and its ring, the spell chosen, the coach aside, then the blow,
// from the first step's screen, where the spell choice is open.
test('the lessons film the first cast from the first step', () => {
  const lessons = JOURNEYS.find(journey => journey.id === 'lessons');
  assert.equal(lessons.strips['first-cast']?.at, 'lesson-1-first-step');
});

// A control the walk could not press at 320 px is pressed by script and named as blocked (play.mjs, choose): a strip
// that presses Settings bare timed out there instead of being filmed (#1021).
test('the match\'s settings-window strip presses Settings as the walk does, so a covered button is named, not a timeout', async () => {
  const pressed = [], blocked = [];
  const covered = { first: () => covered, click: async () => { throw new Error('locator.click: Timeout 5000ms exceeded.'); }, dispatchEvent: async kind => { pressed.push(kind); } };
  const page = { locator: selector => { assert.equal(selector, '#settings'); return covered; } };
  const match = JOURNEYS.find(journey => journey.id === 'match');
  await match.strips['settings-window'].act({ page, blocked: async selector => { blocked.push(selector); } });
  assert.deepEqual(blocked, ['#settings']);
  assert.deepEqual(pressed, ['click']);
});

// The match films a round's end (#1308): the first one a game reads, after round 2 at Command, where the walk meets it.
test('the match films a round\'s end after the second round, and before the windows that end the game', () => {
  const { screens } = JOURNEYS.find(journey => journey.id === 'match');
  const at = screens.indexOf('round-end');
  assert.deepEqual(screens.slice(at - 1, at + 2), ['second-round', 'round-end', 'settings']);
});

// #1331 made the page lay a cast out again for a resize its dock owed, so the walk no longer holds its requests a
// network away to cover for it (#1337): what it films is the page answered at once, as on every other screen.
test('the walk holds none of the page\'s requests a network away', () => {
  // The paints alone hold a slow phone's network (`slowPhone`, paint.mjs): they measure a first paint, not a walk. The
  // invited friend's way in (arrival.mjs) takes the same profile from there.
  const scripts = readdirSync(new URL('../scripts/ux/', import.meta.url)).filter(name => name.endsWith('.mjs') && name !== 'paint.mjs');
  assert.ok(scripts.includes('journeys.mjs'), 'the walk\'s scripts are read');
  for (const name of scripts) assert.doesNotMatch(read(`scripts/ux/${name}`), /emulateNetworkConditions|aNetworkAway|NETWORK_MS/, name);
});

// The walk knows the end is read by the bar's own words (roundBar, table/battle-upkeep.js), in the short form of a
// phone and in the plan's words of a wide screen: a word the page changes is changed here, or the walk misses its screen.
test('the walk reads a round\'s end in every word the bar says of one, and in no other word of the bar', () => {
  const bar = roundBar({ phase: 'EndOfRound' });
  for (const word of [bar.short, bar.full]) assert.match(word, END_WORD);
  const others = [{ phase: 'Planning' }, { phase: 'Combat' }, { waiting: true }, { phase: 'Planning', soon: true }, { phase: 'StartOfRound' }];
  for (const state of others) {
    const words = roundBar(state);
    for (const word of [words.short, words.full]) assert.doesNotMatch(word, END_WORD, JSON.stringify(state));
  }
});

// An opponent's action shows Next from its windup, quiet until the result is in. Pictured as soon as Next showed, the
// screen was the windup, the impact or the result as the walk's reads fell: 87 words on one film, 91 on another (#1308).
test('the match films an action read once its Next is usable, not while it is quiet', () => {
  const sights = Object.fromEntries(SIGHTS);
  assert.equal(sights['result-read'], '#playback-next[aria-disabled="false"]');
  assert.match(read('table/battle.html'), /id="playback-next"/);
  // The page says whether Next is usable in that attribute, at every draw (battle/src/live.ts).
  assert.match(read('battle/src/live.ts'), /\$\('playback-next'\)\.setAttribute\('aria-disabled', /);
});

// A spell cast on the walker's own team starts its condition's rounds again, and no round's end has anything to say:
// past the first round the walker casts on the opponent.
test('past the first round the walker casts the first spell offered that is aimed at the opponent alone', () => {
  const view = { board: { allies: [{ id: 1 }, { id: 2 }], enemies: [{ id: 4 }, { id: 5 }] } };
  const spell = (id, candidates) => ({ spell: id, legalTargets: { candidates, minTargets: 1 } });
  const offered = [spell('spell:guard:v1', [1, 2]), spell('spell:wait:v1', []), spell('spell:mixed:v1', [2, 4]), spell('spell:pummel:v1', [4, 5]), spell('spell:heavy_strike:v1', [4])];
  assert.equal(attack(offered, view).spell, 'spell:pummel:v1');
  // Nothing aimed at the opponent: the choice is left to the walk's own (the first spell that is not a wait).
  assert.equal(attack(offered.slice(0, 3), view), null);
});

// A strip, like a walk, says what it had to press by script: frames of a press no player could make are not taken
// for a player's (#1021).
test('what a walk or a strip pressed by script is said with its journey and its width', () => {
  const frames = walked([{ ms: 0 }], ['after second-round: #settings could not be pressed']);
  assert.deepEqual(frames.map(frame => frame.ms), [0]);
  assert.deepEqual(blockedLines('match', { width: 320 }, frames), ['match at 320 px, after second-round: #settings could not be pressed']);
  assert.deepEqual(blockedLines('match', { width: 390 }, walked([], [])), []);
});

test('the walk is at 320 by 568 and 390 by 844', () => {
  assert.deepEqual(VIEWPORTS, [{ width: 320, height: 568 }, { width: 390, height: 844 }]);
});

// The coach's fade on the field plays only from 760 px wide (#978): the first cast names its own sizes, the phones' and
// a desktop's, so `--strip first-cast` films it at 1280 by 800 too (#1140).
test('a strip names its own viewports, and the first cast is filmed on a desktop too', () => {
  assert.deepEqual(DESKTOP, { width: 1280, height: 800 });
  const lessons = JOURNEYS.find(journey => journey.id === 'lessons');
  assert.deepEqual(lessons.strips['first-cast'].viewports, [...VIEWPORTS, DESKTOP]);
  assert.deepEqual(parseArguments(['lessons', '--strip', 'first-cast']).viewports, [...VIEWPORTS, DESKTOP]);
  assert.deepEqual(parseArguments(['lessons', '--strip', 'first-cast', '--width', '1280']).viewports, [DESKTOP]);
  assert.deepEqual(parseArguments(['lessons', '--strip', 'brief-begins']).viewports, VIEWPORTS);
  assert.throws(() => parseArguments(['lessons', '--strip', 'brief-begins', '--width', '1280']), /--width is 320 or 390/);
  assert.throws(() => parseArguments(['lessons', '--width', '1280']), /--width is 320 or 390/);
  // The order of the flags does not matter: the width is read against the strip once both are known.
  assert.deepEqual(parseArguments(['--width', '1280', 'lessons', '--strip', 'first-cast']).viewports, [DESKTOP]);
  // A desktop is walked with a mouse, a phone with a finger: the battle docks its sheets by the width, not the pointer.
  assert.deepEqual(contextOptions(DESKTOP), { viewport: DESKTOP, isMobile: false, hasTouch: false });
  assert.deepEqual(contextOptions(VIEWPORTS[0]), { viewport: VIEWPORTS[0], isMobile: true, hasTouch: true });
});

// The six scenes of the field guide and the two of the showcase's home sit below their first screen: the walk scrolls
// to each, so the sheet shows them (#1044).
test('the doors film the field guide\'s scenes and the home\'s, below their first screen', () => {
  const doors = JOURNEYS.find(journey => journey.id === 'doors');
  for (const name of ['showcase-home-story', 'showcase-home-modes', 'showcase-mutations-family', 'showcase-mutations-entry']) assert.ok(doors.screens.includes(name), name);
  assert.ok(doors.screens.indexOf('showcase-home-story') < doors.screens.indexOf('showcase-home-fr'));
  assert.equal(doors.screens.indexOf('showcase-mutations-entry'), doors.screens.indexOf('showcase-mutations') + 2);
});

// The pop-ups offer is filmed where it is made (#1126): the lobby with a game against a person waiting, and lesson 1's end.
test('the walk films the pop-ups offer in the lobby and at lesson 1\'s end', () => {
  const lobby = JOURNEYS.find(journey => journey.id === 'lobby'), lessons = JOURNEYS.find(journey => journey.id === 'lessons');
  assert.equal(lobby.screens[lobby.screens.indexOf('home-waiting') + 1], 'home-push-offer');
  assert.equal(lessons.screens[lessons.screens.indexOf('lesson-1-complete') - 1], 'lesson-1-push-offer');
});

// A host without keys never makes the card: the walk's host is started with a pair of its own.
test('the walk\'s host sends pop-ups, with keys of its own', () => {
  const args = hostArguments('/walk', 5000);
  assert.equal(args[args.indexOf('--push-keys') + 1], '/walk/push-keys.json');
  assert.equal(args[args.indexOf('--port') + 1], '5000');
  assert.equal(args[args.indexOf('--accounts') + 1], 'dev');
});

// Headless Chromium answers every notification permission with a refusal, which the card rightly takes as a no: the
// walk stands in a browser never asked, as studio/browser/table.push.js does.
test('the walk stands in a browser never asked for notifications', async () => {
  const kept = globalThis.Notification;
  globalThis.Notification = { permission: 'denied', requestPermission: async () => 'denied' };
  try {
    neverAskedInPage();
    assert.equal(globalThis.Notification.permission, 'default');
    assert.equal(await globalThis.Notification.requestPermission(), 'default');
  } finally {
    globalThis.Notification = kept;
  }
  // A page without notifications at all is left as it is.
  neverAskedInPage();
});

// The other form of a turn that arrives (#988): a game begun, the walker answered and waits, Rook answers inside the round.
test('the lobby films a turn delivered by an answer inside a round, after the seat taken', () => {
  const lobby = JOURNEYS.find(journey => journey.id === 'lobby');
  assert.equal(lobby.screens.at(-1), 'home-answer-arrives');
  assert.ok(lobby.screens.indexOf('home-turn-arrives') < lobby.screens.indexOf('home-answer-arrives'));
});

test('the arguments name journeys, a width, a strip of one journey, or the paints', () => {
  assert.deepEqual(parseArguments(['doors', 'lobby']).journeys, ['doors', 'lobby']);
  assert.equal(parseArguments(['--all']).all, true);
  assert.deepEqual(parseArguments(['lobby', '--width', '320']).viewports, [VIEWPORTS[0]]);
  assert.equal(parseArguments(['lobby', '--strip', 'menu']).strip, 'menu');
  assert.equal(parseArguments(['--paint', '--runs', '3']).runs, 3);
  assert.throws(() => parseArguments([]), /Name a journey/);
  assert.throws(() => parseArguments(['nowhere']), /No journey is named nowhere/);
  assert.throws(() => parseArguments(['doors', '--all']), /not both/);
  assert.throws(() => parseArguments(['doors', '--width', '1440']), /--width is 320 or 390/);
  assert.throws(() => parseArguments(['doors', '--strip', 'nothing']), /no strip named nothing/);
  assert.throws(() => parseArguments(['--all', '--strip', 'menu']), /one interaction of one journey/);
  assert.throws(() => parseArguments(['doors', '--frames', '0']), /positive whole number/);
  assert.throws(() => parseArguments(['doors', '--out']), /needs a value/);
  assert.throws(() => parseArguments(['doors', '--fast']), /Unknown option/);
});

// F4 of docs/tabletop/first-playtest-plan.md: the match's windows are filmed wide when the width is named. A walk
// without `--width` stays the two phones, which the gates and the baseline read.
test('a journey that says so is walked at 1280 by 800 when the width is named, and never by itself', () => {
  assert.equal(JOURNEYS.find(journey => journey.id === 'windows').desktop, true);
  // F5: the match itself, every screen of it, and both in one command.
  assert.equal(JOURNEYS.find(journey => journey.id === 'match').desktop, true);
  assert.deepEqual(parseArguments(['match', '--width', '1280']).viewports, [DESKTOP]);
  assert.deepEqual(parseArguments(['match', 'windows', '--width', '1280']).viewports, [DESKTOP]);
  assert.deepEqual(parseArguments(['match']).viewports, VIEWPORTS);
  assert.deepEqual(parseArguments(['windows']).viewports, VIEWPORTS);
  assert.deepEqual(parseArguments(['windows', '--width', '1280']).viewports, [DESKTOP]);
  assert.deepEqual(parseArguments(['windows', '--width', '320']).viewports, [VIEWPORTS[0]]);
  // Between the two, 620 to 759 px, once by name (#1325): a tablet, touched.
  assert.deepEqual(BETWEEN, { width: 700, height: 900 });
  assert.deepEqual(parseArguments(['match', 'windows', '--width', '700']).viewports, [BETWEEN]);
  assert.deepEqual(contextOptions(BETWEEN), { viewport: BETWEEN, isMobile: true, hasTouch: true });
  assert.throws(() => parseArguments(['lobby', '--width', '700']), /--width is 320 or 390/);
  assert.throws(() => parseArguments(['windows', '--width', '1440']), /--width is 320 or 390 or 700 or 1280 or 844 or 568/);
  // A phone held sideways, once by name (#1371): touched, though 844 px is wider than a desktop's start.
  assert.deepEqual(SIDEWAYS, [{ width: 844, height: 390 }, { width: 568, height: 320 }]);
  assert.deepEqual(parseArguments(['match', '--width', '844']).viewports, [SIDEWAYS[0]]);
  assert.deepEqual(parseArguments(['match', '--width', '568']).viewports, [SIDEWAYS[1]]);
  for (const sideways of SIDEWAYS) assert.deepEqual(contextOptions(sideways), { viewport: sideways, isMobile: true, hasTouch: true });
  assert.throws(() => parseArguments(['lobby', '--width', '844']), /--width is 320 or 390/);
  // Every journey named must take it, and a strip keeps the sizes it names.
  assert.throws(() => parseArguments(['windows', 'lobby', '--width', '1280']), /--width is 320 or 390/);
  assert.throws(() => parseArguments(['windows', '--strip', 'history-window', '--width', '1280']), /--width is 320 or 390/);
});

// #1371: the site menu of a phone held sideways, signed in, a count on its button, is filmed at both sideways sizes.
test('the match films its site menu on a phone held sideways, a count waiting before its first frame', () => {
  const menu = JOURNEYS.find(journey => journey.id === 'match').strips['site-menu'];
  assert.equal(menu.at, 'second-round');
  assert.deepEqual(menu.viewports, SIDEWAYS);
  assert.equal(typeof menu.before, 'function');
  assert.deepEqual(parseArguments(['match', '--strip', 'site-menu']).viewports, SIDEWAYS);
  assert.deepEqual(parseArguments(['match', '--strip', 'site-menu', '--width', '568']).viewports, [SIDEWAYS[1]]);
  assert.throws(() => parseArguments(['match', '--strip', 'site-menu', '--width', '390']), /--width is 844 or 568/);
});

// An option the chosen mode ignores is refused, not taken in silence (#1093, 7).
test('the strip\'s and the paints\' options are refused without their mode', () => {
  assert.equal(parseArguments(['lobby', '--strip', 'menu', '--frames', '6', '--interval', '40']).frames, 6);
  assert.throws(() => parseArguments(['doors', '--frames', '6']), /--frames films a strip: name --strip/);
  assert.throws(() => parseArguments(['doors', '--interval', '40']), /--interval films a strip: name --strip/);
  assert.throws(() => parseArguments(['doors', '--runs', '3']), /--runs counts the paints: name --paint/);
});

// The baseline's flags each take a value, never the next flag (#1093, 6).
test('the baseline refuses a flag given no value', () => {
  const run = spawnSync(process.execPath, [baselineScript, 'nowhere', '--commit', '--date', '2026-11-23'], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Usage/);
  assert.equal(run.stdout, '');
});

// A screen that never comes to rest is not measured as if it had (#1093, 4).
test('a screen whose measures never come to rest stops the walk and says so', async () => {
  let reads = 0;
  const page = { evaluate: async (_, argument) => (argument ? { words: reads++ } : undefined), waitForTimeout: async () => {} };
  await assert.rejects(settle(page), /never came to rest/);
  let still = 0;
  const calm = { evaluate: async (_, argument) => (argument ? { words: 3, read: still++ > 1 } : undefined), waitForTimeout: async () => {} };
  assert.deepEqual(await settle(calm), { words: 3, read: true });
});

// A strip whose page throws does not write its sheet as if nothing happened (#1093, 5).
test('a strip whose page threw fails as a walk does', () => {
  const lobby = JOURNEYS.find(journey => journey.id === 'lobby');
  const shots = [{ ms: 0 }];
  assert.throws(() => ended(lobby, { strip: 'menu', shots, screens: [], errors: ['boom'], blocks: [] }), /lobby journey's page threw: boom/);
  assert.deepEqual(ended(lobby, { strip: 'menu', shots, screens: [], errors: [], blocks: [] }).map(shot => shot.ms), [0]);
  assert.throws(() => ended(lobby, { strip: 'menu', shots: null, screens: [], errors: [], blocks: [] }), /lobby journey never reached "home-new", where menu is filmed/);
});

// A setup post the host refuses stops the walk there, not somewhere unrelated later (#1093, 2).
const refusing = refused => {
  const posted = [];
  const request = { post: async url => { posted.push(url); return { ok: () => !refused.test(url), status: () => (refused.test(url) ? 500 : 204) }; } };
  return { posted, request };
};
test('a walk\'s account stops when the host refuses to skip its lessons', async () => {
  const { request } = refusing(/\/skip$/);
  const walk = { set: { game: 'http://game' } };
  await assert.rejects(account(walk, { request }, 'Walker'), /refused to skip the lessons of Walker: 500/);
});
test('the paints\' sign-in stops when the host refuses the account or the skip', async () => {
  for (const [refused, said] of [[/\/dev$/, /refused the account Walker: 500/], [/\/skip$/, /refused to skip the lessons of Walker: 500/]]) {
    const context = refusing(refused);
    await assert.rejects(signIn(context, 'http://game'), said);
  }
  const context = refusing(/nothing/);
  await signIn(context, 'http://game');
  assert.equal(context.posted.length, 2);
});

// The tempo sheet sends one decision per creature: a refusal of any of them is read, not only of the first (#1093, 3).
test('a confirmation reads every decision its sheet sends until the sheet closes', async () => {
  const decision = status => ({ url: () => 'http://game/api/seat/x/decision', request: () => ({ method: () => 'POST' }), status: () => status });
  const fake = statuses => {
    const listeners = new Set();
    let hidden;
    const closed = new Promise(done => { hidden = done; });
    return {
      on: (event, listener) => { if (event === 'response') listeners.add(listener); },
      off: (event, listener) => { listeners.delete(listener); },
      waitForResponse: predicate => new Promise(done => listeners.add(response => { if (predicate(response)) done(response); })),
      locator: selector => ({
        click: async () => {
          for (const status of statuses) { await Promise.resolve(); for (const listener of [...listeners]) listener(decision(status)); }
          // The sheet stays open on a refusal, as the tempo sheet does; it closes once every tempo is in.
          if (statuses.every(status => status === 204)) hidden();
        },
        waitFor: async () => { assert.equal(selector, '#planning-dialog'); await closed; },
      }),
    };
  };
  await assert.rejects(confirm(fake([204, 409]), '#planning-confirm', { until: '#planning-dialog' }), /answered 409/);
  await confirm(fake([204, 204]), '#planning-confirm', { until: '#planning-dialog' });
  await assert.rejects(confirm(fake([409]), '#planning-confirm'), /answered 409/);
});

// A seat that answers before the other player is asked nothing after it: its tempos are not left until both are in, so
// the step is behind it once the asking changes, to nothing too (#988).
test('a step answered ahead of the other player ends once the seat is asked something else or nothing', async () => {
  const view = { waitingFor: 'Speed', waitingAsked: 3 };
  const reads = views => { let index = 0; return async () => views[Math.min(index++, views.length - 1)]; };
  await waitAhead(view, reads([view, view, { waitingFor: null, waitingAsked: null }]), { interval: 1 });
  await waitAhead(view, reads([{ ...view, over: true }]), { interval: 1 });
  await assert.rejects(waitAhead(view, reads([view]), { timeout: 20, interval: 1 }), /Speed step \(asking 3\) was still asked/);
});

// A host killed by a signal has no exit code: closing it returns at once, not at the spec's timeout (#1093, 1).
const child = (code = '') => new Promise((done, fail) => {
  const one = spawn(process.execPath, ['-e', `${code}; setInterval(() => {}, 1000); console.log('ready');`]);
  one.once('error', fail);
  one.stdout.once('data', () => done(one));
});
test('closing a process a signal already killed returns at once', { timeout: 5000 }, async () => {
  const one = await child();
  const gone = new Promise(done => one.once('exit', done));
  one.kill('SIGKILL');
  await gone;
  assert.equal(one.exitCode, null);
  await stopProcess(one, { grace: 60000 });
});
test('a process that ignores the interrupt is killed after its grace', { timeout: 5000 }, async () => {
  const one = await child("process.on('SIGINT', () => {})");
  await stopProcess(one, { grace: 200 });
  assert.equal(one.signalCode, 'SIGKILL');
});

// A host that cannot be spawned is said, not an uncaught error that ends the process (#1093, 8).
test('a host whose program is missing fails to start with a message', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ux-host-'));
  try {
    await assert.rejects(startHost(folder, { program: join(folder, 'no-dotnet') }), /The table host did not start/);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

// A malformed escape in a path is a 400, not a rejection nobody catches (#1093, 9).
test('the showcase answers a malformed path with 400 and keeps serving', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ux-site-'));
  const site = await serveShowcase(folder);
  try {
    assert.equal((await fetch(`${site.origin}/%E0%A4%A`, { signal: AbortSignal.timeout(5000) })).status, 400);
    assert.equal((await fetch(`${site.origin}/missing`, { signal: AbortSignal.timeout(5000) })).status, 404);
  } finally {
    await site.close();
    await rm(folder, { recursive: true, force: true });
  }
});

test('the script exits 1 and says why when nothing is named, and lists the journeys when asked', () => {
  const nothing = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(nothing.status, 1);
  assert.match(nothing.stderr, /Name a journey/);
  assert.equal(nothing.stdout, '');
  const listed = spawnSync(process.execPath, [script, '--list'], { encoding: 'utf8' });
  assert.equal(listed.status, 0);
  assert.equal(listed.stdout.trim(), listing());
  for (const journey of JOURNEYS) assert.match(listed.stdout, new RegExp(`^${journey.id}: `, 'm'));
});

const screen = (name, words) => ({ name, staged: false, measures: { window: null, words, text: { smallest: 10, under: 2 }, axe: {} } });

test('the measures are a header and a line a screen, and read back as written', () => {
  const text = measuresLines({ journey: 'doors', viewport: VIEWPORTS[1], axe: true, screens: [screen('one', 12), { ...screen('two', 3), staged: true }] });
  assert.equal(text.trim().split('\n').length, 3);
  const { header, screens } = parseMeasures(text);
  assert.deepEqual(header, { journey: 'doors', viewport: '390x844', axe: true, blocked: [] });
  assert.deepEqual(screens.map(one => one.screen), ['one', 'two']);
  assert.equal(screens[0].staged, undefined);
  assert.equal(screens[1].staged, true);
  assert.equal(screens[0].text.smallest, 10);
});

test('two walks differ by the screens they reach and by any measure, however deep', () => {
  assert.deepEqual(differences([screen('one', 12)], [screen('one', 12)]), []);
  assert.deepEqual(differences([screen('one', 12)], [screen('one', 13)]), ['one: words 12 | 13']);
  const deeper = screen('one', 12); deeper.measures.text.smallest = 7; deeper.measures.axe = { 'color-contrast': 2 };
  assert.deepEqual(differences([screen('one', 12)], [deeper]), ['one: text.smallest 10 | 7', 'one: axe.color-contrast undefined | 2']);
  assert.match(differences([screen('one', 12)], [screen('other', 12)])[0], /^screens: one \| other$/);
  // The shift depends on when a page's parts arrive: it is written, not compared.
  const shifted = screen('one', 12); shifted.measures.shift = 0.03;
  assert.deepEqual(differences([screen('one', 12)], [shifted]), []);
  // The lines of a measures file compare as the walk's own screens do.
  const written = parseMeasures(measuresLines({ journey: 'doors', viewport: VIEWPORTS[1], axe: true, screens: [screen('one', 12)] })).screens;
  assert.deepEqual(differences(written, written), []);
});

test('a page read before its first paint reports none, and a paint in whole milliseconds', () => {
  const kept = globalThis.__journeyPaint, timing = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  const read = (entries, largest, panel = null) => {
    globalThis.__journeyPaint = { largest, element: 'text', shift: 0.123, panel };
    Object.defineProperty(globalThis, 'performance', { configurable: true, value: {
      getEntriesByName: name => (name === 'first-contentful-paint' ? entries : []),
      getEntriesByType: () => [{ name: '/a.webp', encodedBodySize: 300 }, { name: '/a.js', encodedBodySize: 900 }],
    } });
    return readPaintInPage();
  };
  try {
    assert.deepEqual(read([], null), { first: null, largest: null, element: 'text', shift: 0.12, pictureBytes: 300, panel: null });
    assert.deepEqual(read([{ startTime: 812.6 }], 1204.4, 640.2), { first: 813, largest: 1204, element: 'text', shift: 0.12, pictureBytes: 300, panel: 640 });
  } finally {
    globalThis.__journeyPaint = kept;
    Object.defineProperty(globalThis, 'performance', timing);
  }
});

test('a paint is reported as its median with the fastest and the slowest run', () => {
  assert.deepEqual(spread([4400, 4100, 4700]), { median: 4400, fastest: 4100, slowest: 4700 });
  assert.deepEqual(spread([10, 20, 30, 40]), { median: 25, fastest: 10, slowest: 40 });
  assert.equal(spread([null]), null);
  // A shift is a fraction: the middle of two runs is not rounded to a whole number.
  assert.deepEqual(spread([0.2, 0.3], 2), { median: 0.25, fastest: 0.2, slowest: 0.3 });
  const told = summary([{ first: 1200, largest: 4400, element: 'picture', shift: 0.26, pictureBytes: 700 }, { first: 1100, largest: 4000, element: 'picture', shift: 0.2, pictureBytes: 700 },
    { first: 1300, largest: 4600, element: 'picture', shift: 0.3, pictureBytes: 700 }]);
  assert.equal(told.runs, 3);
  assert.equal(told.painted, 3);
  assert.equal(summary([{ first: null, largest: null, element: null, shift: 0, pictureBytes: 0 }, { first: 900, largest: 1900, element: 'p', shift: 0, pictureBytes: 0 }]).painted, 1);
  assert.equal(told.largestPaintMs.median, 4400);
  assert.equal(told.largestIs, 'picture');
  assert.deepEqual(told.shift, { median: 0.26, fastest: 0.2, slowest: 0.3 });
  assert.equal(told.pictureBytes, 700);
  // The sign-in panel's arrival: a signed-in home never shows it, and says so (G2).
  assert.equal(told.panelMs, null);
  assert.equal(told.panelSeen, 0);
  const panels = summary([{ first: 900, largest: 1900, element: 'p', shift: 0, pictureBytes: 0, panel: 700 }, { first: 900, largest: 1900, element: 'p', shift: 0, pictureBytes: 0, panel: 900 }]);
  assert.deepEqual(panels.panelMs, { median: 800, fastest: 700, slowest: 900 });
  assert.equal(panels.panelSeen, 2);
});

// The paints are held to ADR 0197's two times (#962), for each page the budget file names (#992): the ladder and the
// statistics are measured signed in, with a ranked game on them.
test('the pages painted are named as the budget file names them, the ladder and the statistics among them', () => {
  const budget = JSON.parse(read('docs/art/page-budget.json'));
  assert.deepEqual(PAINTED, ['showcase/home', 'table/sign-in', 'table/home', 'table/leaderboard', 'table/stats']);
  for (const name of PAINTED) assert.ok(budget.pages[name], `page-budget.json names ${name}`);
  // The pages loaded are these names, in this order: the list the test reads is the list the run loads.
  const loaded = paintedPages({}, { showcase: 'http://site', game: 'http://game' });
  assert.deepEqual(loaded.map(([name]) => name), PAINTED);
  assert.deepEqual(loaded.map(([, url]) => url), ['http://site/', 'http://game/', 'http://game/', 'http://game/leaderboard', 'http://game/stats']);
});

const painted = (largest, shift, runs = 5) => ({ runs: 5, painted: largest === null ? 0 : runs, largestPaintMs: largest === null ? null : { median: largest, fastest: largest, slowest: largest }, shift: shift === null ? null : { median: shift, fastest: shift, slowest: shift } });
test('a paint over its budget, or never read, is said and fails the run', () => {
  const budget = { largestPaintMs: 2500, shift: 0.1, pages: { 'table/home': {}, 'showcase/home': {}, a: {} } };
  const within = judgePaints({ pages: { 'table/home': painted(1900, 0.02) } }, budget);
  assert.equal(within.over, false);
  assert.deepEqual(within.lines, ['table/home: largest paint 1.9 s, within 2.5 s; shift 0.02, within 0.1']);
  const over = judgePaints({ pages: { 'showcase/home': painted(4300, 0), 'table/home': painted(1900, 0.26) } }, budget);
  assert.equal(over.over, true);
  assert.deepEqual(over.lines, ['showcase/home: largest paint 4.3 s, over 2.5 s; shift 0, within 0.1', 'table/home: largest paint 1.9 s, within 2.5 s; shift 0.26, over 0.1']);
  // At the budget is within it; a page that never painted, or whose shift was never read, is not.
  assert.equal(judgePaints({ pages: { a: painted(2500, 0.1) } }, budget).over, false);
  const unread = judgePaints({ pages: { a: painted(null, null) } }, budget);
  assert.equal(unread.over, true);
  assert.deepEqual(unread.lines, ['a: largest paint not painted, over 2.5 s; shift not read, over 0.1']);
  assert.throws(() => judgePaints({ pages: {} }, budget), /No page was painted/);
  assert.throws(() => judgePaints({ pages: { a: painted(1, 0) } }, { pages: { a: {} } }), /budget names no largestPaintMs/);
  // A page the budget file does not name is refused: the two lists share their names.
  assert.throws(() => judgePaints({ pages: { 'table/stat': painted(1, 0) } }, budget), /budget file names no page table\/stat/);
  // A page painted in only some of its runs is not judged on those alone (the median of one run is a sample).
  const some = judgePaints({ pages: { a: painted(1900, 0, 1) } }, budget);
  assert.equal(some.over, true);
  assert.deepEqual(some.lines, ['a: largest paint 1.9 s, painted in 1 of 5 runs, over 2.5 s; shift 0, within 0.1']);
});

test('the command reference and the scripts page name the journey film', () => {
  const commands = read('docs/reference/commands.md');
  assert.match(commands, /^### ux\/journey\.mjs$/m);
  for (const flag of ['--all', '--width', '--strip', '--paint', '--runs', '--list', '--out', '--showcase', '--frames', '--interval']) assert.ok(commands.includes(`\`${flag}`), `commands.md names ${flag}`);
  for (const journey of JOURNEYS) assert.ok(commands.includes(`\`${journey.id}\``), `commands.md names the ${journey.id} journey`);
  assert.match(read('scripts/README.md'), /`ux\/`/);
});

test('the baseline keeps every screen of every journey at both widths', () => {
  const baseline = read('docs/art/journeys/baseline.md');
  for (const journey of JOURNEYS) {
    assert.match(baseline, new RegExp(`^## ${journey.title}$`, 'm'), `the baseline has ${journey.title}`);
    // Read in the journey's own section: two journeys may name a screen alike (the match's and the windows' mutation-tree).
    const section = baseline.split(/^## /m).find(part => part.startsWith(`${journey.title}\n`)) ?? '';
    for (const name of journey.screens) {
      const rows = section.split('\n').filter(line => line.startsWith(`| ${name} |`) || line.startsWith(`| ${name} (staged) |`));
      assert.equal(rows.length, 2, `the baseline has ${journey.id}'s ${name} at both widths`);
    }
  }
  assert.match(read('docs/README.md'), /art\/journeys\/baseline\.md/);
});

// The invited friend's way in on the slow phone (G3 of docs/tabletop/slow-network-invitation-plan.md): it refuses to
// run without a folder or with a count of runs that is none, before it raises a host.
test('the arrival\'s film refuses no folder, and a count of runs that is not one', () => {
  const script = fileURLToPath(new URL('../scripts/ux/arrival.mjs', import.meta.url));
  const refused = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /--out/);
  const flag = spawnSync(process.execPath, [script, '--out', '--runs', '3'], { encoding: 'utf8' });
  assert.equal(flag.status, 1);
  assert.match(flag.stderr, /--out/);
  const none = spawnSync(process.execPath, [script, '--out', 'nowhere', '--runs', '0'], { encoding: 'utf8' });
  assert.equal(none.status, 1);
  assert.match(none.stderr, /--runs/);
});
