// How a walk plays (docs/art/ux-craft-plan.md, UX2): a lesson with the person's own recorded answers, as
// studio/browser/battle.tutorials.js plays it, and a game's questions answered with the first choice the host
// offers. The host decides what is legal; this reads its seat view and presses what the page shows.

import { readdirSync, readFileSync } from 'node:fs';
import { waitAnswered } from '../../studio/browser/battle-step.js';
import { ROUND_END } from '../../table/terms.js';

const folder = new URL('../../scenarios/tutorials/', import.meta.url);
// The tutorial that plays to the match's end: it ends on the match result, the others on the coach's card.
const ENDS_THE_MATCH = 'to-the-end.json';

/** The series, in its order. */
export const lessons = readdirSync(folder).filter(name => name.endsWith('.json'))
  .map(name => ({ name, id: `sc-repo-tutorial-${name.slice(0, -'.json'.length)}`, file: JSON.parse(readFileSync(new URL(name, folder), 'utf8')) }))
  .map(lesson => ({ ...lesson, order: lesson.file.tutorial.order, endsTheMatch: lesson.name === ENDS_THE_MATCH }))
  .sort((one, other) => one.order - other.order);

/** The seat's view as the page last read it (studio/browser/seat-views.js, installed by the walk). */
export const latest = page => page.evaluate(() => globalThis.seatViews?.latest ?? null);

const isDecision = response => response.url().endsWith('/decision') && response.request().method() === 'POST';

/**
 * Press `selector` and read the host's answer to the decision it sends. With `until`, a sheet that sends several
 * (the tempos, one per creature), every answer is read until that sheet hides: a refusal of the second is not
 * lost behind the first's 204 (#1093). A status is read as it arrives, never a body (studio/AGENTS.md).
 */
export async function confirm(page, selector, { until = null } = {}) {
  const statuses = [];
  let refused;
  const refusal = new Promise(done => { refused = done; });
  const seen = response => {
    if (!isDecision(response)) return;
    statuses.push(response.status());
    if (response.status() !== 204) refused();
  };
  page.on('response', seen);
  try {
    const written = page.waitForResponse(isDecision);
    await page.locator(selector).click();
    await written;
    if (until) await Promise.race([page.locator(until).waitFor({ state: 'hidden', timeout: 20000 }), refusal]);
  } finally {
    page.off('response', seen);
  }
  const status = statuses.find(one => one !== 204);
  if (status !== undefined) throw new Error(`The host answered ${status} to the decision behind ${selector}.`);
}

// What the battle shows, in one read of the page.
const shows = page => page.evaluate(() => {
  const shown = id => {
    const node = document.getElementById(id), box = node?.getBoundingClientRect();
    return Boolean(box?.width && box.height) && !['hidden', 'collapse'].includes(getComputedStyle(node).visibility);
  };
  const battle = document.getElementById('battle');
  const step = shown('coach') ? document.getElementById('coach-step')?.textContent.trim() ?? '' : null;
  return {
    step, done: /^TUTORIAL .* COMPLETE$/.test(step), over: shown('match-dialog') || shown('match-open'),
    // A closed card fades out still displayed: open is what says it is there (table/AGENTS.md).
    cards: document.getElementById('concept-dialog').open, tip: shown('help-dialog'), reading: battle.dataset.reading === 'true',
    sheet: shown('planning-dialog') || shown('combat-dialog') || battle.dataset.combat === 'targets',
    command: shown('planning-open') || shown('combat-open'),
    press: ['upkeep-close', 'order-continue', 'playback-next'].find(id => shown(id) && document.getElementById(id).getAttribute('aria-disabled') !== 'true') ?? null,
  };
});

/**
 * The small word under the round's number while a round's end is read (`roundBar`, table/battle-upkeep.js): the
 * moment alone, END on a phone or ROUND END on a wide screen. Never a phase's word, nor the start's.
 */
export const END_WORD = /^(?:ROUND )?END$/;

/**
 * A round's end being read, as a player sees it: the dock's card under the page's own title for it, its OK usable,
 * and the bar's small word in the form this width shows, without the words kept for a screen reader. Null while
 * anything else is on screen. The reading waits for its OK at the pace a new game starts with (Step), so what is read
 * here stays until the walk presses it.
 */
