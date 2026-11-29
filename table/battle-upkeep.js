import { roundEnergyGrants, upkeepTicks, upkeepText, retainRoundEvents } from './feed.js';
import { creatureLabel } from './battle-live.js';
import { tickChip } from './effect-chips.js';
import { phaseLabel } from './terms.js';

export const missingRoundEnergy = 'Ordinary round energy was not recorded. Its actual gain is unknown.';
const roundOf = entry => entry.event?.roundId ?? entry.round;

// Only the two public upkeep events enter this receipt. Current boards supply names and inspection links,
// never historical amounts, survival, conditions or durations (their snapshot can be several phases later).
export function upkeepReceipt(entries, round, board) {
  const events = entries.filter(entry => roundOf(entry) === round).sort((a, b) => a.sequence - b.sequence);
  const energy = events.find(entry => entry.event?.kind === 'RoundEnergyGranted');
  const ongoing = events.find(entry => entry.event?.kind === 'OngoingEffectsApplied');
  if (!energy && !ongoing) return null;
  const rows = ticks => ticks.map(tick => ({ ...tick, text: upkeepText(tick), label: creatureLabel(board, tick.creature),
    side: board?.allies?.some(one => one.id === tick.creature) ? 'Your team' : 'Opponent',
    inspectable: [...(board?.allies ?? []), ...(board?.enemies ?? [])].some(one => one.id === tick.creature) }));
  return { round, energy: rows(roundEnergyGrants(energy?.event)), ongoing: rows(ongoing ? upkeepTicks(ongoing.event) : []),
    energyNote: energy ? (energy.event.grants?.length ? '' : 'No ordinary energy grants recorded.') : missingRoundEnergy,
    ongoingNote: ongoing ? 'No ongoing effects ticked.' : 'Ongoing-effect details have not been received.',
    complete: Boolean(ongoing) };
}

// A bounded, tab-local high-water mark, containing no tokens, choices, boards or receipt facts. Reloads and
// reconnects must not announce an already presented round. Blocked storage falls back to this page's memory.
export function createBattleUpkeep(storage) {
  const storageKey = 'downfall.arena.upkeep.seen.v1';
  let seen = {};
  try {
    const saved = JSON.parse(storage?.getItem(storageKey) ?? '{}');
    seen = Object.fromEntries(Object.entries(saved).filter(([key, value]) => key.length < 200 && Number.isInteger(value) && value > 0).slice(-32));
  } catch { /* No presentation history is required to play. */ }
  let scope = '', entries = [], latest = null, observed = 0, pendingRound = 0;
  function mark(round) {
    if (!scope) return;
    delete seen[scope]; seen[scope] = round;
    seen = Object.fromEntries(Object.entries(seen).slice(-32));
    try { storage?.setItem(storageKey, JSON.stringify(seen)); } catch { /* Keep the in-memory mark. */ }
  }
  function reset(key = '') {
    scope = key; entries = []; latest = null; observed = seen[scope] ?? 0; pendingRound = 0;
  }
  function clear() { entries = []; latest = null; }
  function receive(view) {
    if (!view?.board) { clear(); return; }
    latest = view;
    const round = view.board.roundNumber ?? 0;
    entries = retainRoundEvents(entries, (view.feed ?? []).filter(entry => ['RoundEnergyGranted', 'OngoingEffectsApplied'].includes(entry.event?.kind)), round);
    if (round > observed) {
      // Joining an already advanced match is not an observed round transition. Neither is reaching a round
      // whose combat has begun (a page opened mid-round, or back after rounds away): its upkeep is long past
      // and stays in History rather than interrupting the turn the player came back to.
      const begun = ['IntentSelection', 'Activation', 'Cleanup', 'Finalization'].includes(view.board.subPhase);
      if (!begun && ((round === 1 && !view.over) || observed > 0)) pendingRound = round;
      else mark(round);
      observed = round;
    }
  }
  function model() {
    const available = Boolean(latest?.board && !latest.waiting && !latest.replay);
    const receipt = available ? upkeepReceipt(entries, latest.board.roundNumber, latest.board) : null;
    return { available, receipt, pending: Boolean(receipt?.complete && pendingRound === receipt.round && receipt.round > (seen[scope] ?? 0)) };
  }
  function presented(round = model().receipt?.round) {
    if (Number.isInteger(round) && round > (seen[scope] ?? 0)) mark(round);
    if (pendingRound <= round) pendingRound = 0;
  }
  return { reset, clear, receive, model, presented };
}

