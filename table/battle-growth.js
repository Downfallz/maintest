import { cardsById } from './card.js';
import { talentClasses, familyRoot, talentPalette, classColour } from './mat.js';
import { creatureLabel } from './battle-live.js';

/**
 * How far down the stage the reveal's crests start (#1077): under the receipt that floats over the field's top, 4 px
 * clear of it. The receipt's arrival rise (`translate`, the kit's `.motion-arrive`) is taken out, so a frame drawn
 * mid-rise still puts the crests under where the receipt settles (#1091). `translate` is the receipt's computed value.
 */
export function crestInset(receipt, stage, translate) {
  if (!stage || !receipt.height) return 0;
  const rising = Number.parseFloat(String(translate).split(' ')[1] ?? '0') || 0;
  return Math.max(0, receipt.bottom - rising - stage.top + 4);
}

// A public reference: never pass evolutionChoices to talentClasses. Pending own picks belong only in
// the private command sheet; both teams' acquired tiers change at PurchasesRevealed on the host.
export function mutationReference(view, catalogue, selectedId) {
  const board = view?.board;
  const roster = [...(board?.allies ?? []).map(one => ({ ...one, enemy: false })),
    ...(board?.enemies ?? []).map(one => ({ ...one, enemy: true }))];
  const creature = roster.find(one => String(one.id) === String(selectedId)) ?? roster[0];
  const offer = !creature?.enemy && view?.waitingFor === 'Evolution' ? view.options?.evolution : null;
  const packages = talentClasses(catalogue, cardsById(catalogue), creature, offer);
  const byId = new Map(packages.map(pack => [pack.id, pack]));
  const families = new Map();
  for (const pack of packages.filter(one => one.status === 'known')) {
    const root = familyRoot(pack, byId), current = families.get(root.id);
    families.set(root.id, { name: root.name, stage: Math.max(current?.stage ?? 0, pack.level) });
  }
  return { available: Boolean(board && !view.waiting), selected: creature?.id ?? null,
    roster: roster.map(one => ({ id: one.id, name: creatureLabel(board, one.id), enemy: one.enemy, alive: one.isAlive !== false })),
    packages, families: [...families.values()],
    current: board?.roundNumber ?? null, over: Boolean(view?.over),
    next: !view?.over && Number.isInteger(board?.nextEvolutionRound) && board.nextEvolutionRound >= (board.roundNumber ?? 0) ? board.nextEvolutionRound : null };
}

const whole = value => (Number.isInteger(value) && value > 0 ? value : null);
// The steps of a round once its tempos are in, and with the tempos themselves every step past the mutation pick:
// from there a mutation round's picks are public. The round's start and the pick are named by neither list.
const PAST_TEMPOS = ['TurnOrderResolution', 'TieOrder', 'IntentSelection', 'Activation', 'Cleanup', 'Finalization'];
const PAST_THE_PICK = new Set(['Speed', ...PAST_TEMPOS]);

/**
 * When the mutation rounds come, read from what the host serves and never worked out here (ADR 0056): the board's
 * next mutation round, this one included, and the one after it; the rule set's gap between two and its picks.
 * `now` is a mutation round, `soon` the round before one, `revealed` a mutation round past its picks. `upcoming` is
 * the round a line names as the next one: after the reveal, the one that follows. `none` says the host named no
 * further mutation round, and `last` that it named none after this one, which a board that carries no such field
 * never says. Nothing is named before the match begins or once it is over.
 */