export const roundEndRead = page => page.evaluate(title => {
  const node = id => document.getElementById(id);
  const shown = one => { const box = one?.getBoundingClientRect(); return Boolean(box?.width && box.height); };
  if (!shown(node('playback-pacing')) || node('reading-title').textContent.trim() !== title) return null;
  if (!shown(node('playback-next')) || node('playback-next').getAttribute('aria-disabled') === 'true') return null;
  const bar = node('round-phase');
  const form = [...bar.querySelectorAll('.round-short, .round-full')].find(one => one.checkVisibility()) ?? bar;
  const seen = form.cloneNode(true);
  for (const spoken of seen.querySelectorAll('.unseen')) spoken.remove();
  return { round: node('round-number').textContent.trim(), word: seen.textContent.trim(), detail: node('reading-detail').textContent.trim() };
}, ROUND_END);

/** How long a near network holds a request, in milliseconds: several frames of the page. */
export const NETWORK_MS = 120;

/**
 * The page's requests held as a near network holds them, from here on. The walk's host is on the same machine and
 * answers a cast within a frame or two, before the field has heard it was resized by the targets' dock leaving
 * (`nextResize`, battle/src/boot.ts). The page took that resize for a rotation and passed over what was left to
 * read: the cast, the round's end and the next start, one walk in three at 320 px. It now lays the cast out again
 * for a resize its dock owed (`dockMoved`, battle/src/live.ts, #1295), and `battle-pacing.spec.js` holds that. A
 * player is a network away, and so the walker stays: what it films is what a player sees.
 */
export async function aNetworkAway(page, latency = NETWORK_MS) {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: -1, uploadThroughput: -1 });
}

/**
 * Read what the battle shows until the person is asked something, the lesson is done or the match is over: the
 * upkeep, each result's OK, the revealed order's Continue, the phase tips and the concept cards. `look` is
 * called before anything is pressed, so a walk can picture what is about to be dismissed.
 */
export async function readUntilAsked(page, { look = async () => {} } = {}) {
  const end = Date.now() + 90000;
  let commandSince = null;
  for (;;) {
    const now = await shows(page);
    if (now.done || now.over) return now;
    await look(now);
    if (now.cards) { commandSince = null; await page.locator('#concept-next').click({ timeout: 2000 }).catch(() => {}); continue; }
    if (now.tip) { commandSince = null; await page.locator('#help-close').click({ timeout: 2000 }).catch(() => {}); continue; }
    if (!now.reading) {
      if (now.sheet) return now;
      if (now.command) { commandSince ??= Date.now(); if (Date.now() - commandSince > 1500) return now; } else commandSince = null;
    }
    if (Date.now() > end) throw new Error('Nothing was asked for 90 s.');
    if (now.press) await page.locator(`#${now.press}`).click({ timeout: 2000 }).catch(() => {});
    else await page.waitForTimeout(100);
  }
}

// The sheet of a question, open as the person sees it: it opens by itself, or waits behind its command.
async function openSheet(page, dialog, command, shown = () => page.locator(dialog).isVisible()) {
  const end = Date.now() + 20000;
  while (!await shown()) {
    if (Date.now() > end) throw new Error(`${dialog} did not open.`);
    if (await page.locator(command).isVisible()) await page.locator(command).click({ timeout: 2000 }).catch(() => {});
    else await page.waitForTimeout(100);
  }
}
export const openPlanning = page => openSheet(page, '#planning-dialog', '#planning-open');
const openSpells = page => openSheet(page, '#combat-dialog', '#combat-open',
  async () => await page.locator('#combat-dialog').isVisible() || await page.locator('#battle').getAttribute('data-combat') === 'targets');

// A choice pressed as a player presses it. Where the page leaves it out of reach (covered, or off the sheet), the
// walk says so through `blocked` and makes the choice by script, so the screens after it are still filmed.
export async function choose(page, selector, blocked) {
  const choice = page.locator(selector).first();
  try { await choice.click({ timeout: 5000 }); } catch (error) {
    if (!/Timeout/.test(error.message)) throw error;
    await blocked(selector);
    await choice.dispatchEvent('click');
  }
}

