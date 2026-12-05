// The first paints of the journeys' doors on a slow phone (docs/art/ux-craft-plan.md, UX2). A paint depends on
// the machine, so it is no line of the measures: each page is loaded several times with nothing cached, the
// network and the processor held back, and what is reported is the median with the fastest and the slowest.
// One run is a sample.

import { installSeatViews } from '../../studio/browser/seat-views.js';
import { FRIEND, WALKER, account, rankedGame } from './journeys.mjs';
import { raiseSet } from './set.mjs';

export const PAINT_RUNS = 5;

/** The slow phone: Lighthouse's slow 4G (1.6 Mbit/s down, 750 kbit/s up, 150 ms) and a processor four times slower. */
export const SLOW_PHONE = { download: 1.6 * 1024 * 1024 / 8, upload: 750 * 1024 / 8, latency: 150, cpu: 4 };

const VIEWPORT = { width: 390, height: 844 };

/** Holds `page` to the slow phone, nothing cached: the paints' profile, and the invited friend's way in (arrival.mjs). */
export async function slowPhone(page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.setCacheDisabled', { cacheDisabled: true });
  await session.send('Network.emulateNetworkConditions', { offline: false, latency: SLOW_PHONE.latency, downloadThroughput: SLOW_PHONE.download, uploadThroughput: SLOW_PHONE.upload });
  await session.send('Emulation.setCPUThrottlingRate', { rate: SLOW_PHONE.cpu });
}

function watchPaintInPage() {
  const kept = { largest: null, element: null, shift: 0, panel: null };
  globalThis.__journeyPaint = kept;
  // When the sign-in panel is first seen, a frame at a time: the first paint and the largest do not say how long the
  // header stood alone (docs/tabletop/slow-network-invitation-plan.md, G2). A page without it reads null.
  const look = () => {
    const panel = document.getElementById('sign-in-panel');
    if (panel?.checkVisibility()) { kept.panel = performance.now(); return; }
    if (performance.now() < 60000) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  new PerformanceObserver(list => {
    const last = list.getEntries().at(-1);
    kept.largest = last.startTime;
    kept.element = last.url ? 'picture' : last.element?.tagName.toLowerCase() ?? 'text';
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  // What arrives late moves the page only on a slow network: the shift is read here too.
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) kept.shift += entry.value;
  }).observe({ type: 'layout-shift', buffered: true });
}

/** What the page painted, read in the page: no first paint is null, not zero. */
export function readPaintInPage() {
  // An entry list can be empty: its first entry is tested, not its time compared with null (Sonar S3403).
  const firstPaint = performance.getEntriesByName('first-contentful-paint')[0];
  const pictures = performance.getEntriesByType('resource').filter(entry => /\.(webp|png|jpe?g|avif|svg)(\?|$)/.test(entry.name));
  return {
    first: firstPaint ? Math.round(firstPaint.startTime) : null,
    largest: globalThis.__journeyPaint.largest === null ? null : Math.round(globalThis.__journeyPaint.largest),
    element: globalThis.__journeyPaint.element,
    shift: Math.round(globalThis.__journeyPaint.shift * 100) / 100,
    pictureBytes: pictures.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
    panel: globalThis.__journeyPaint.panel == null ? null : Math.round(globalThis.__journeyPaint.panel),
  };
}

