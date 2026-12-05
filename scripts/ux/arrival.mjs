// The invited friend's way in on a slow phone, from the invitation link to the board (G3 of
// docs/tabletop/slow-network-invitation-plan.md): what the battle's loading card says, frame by frame, and when.
// The friend is signed in before the link is opened, so the walk times the pages after the sign-in: /j/<code>, /play's
// question, then /battle until its board stands. Run from the repository's root, with the host, the content and the
// battle bundle built (the walk's `missing()`):
//
//   node scripts/ux/arrival.mjs --out <folder> [--runs 3]
//
// It writes arrival.json (each run's moments, and the median of each) and one picture per moment of the first run.
// A paint depends on the machine: compare two readings made on one machine, in one session.

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { installSeatViews } from '../../studio/browser/seat-views.js';
import { account, FRIEND, WALKER } from './journeys.mjs';
import { slowPhone, spread, SLOW_PHONE } from './paint.mjs';
import { buildShowcase, missing, raiseSet, root } from './set.mjs';

const VIEWPORT = { width: 390, height: 844 };

/**
 * Each change of what the battle's card shows, and of what /play says, a frame at a time, sent out of the page as it
 * happens: a page that navigates away (/play once its seat is taken) loses nothing it saw.
 */
function watchInPage() {
  let last = '';
  const look = () => {
    const card = document.getElementById('loading');
    const words = card?.checkVisibility() ? `${document.getElementById('load-title')?.textContent} | ${document.getElementById('load-detail')?.textContent}` : '';
    const play = location.pathname === '/play' ? ((document.getElementById('phase')?.checkVisibility() ? document.getElementById('phase').textContent : '')) : '';
    const ready = document.getElementById('battle')?.dataset.ready === 'true';
    const now = `${location.pathname} ${words} ${play} ${ready}`;
    if (now !== last) { globalThis.__arrivalSeen?.({ at: Math.round(performance.timeOrigin + performance.now()), path: location.pathname, card: words || null, play: play || null, ready }); last = now; }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

async function invitation(browser, set) {
  const context = await browser.newContext();
  const inviter = await context.newPage();
  await account({ set }, inviter, FRIEND);
  const headers = { Origin: set.game };
  const made = await inviter.request.post(`${set.game}/api/lobby/tables`, { data: { opponent: 'person' }, headers });
  if (!made.ok()) throw new Error(`The host refused ${FRIEND}'s table: ${made.status()}`);
  const [seat] = (await made.json()).seats;
  const room = await inviter.request.get(`${set.game}/api/seat/${seat.seat}`, { headers: { 'X-Seat-Token': seat.token } });
  const join = (await room.json()).waiting?.seats?.[0]?.join;
  if (!join) throw new Error(`${FRIEND}'s table names no link for its open place.`);
  return { link: `${set.game}${join}`, close: () => context.close() };
}

async function oneRun(browser, set, run, out) {
  const invited = await invitation(browser, set);
  const context = await browser.newContext({ viewport: VIEWPORT, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  try {
    await context.addInitScript(`(${installSeatViews})(window, ${JSON.stringify({ seats: ['player1', 'player2'] })});`);
    const moments = [];
    await context.exposeBinding('__arrivalSeen', (_source, moment) => { moments.push(moment); });
    await context.addInitScript(watchInPage);
    const page = await context.newPage();
    await account({ set }, page, `${WALKER}${run}`);
    await slowPhone(page);
    const started = Date.now();
    await page.goto(invited.link, { waitUntil: 'commit', timeout: 120000 });
    await page.getByRole('button', { name: /Take the place/ }).waitFor({ timeout: 120000 });
    await page.getByRole('button', { name: /Take the place/ }).click();
    await page.waitForURL(/\/battle/, { waitUntil: 'commit', timeout: 120000 });
    const pressed = Date.now();
    const shots = [];
    for (let tries = 0; tries < 400; tries++) {
      const last = moments.filter(one => one.path === '/battle').at(-1);
      // The first run is pictured: at each change of the card's words, and a second apart between them.
      if (run === 0 && out) {
        const key = `${last?.card}`;
        if (last && (shots.at(-1)?.key !== key || Date.now() - shots.at(-1).at >= 1000)) {
          shots.push({ key, at: Date.now() });
          await page.screenshot({ path: join(out, `arrival-${String(shots.length).padStart(2, '0')}-${Date.now() - pressed}ms.png`) });
        }
      }
      if (last?.ready && !last.card) break;
      await page.waitForTimeout(100);
    }
    const battle = moments.filter(one => one.path === '/battle' && one.at >= pressed - 5000);
    const at = test => { const found = battle.find(test); return found ? found.at - pressed : null; };
    return {
      play: [...new Set(moments.filter(one => one.path === '/play' && one.play).map(one => one.play))],
      cardSeenMs: at(one => one.card),
      seatNamedMs: at(one => /You play/.test(one.card ?? '')),
      inviterNamedMs: at(one => new RegExp(FRIEND).test(one.card ?? '')),
      boardMs: at(one => one.ready && !one.card),
      linkToBoardMs: battle.find(one => one.ready && !one.card) ? battle.find(one => one.ready && !one.card).at - started : null,
      cards: [...new Set(battle.map(one => one.card ?? '(no card)'))],
    };
  } finally {
    await context.close();
    await invited.close();
  }
}

async function main() {
  const given = process.argv.slice(2);
  // A flag's value is the next argument, never another flag (`--out --runs 3` names no folder).
  const value = flag => { const next = given.includes(flag) ? given[given.indexOf(flag) + 1] : null; return next?.startsWith('--') ? null : next; };
  const out = value('--out');
  const runs = given.includes('--runs') ? Number(value('--runs')) : 3;
  if (!out) throw new Error('Name a folder: --out <folder>.');
  if (!Number.isInteger(runs) || runs < 1) throw new Error('--runs counts the runs: a whole number, 1 or more.');
  const lacking = missing();
  if (lacking.length) throw new Error(lacking.join('\n'));
  const { chromium } = createRequire(join(root, 'studio/browser/package.json'))('playwright');
  await mkdir(out, { recursive: true });
  const set = await raiseSet(await buildShowcase(join(out, 'showcase')));
  const browser = await chromium.launch();
  try {
    const taken = [];
    for (let run = 0; run < runs; run++) taken.push(await oneRun(browser, set, run, out));
    const median = key => spread(taken.map(one => one[key]));
    const result = { profile: { viewport: `${VIEWPORT.width}x${VIEWPORT.height}`, ...SLOW_PHONE }, runs: taken,
      cardSeenMs: median('cardSeenMs'), seatNamedMs: median('seatNamedMs'), inviterNamedMs: median('inviterNamedMs'), boardMs: median('boardMs'), linkToBoardMs: median('linkToBoardMs') };
    await writeFile(join(out, 'arrival.json'), `${JSON.stringify(result, null, 2)}\n`);
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
    await set.close();
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