export function mutationSchedule(view, catalogue) {
  const board = view?.board, live = Boolean(board) && !view.over && !view.waiting && Number.isInteger(board.roundNumber);
  const round = live ? board.roundNumber : null;
  const next = live && whole(board.nextEvolutionRound) >= round ? board.nextEvolutionRound : null;
  const following = next !== null && whole(board.followingEvolutionRound) > next ? board.followingEvolutionRound : null;
  const now = next !== null && next === round;
  const revealed = now && PAST_THE_PICK.has(board.subPhase);
  // The host says "none after this one" with a null: a board that carries no such field says nothing.
  const last = now && board.followingEvolutionRound === null;
  let upcoming = next, none = live && board.nextEvolutionRound === null;
  if (revealed) { upcoming = following; none = last; }
  else if (now) upcoming = null;
  return { round, now, soon: next !== null && next === round + 1, revealed, last, next, following, upcoming, none,
    interval: whole(catalogue?.rules?.evolutionInterval), picks: whole(catalogue?.rules?.evolutionPicksPerOpportunity) };
}

const NO_MORE = 'No more mutation rounds';
const nextIs = round => `Next mutation round: ${round}`;

// When the next mutation round comes, as a label: the Mutation Tree's progress line (docs/art/journeys/windows.md).
export function mutationRoundLabel(schedule) {
  if (schedule.now && !schedule.revealed) return 'This is a mutation round';
  if (schedule.upcoming !== null) return nextIs(schedule.upcoming);
  return schedule.none ? NO_MORE : '';
}

// The same as one sentence: Help's line (docs/art/journeys/match.md, `second-round`).
export function mutationRoundLine(schedule) {
  const label = mutationRoundLabel(schedule);
  return label ? `${label}.` : '';
}

/**
 * The mutation round a reveal's receipt names as the next one. A reveal of the board's round is proof that its
 * picks are public, whatever step the board says: the board and the feed do not wait for each other.
 */
export function afterRevealLabel(schedule, round) {
  if (!schedule.now || schedule.round !== round) return mutationRoundLabel(schedule);
  if (schedule.following !== null) return nextIs(schedule.following);
  return schedule.last ? NO_MORE : '';
}

// What a round's start receipt adds on a mutation round and on the round before one; nothing on any other round.
export function roundStartLine(schedule) {
  if (schedule.now) return 'This is a mutation round.';
  return schedule.soon ? 'Next round is a mutation round.' : '';
}

function tempoCommitted(board, round) {
  if ((board.roundNumber ?? 0) > round || PAST_TEMPOS.includes(board.subPhase)) return true;
  if (board.subPhase !== 'Speed') return false;
  const given = new Set((board.speedChoices ?? []).map(one => one.creature));
  const living = (board.allies ?? []).filter(one => one.isAlive !== false);
  return living.length > 0 && living.every(one => given.has(one.id));
}