async function onePaint(browser, url, prepare) {
  const context = await browser.newContext({ viewport: VIEWPORT, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  try {
    await prepare?.(context);
    await context.addInitScript(watchPaintInPage);
    const page = await context.newPage();
    await slowPhone(page);
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    // A page shows its panel once its script has asked who is there, and the paintings come after: the paint is
    // final once two readings, two seconds apart, agree. Nothing touches the page, so the largest paint stays open.
    let last = null;
    for (let calm = 0, tries = 0; calm < 2 && tries < 30; tries++) {
      await page.waitForTimeout(2000);
      const now = await page.evaluate(readPaintInPage);
      calm = JSON.stringify(now) === JSON.stringify(last) ? calm + 1 : 0;
      last = now;
    }
    return last;
  } finally {
    await context.close();
  }
}

/** The median, the fastest and the slowest of one reading over the runs, the median kept to `decimals` places. */
export function spread(values, decimals = 0) {
  const sorted = values.filter(value => value !== null).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = sorted.length >> 1;
  return { median: sorted.length % 2 ? sorted[middle] : Number(((sorted[middle - 1] + sorted[middle]) / 2).toFixed(decimals)), fastest: sorted[0], slowest: sorted.at(-1) };
}

export function summary(runs) {
  return {
    runs: runs.length,
    firstPaintMs: spread(runs.map(run => run.first)),
    // How many runs painted at all: a median of the few that did is not the page's.
    painted: runs.filter(run => run.largest !== null).length,
    largestPaintMs: spread(runs.map(run => run.largest)),
    largestIs: [...new Set(runs.map(run => run.element))].join(', '),
    shift: spread(runs.map(run => run.shift ?? null), 2),
    pictureBytes: spread(runs.map(run => run.pictureBytes)).median,
    // When the sign-in panel was first seen, and in how many runs: never on a signed-in home.
    panelMs: spread(runs.map(run => run.panel ?? null)),
    panelSeen: runs.filter(run => run.panel != null).length,
  };
}

/**
 * The walker signed in with the lessons skipped, on `context`'s browser. A refusal stops the paints here: `table/home`
 * would otherwise measure the sign-in panel without a word (#1093).
 */
export async function signIn(context, game) {
  const headers = { Origin: game };
  const made = await context.request.post(`${game}/api/account/dev`, { data: { username: 'Walker' }, headers });
  if (!made.ok()) throw new Error(`The host refused the account Walker: ${made.status()}`);
  const skipped = await context.request.post(`${game}/api/tutorials/sc-repo-tutorial-your-first-combat/skip`, { data: {}, headers });
  if (!skipped.ok()) throw new Error(`The host refused to skip the lessons of Walker: ${skipped.status()}`);
}

/**
 * The pages painted, named as `docs/art/page-budget.json` names them (#962): the three doors (the showcase's home, the
 * game's sign-in panel, the home of a player with nothing), then the ladder and the statistics, signed in once the
 * walker has a ranked game on them (#992).
 */
export const PAINTED = ['showcase/home', 'table/sign-in', 'table/home', 'table/leaderboard', 'table/stats'];

/**
 * One ranked game between the walker and the friend, played through its first round and conceded, as the player's
 * pages walk plays it (journeys.mjs): the ladder has two players, the statistics a record.
 */
async function rankedForTheWalker(browser, set) {
  const contexts = [];
  const person = async () => {
    const context = await browser.newContext({ viewport: VIEWPORT, isMobile: true, hasTouch: true });
    await context.addInitScript(`(${installSeatViews})(window, ${JSON.stringify({ seats: ['player1', 'player2'] })});`);
    contexts.push(context);
    return context.newPage();
  };
  try {
    const page = await person(), friend = await person();
    const walk = { page, set, person, blocked: async () => {} };
    await account(walk, page, WALKER);
    await account(walk, friend, FRIEND);
    await rankedGame(walk, friend);
  } finally {
    for (const context of contexts) await context.close().catch(() => {});
  }
}

/**
 * The pages of PAINTED, in its order: each name, its address, how its browser is prepared, and what comes first. A
 * name of PAINTED with no way to load it throws, so the list the test reads is the list the run loads.
 */
export function paintedPages(browser, set) {
  const signedIn = context => signIn(context, set.game);
  const loads = {
    'showcase/home': [`${set.showcase}/`, null],
    'table/sign-in': [`${set.game}/`, null],
    'table/home': [`${set.game}/`, signedIn],
    'table/leaderboard': [`${set.game}/leaderboard`, signedIn, () => rankedForTheWalker(browser, set)],
    'table/stats': [`${set.game}/stats`, signedIn],
  };
  return PAINTED.map(name => {
    if (!loads[name]) throw new Error(`The paints know no way to load ${name}.`);
    return [name, ...loads[name]];
  });
}

/** The pages of PAINTED, each loaded `runs` times on the slow phone. */
export async function paints(browser, showcase, { runs = PAINT_RUNS } = {}) {
  const set = await raiseSet(showcase);
  try {
    const result = { profile: { viewport: `${VIEWPORT.width}x${VIEWPORT.height}`, ...SLOW_PHONE }, pages: {} };
    // One load after the other, on purpose: two at once would share the processor that is being held back.
    for (const [name, url, prepare, first] of paintedPages(browser, set)) {
      await first?.();
      const taken = [];
      for (let run = 0; run < runs; run++) taken.push(await onePaint(browser, url, prepare));
      result.pages[name] = summary(taken);
    }
    return result;
  } finally {
    await set.close();
  }
}

const inSeconds = ms => `${Number((ms / 1000).toFixed(1))} s`;

/**
 * Each page's median largest paint and shift held to the budget file's two times (ADR 0197): a line a page, and
 * `over` when one is above its budget, was never read, or painted in fewer runs than were loaded. At the budget is
 * within it. A page the file does not name is refused: the paints and the file share their names (#962).
 */
export function judgePaints({ pages }, budget) {
  for (const key of ['largestPaintMs', 'shift']) if (typeof budget[key] !== 'number') throw new Error(`The budget names no ${key}.`);
  const named = Object.entries(pages ?? {});
  if (!named.length) throw new Error('No page was painted.');
  for (const [name] of named) if (!budget.pages?.[name]) throw new Error(`The budget file names no page ${name}.`);
  let over = false;
  const lines = named.map(([name, page]) => {
    const largest = page.largestPaintMs?.median ?? null, shift = page.shift?.median ?? null;
    const partly = largest !== null && page.painted < page.runs;
    const paintOver = largest === null || partly || largest > budget.largestPaintMs, shiftOver = shift === null || shift > budget.shift;
    over ||= paintOver || shiftOver;
    let painted = 'not painted';
    if (largest !== null) painted = partly ? `${inSeconds(largest)}, painted in ${page.painted} of ${page.runs} runs` : inSeconds(largest);
    return `${name}: largest paint ${painted}, ${paintOver ? 'over' : 'within'} ${inSeconds(budget.largestPaintMs)}; `
      + `shift ${shift === null ? 'not read' : shift}, ${shiftOver ? 'over' : 'within'} ${budget.shift}`;
  });
  return { lines, over };
}