// The person's own recorded answers, taken in order, by the question they answer.
function recordedAnswers(file) {
  const queues = new Map();
  for (const one of file.after.filter(entry => entry.slot === file.seat)) {
    const key = `${one.kind}:${one.creature ?? ''}`;
    queues.set(key, [...(queues.get(key) ?? []), one]);
  }
  const next = (kind, creature) => queues.get(`${kind}:${creature ?? ''}`)?.shift() ?? null;
  next.peek = (kind, creature) => queues.get(`${kind}:${creature ?? ''}`)?.[0] ?? null;
  return next;
}
const nothingRecorded = Object.assign(() => null, { peek: () => null });

async function answerEvolution(page, view, next, blocked) {
  const offered = view.options.evolution.creatures.filter(one => one.availableTiers.length);
  // A lesson takes the recorded mutation; a game takes the first one offered.
  const one = next === nothingRecorded ? offered[0] : offered.find(creature => creature.availableTiers.includes(next.peek('Evolution', creature.creature)?.tier));
  if (!one) { await page.locator('#planning-pass').click(); await confirm(page, '#planning-confirm'); return; }
  const tier = next('Evolution', one.creature)?.tier ?? one.availableTiers[0];
  // A short portrait folds the creature tabs away (battle.css): there the creature is chosen on the field.
  const tab = page.locator(`#planning-creatures [data-creature="${one.creature}"]`);
  await choose(page, await tab.isVisible() ? `#planning-creatures [data-creature="${one.creature}"]` : `#actor-layer [data-creature="${one.creature}"]`, blocked);
  await choose(page, `[data-mutation="${tier}"]`, blocked);
  await confirm(page, '#planning-confirm');
}

// `tempo(index)` is a walk's own choice for the team's creature at that tab, when no answer is recorded.
async function answerSpeed(page, next, blocked, tempo = () => null) {
  const tabs = await page.locator('[data-tempo-tab]').evaluateAll(nodes => nodes.map(node => node.dataset.tempoTab));
  for (const [index, tab] of tabs.entries()) {
    await choose(page, `[data-tempo-tab="${tab}"]`, blocked);
    await choose(page, `[data-speed="${next('Speed', Number(tab))?.speed ?? tempo(index) ?? 'Standard'}"]`, blocked);
  }
  // One confirmation sends every creature's tempo: the sheet closes once all are sent.
  await confirm(page, '#planning-confirm', { until: '#planning-dialog' });
}

// `cast(offered, view)` is a walk's own choice among the spells offered, when no answer is recorded.
async function answerAction(page, view, next, look, blocked, cast = () => null) {
  const offered = view.options.action.spells, recorded = next('Action', view.waitingCreature);
  const spell = offered.find(one => one.spell === recorded?.spell) ?? cast(offered, view) ?? offered.find(one => !one.spell.includes('wait')) ?? offered[0];
  await choose(page, `[data-spell="${spell.spell}"]`, blocked);
  const legal = spell.legalTargets, kept = (recorded?.spell === spell.spell ? recorded.targets : []).filter(id => legal.candidates.includes(id));
  const targets = kept.length >= legal.minTargets ? kept : legal.candidates.slice(0, legal.minTargets);
  await look();
  for (const id of targets) await choose(page, `[data-creature="${id}"]`, blocked);
  await confirm(page, '#combat-confirm');
}

/**
 * The lesson's spell chosen as the person's recorded answer, the spell choice open: the cast begins, and the coach
 * steps aside while the targets are chosen. What the lessons' first-cast strip films (#978): a strip's frames are
 * taken once its act is done, so the act stops at the spell, where the coach's leaving starts.
 */
export async function chooseRecordedSpell(page, lesson, blocked = async () => {}) {
  const view = await asked(page, ['Action']);
  if (view.over) throw new Error(`Tutorial ${lesson.order}'s match was over before its first cast.`);
  const offered = view.options.action.spells, recorded = recordedAnswers(lesson.file)('Action', view.waitingCreature);
  const spell = offered.find(one => one.spell === recorded?.spell) ?? offered[0];
  await choose(page, `[data-spell="${spell.spell}"]`, blocked);
}