// Compact presentation shares the recorded deltas with the full receipt. One marker per recipient
// avoids covering one creature with several badges when recovery and bleed tick together.
export function upkeepDisplay(energy, ongoing, energyNote = '') {
  const count = energy.length;
  const subjects = count === 1 ? '1 creature' : `${count} creatures`;
  let energySummary = energyNote;
  const each = count && energy.every(row => row.amount === energy[0].amount) ? energy[0].amount : null;
  const grant = each === null ? 'Round energy' : `+${each} energy each`;
  if (count) energySummary = `${grant} · ${subjects}`;
  const summary = [energySummary];
  const markers = new Map();
  for (const row of [...energy, ...ongoing]) {
    const id = String(row.creature);
    if (!markers.has(id)) markers.set(id, { id, name: row.label, side: row.side, lines: [] });
    markers.get(id).lines.push({ text: `${row.sign}${row.amount} ${row.unit === 'energy' ? 'EN' : 'HP'}`, tone: row.tone, chip: tickChip(row) });
  }
  if (ongoing.length === 1) summary.push(`${ongoing[0].label} · ${ongoing[0].text}`);
  if (ongoing.length > 1) summary.push(`${ongoing.length} ongoing effects`);
  // What the start gave, for the round's bar to word (roundBar below): the grant every creature had, or that they differed.
  return { summary: summary.filter(Boolean).join(' · '), bar: { moment: 'start', each, given: count > 0 }, markers: [...markers.values()] };
}

const MUTATION_SOON = 'MUTATION NEXT ROUND';
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const barWord = (short, full = short, said = '', saidFull = '', icon = null) => ({ short, full, icon, said, saidFull });

function startWord(phase, moment) {
  const given = moment?.moment === 'start' ? moment : null;
  if (Number.isInteger(given?.each)) return barWord(`+${given.each}`, `+${given.each} ENERGY EACH`, `Round start: +${given.each} energy each`, 'Round start', 'energy-gain');
  if (given?.given) return barWord('ENERGY', 'ROUND ENERGY', 'Round start: round energy', 'Round start');
  return barWord('START', phaseLabel(phase).toUpperCase());
}
function endWord(phase, moment) {
  const over = moment?.moment === 'end' ? moment : null;
  if (over?.ended) return barWord(`${over.ended} ENDED`, plural(over.ended, 'CONDITION ENDED', 'CONDITIONS ENDED'), `Round end: ${plural(over.ended, 'condition ended', 'conditions ended')}`, 'Round end');
  if (over?.immune) return barWord(`${over.immune} IMMUNE`, `${over.immune} IMMUNE TO STUN`, `Round end: ${over.immune} immune to stun`, 'Round end');
  return barWord('END', phaseLabel(phase).toUpperCase());
}
/**
 * The small word under the round's number (docs/art/journeys/match.md, `second-round`). It names a phase only
 * while a player decides or watches a cast. At a round's start it says what the start gave and at its end what
 * ended: `short` under the number on a phone, `full` on a wide screen, `said` and `saidFull` what a screen reader
 * hears after each. `moment` is the `bar` of the start's display above or of the end's reading (battle-playback.js).
 * The round before a mutation round (`soon`, the schedule's, table/battle-growth.js) a phase's word counts down to it.
 * @param {{ waiting?: boolean, phase?: string, soon?: boolean, moment?: { moment: string, each?: number | null, given?: boolean, ended?: number, immune?: number } | null }} [state]
 */
export function roundBar({ waiting = false, phase = '', moment = null, soon = false } = {}) {
  if (waiting) return barWord('WAITING');
  if (phase === 'StartOfRound') return startWord(phase, moment);
  if (phase === 'EndOfRound') return endWord(phase, moment);
  const word = phaseLabel(phase).toUpperCase();
  // The round before a mutation round, beside a phase: in sight where the bar has the room, in the name elsewhere.
  if (soon && ['Planning', 'Combat'].includes(phase)) return barWord(word, `${word} · ${MUTATION_SOON}`, MUTATION_SOON.toLowerCase());
  return barWord(word);
}