// The initial read is a baseline, including on reload/return from a hidden tab. Only a new public reveal
// can announce an unlock; a private submission, catalogue change, or board diff alone cannot do it.
export function createBattleGrowth() {
  // `revealed` holds, per creature, the tiers the feed has shown: a board listing more is ahead of its own feed.
  let seen = null, known = new Map(), revealed = new Map(), pending = new Map(), presented = new Map(), receipt = null;
  function reset() { seen = null; known.clear(); revealed.clear(); pending.clear(); presented.clear(); receipt = null; }
  function receive(view, catalogue) {
    if (!view?.board || view.replay || view.waiting) { reset(); return; }
    const first = seen === null;
    const entries = (view.feed ?? []).filter(entry => Number.isInteger(entry.sequence));
    const end = Math.max(-1, ...entries.map(entry => entry.sequence), Number.isInteger(view.feedNext) ? view.feedNext - 1 : -1);
    if (seen !== null) {
      const fresh = [...new Map(entries.filter(entry => entry.sequence > seen).map(entry => [entry.sequence, entry])).values()].sort((a, b) => a.sequence - b.sequence);
      for (const entry of fresh) {
        if (entry.event?.kind !== 'PurchasesRevealed') continue;
        const rows = [];
        const byId = new Map((catalogue?.packages ?? []).map(pack => [pack.id, pack]));
        const palette = talentPalette(catalogue, cardsById(catalogue));
        for (const choice of entry.event.choices ?? []) {
          const pack = catalogue?.packages?.find(one => one.id === choice.tier);
          const creature = [...(view.board.allies ?? []), ...(view.board.enemies ?? [])].find(one => one.id === choice.creature);
          if (!creature) continue;
          const before = known.get(choice.creature) ?? new Set();
          // The board is read before the feed and neither waits for the other: it may not hold the purchase yet.
          const behind = !creature.acquiredTiers?.includes(choice.tier);
          const spells = (pack?.spells ?? []).filter(id => !before.has(id) && (behind || creature.knownSpells?.includes(id)));
          revealed.set(choice.creature, new Set([...(revealed.get(choice.creature) ?? []), choice.tier]));
          for (const id of spells) before.add(id);
          known.set(choice.creature, before);
          if (view.board.allies?.some(one => one.id === choice.creature)) {
            const ids = pending.get(choice.creature) ?? new Set();
            spells.forEach(id => ids.add(id)); pending.set(choice.creature, ids);
          }
          // What a reader needs to tell the reveals apart at a glance: the family's colour, the stage it reached,
          // and what it bought this round. An unpublished tier keeps its id and claims nothing else.
          const root = pack ? familyRoot(pack, byId) : null;
          const cards = spells.map(id => catalogue?.cards?.find(card => card.id === id));
          rows.push({ creature: choice.creature, tier: choice.tier, name: creatureLabel(view.board, choice.creature),
            enemy: !view.board.allies?.some(one => one.id === choice.creature), mutation: pack?.name ?? choice.tier,
            spells: spells.map((id, i) => cards[i]?.name ?? id),
            stage: pack?.level ?? null, family: root?.name ?? null, colour: classColour(root?.id ?? choice.tier, palette),
            initiative: Number.isFinite(pack?.initiativeBonus) ? pack.initiativeBonus : null, passives: pack?.passiveLines ?? [],
            details: spells.map((id, i) => ({ name: cards[i]?.name ?? id, cost: cards[i]?.cost ?? null, targeting: cards[i]?.targeting ?? null })) });
        }
        // Catch-up keeps the latest public reveal. Every reveal remains available in History.
        if (rows.length) receipt = { sequence: entry.sequence, round: entry.event.roundId ?? entry.round, rows,
          counts: { ours: rows.filter(row => !row.enemy).length, theirs: rows.filter(row => row.enemy).length } };
      }
    }
    seen = Math.max(seen ?? -1, end);
    // The reveal is read before the tempos: once this seat has given every tempo, or the round has moved past
    // them, its crests and receipt clear by themselves. A gap between two tempo askings is not a commit.
    if (receipt && tempoCommitted(view.board, receipt.round)) receipt = null;
    // A board ahead of the feed (a purchase applied, its reveal not yet recorded) must not become the baseline
    // the reveal is compared with, or its new spells would read as already known.
    for (const one of [...(view.board.allies ?? []), ...(view.board.enemies ?? [])]) {
      if (first) revealed.set(one.id, new Set(one.acquiredTiers ?? []));
      if ((one.acquiredTiers ?? []).every(tier => revealed.get(one.id)?.has(tier))) known.set(one.id, new Set(one.knownSpells ?? []));
    }
  }
  function highlights(action, visible) {
    for (const [actor, shown] of presented) if (shown.question !== action.question) presented.delete(actor);
    if (!visible || !action.opened || action.target || !['Action', 'Intent'].includes(action.waitingFor)) return [];
    const ids = pending.get(action.actor);
    const shown = presented.get(action.actor) ?? { question: action.question, ids: new Set() };
    for (const id of ids ?? []) if (action.known.includes(id) || action.spells.includes(id)) { shown.ids.add(id); ids.delete(id); }
    if (shown.ids.size) presented.set(action.actor, shown);
    return [...shown.ids];
  }
  // The spells a reveal granted a creature of the seat that its spellbook has not shown yet (UX12b): the inspection
  // marks them New, and reading them there does not spend the mark.
  const fresh = creature => [...(pending.get(Number(creature)) ?? [])];
  return { receive, reset, highlights, fresh, receipt: () => receipt, dismiss: () => { receipt = null; } };
}