/**
 * The step a seat answered ahead of the other player is behind it once the seat is asked something else, or nothing:
 * the round waits on the other seat, and its tempos are not left until both are in (#988). A tempo sheet closes once
 * every creature's tempo is sent (`answerSpeed`), so a view that asks nothing after it is the wait, not a gap.
 */
export async function waitAhead(view, read, { timeout = 15000, interval = 100 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const now = await read();
    if (now?.over || now?.waitingAsked !== view.waitingAsked) return;
    if (Date.now() > end) throw new Error(`The ${view.waitingFor} step (asking ${view.waitingAsked}) was still asked after ${timeout / 1000} s.`);
    await new Promise(done => setTimeout(done, interval));
  }
}

/**
 * Answer what the seat is asked, its sheet open first. `look` is called once the sheet is open, and once targets are
 * asked. `ahead` says the other player has not answered yet: the step is read as behind the seat by `waitAhead`.
 */
export async function answer(page, view, { next = nothingRecorded, look = async () => {}, blocked = async () => {}, tempo, cast, ahead = false } = {}) {
  if (view.waitingFor === 'Action') await openSpells(page); else await openPlanning(page);
  await look();
  if (view.waitingFor === 'Evolution') await answerEvolution(page, view, next, blocked);
  else if (view.waitingFor === 'Speed') await answerSpeed(page, next, blocked, tempo);
  else if (view.waitingFor === 'TieOrder') { await page.locator('#planning-keep').click(); await confirm(page, '#planning-confirm'); }
  else await answerAction(page, view, next, look, blocked, cast);
  if (ahead) await waitAhead(view, () => latest(page));
  else await waitAnswered(view, () => latest(page), { timeout: 15000 });
}

// The seat's view once it asks the person something the page can answer.
export async function asked(page, kinds = null) {
  const end = Date.now() + 20000;
  for (;;) {
    const view = await latest(page);
    if (view?.waitingFor && (!kinds || kinds.includes(view.waitingFor))) return view;
    if (view?.over) return view;
    if (Date.now() > end) throw new Error(`The seat was asked nothing the walk answers (${view?.waitingFor ?? 'no view'}).`);
    await page.waitForTimeout(100);
  }
}

/**
 * Play a lesson from its first card to its end with the recorded answers. `look(now)` is called at each read
 * of the page, and `step(number)` once a step's sheet is open, before it is answered.
 */
export async function playLesson(page, lesson, { look = async () => {}, step = async () => {}, blocked = async () => {} } = {}) {
  const tutorial = lesson.file.tutorial, next = recordedAnswers(lesson.file);
  for (let turn = 0; turn < 120; turn++) {
    const now = await readUntilAsked(page, { look });
    if (now.done) return;
    // An assisted question is answered by the host: the person answers the kinds the lesson teaches.
    const view = await asked(page, tutorial.teaches);
    await answer(page, view, { next, blocked, look: async () => { const number = /^STEP (\d+)/.exec((await shows(page)).step ?? '')?.[1]; if (number) await step(Number(number)); } });
  }
  throw new Error(`Tutorial ${lesson.order} did not end in 120 questions.`);
}

/** Play a game's questions until `until(view)` holds for the seat's view at a question. */
export async function playUntil(page, until, { look = async () => {}, blocked = async () => {}, tempo, cast } = {}) {
  for (let turn = 0; turn < 60; turn++) {
    const now = await readUntilAsked(page, { look });
    if (now.over) return;
    const view = await asked(page);
    if (view.over || until(view)) return;
    await answer(page, view, { look, blocked, tempo, cast });
  }
  throw new Error('The game did not get there in sixty questions.');
}

/** Follow an invitation signed in, take the place, and wait for the battle to be live. */
export async function takeSeat(page, invitation) {
  await page.goto(invitation);
  await page.getByRole('button', { name: /Take the place/ }).click({ timeout: 30000 });
  await page.locator('#battle[data-connection="live"]').waitFor({ timeout: 30000 });
}
