import { effectText, chance, groupTargetLines } from './guidance.js';
import { TARGET_TAG } from './terms.js';

// A description of the current host offer, never a second targeting rule. A full multi-target selection
// can still deselect; a single-target spell can replace its target in one tap.
export function battleTargetState(model, id) {
  if (!model.opened || !model.target) return null;
  const legal = model.target.legalTargets, picked = model.picked.map(String);
  // `spoken` is the state in a sentence: the tag is short (+ Target), a screen reader says it in full.
  const of = (state, mark, text, selectable, spoken = text) => ({ state, mark, text, label: `${mark} ${text}`, selectable, spoken });
  if (model.emptyCast) return of('unavailable', '—', 'Too few targets', false);
  if (picked.includes(String(id))) return of('selected', '✓', 'Selected', true);
  if (!legal.candidates.some(one => String(one) === String(id))) return of('unavailable', '—', 'Unavailable', false);
  if (legal.maxTargets > 1 && picked.length >= legal.maxTargets) return of('unavailable', '—', 'Selection full', false);
  // A single-target spell with its pick made: the same short word, since the gold pill shows where the pick is now.
  if (picked.length && legal.maxTargets === 1) return of('legal', '+', TARGET_TAG, true, 'Change the target');
  return of('legal', '+', TARGET_TAG, true, 'Select a target');
}

// What a creature's tag says while targets are chosen. A stun is the one condition only the tag shows, and
// it decides a target as much as legality does, so it keeps the tag behind the state's mark; the border
// and the spoken label still carry the state in full. Held sideways under 620 px the tag is not drawn: the name
// carries the mark, and the stun reads as its star on the badges (battle.css, #1418).
export function battleTargetTag(state, creature) {
  if (!state) return null;
  if (!creature.isAlive) return { tag: state.label, spoken: `Defeated. ${state.spoken}` };
  if (creature.isStunned) return { tag: `${state.mark} Stunned`, spoken: `Stunned. ${state.spoken}` };
  return { tag: state.label, spoken: state.spoken };
}

function criticalChance(guide, tempo) {
  const speed = guide.chosenSpeed ?? tempo;
  if (speed === 'Quick') return guide.quickCriticalChance;
  if (speed === 'Standard') return guide.standardCriticalChance;
  return null;
}
const effects = values => Array.isArray(values) ? values.map(effectText).join(', ') || 'No effect on this target' : 'Preview unavailable';
function rowsFor(guide, selected, legal, names, critical) {
  const rows = selected.filter(id => legal.candidates.includes(id)).map(id => {
    const row = guide.targets?.find(one => one.target === id);
    return { target: id, plain: effects(row?.plain), critical: critical === 0 ? '' : effects(row?.critical),
      // The host's outcomes themselves, which the preview draws as the field's effect chips.
      plainEffects: Array.isArray(row?.plain) ? row.plain : null, criticalEffects: critical === 0 || !Array.isArray(row?.critical) ? [] : row.critical };
  });
  return groupTargetLines(rows).map(group => {
    const first = rows.find(row => row.target === group.targets[0]);
    const same = group.critical === group.plain;
    return { name: group.targets.map(id => names.get(id) ?? `Creature ${id}`).join(', '),
      plain: group.plain, critical: same ? '' : group.critical, plainEffects: first.plainEffects, criticalEffects: same ? [] : first.criticalEffects };
  });
}
/** The note that only asks for a pick: the heading's count and each target's pill say it too, so a short window drops it. */
const PICK_PROMPT = 'Select a legal target to preview its effects.';
function targetNote(model) {
  if (!model.target) return 'Targets are chosen when this hidden spell resolves. Earlier actions can change this estimate.';
  if (model.emptyCast) return 'Too few legal targets remain. Confirming sends an empty cast that may fizzle.';
  if (model.target.legalTargets.maxTargets === 0) return 'No targets required. Confirm explicitly to cast.';
  if (!model.picked.length) return PICK_PROMPT;
  return '';
}

// All numeric predictions come from this asking's guidance. No catalogue calculation, cached guide,
// feed/replay data or opponent intent is read here. The host still decides whether a command is legal.
export function battleTargetPreview(model) {
  const spell = model.target?.spell ?? model.chosen;
  if (!model.opened || !spell || !['Action', 'Intent', 'Target'].includes(model.waitingFor)) return null;
  const guide = model.reference.guidance.find(one => one.spell === spell);
  const note = targetNote(model);
  const base = { spell, cost: 'Cost preview unavailable', reason: '', critical: '', note, noteAsks: note === PICK_PROMPT, rows: [], caster: '',
    costValue: null, energyAfter: null, critChance: null, casterEffects: [],
    caveat: 'Estimate before caps and stacking. A critical can change the outcome; History records the actual result.' };
  if (!guide) return { ...base, reason: 'Preview unavailable for this question.' };
  const cost = Number.isFinite(guide.cost) && Number.isFinite(guide.energyAfterCost)
    ? `${guide.cost} energy → ${guide.energyAfterCost} after cost` : base.cost;
  const costs = { costValue: Number.isFinite(guide.cost) ? guide.cost : null, energyAfter: Number.isFinite(guide.energyAfterCost) ? guide.energyAfterCost : null };
  if (guide.unavailableReason) return { ...base, ...costs, cost, reason: guide.unavailableReason };
  const critical = criticalChance(guide, model.reference.tempo);
  const names = new Map((model.reference.creatures ?? []).map(one => [one.id, one.name]));
  const rows = model.target && !model.emptyCast ? rowsFor(guide, model.picked, model.target.legalTargets, names, critical) : [];
  let caster = '';
  if (!model.emptyCast && guide.casterEffects?.length) caster = `On caster, once: ${guide.casterEffects.map(effectText).join(', ')}`;
  else if (model.target?.legalTargets.maxTargets === 0) caster = Array.isArray(guide.casterEffects) ? 'No effect on caster.' : 'Caster preview unavailable.';
  return { ...base, ...costs, cost, rows, caster, critChance: Number.isFinite(critical) ? critical : null,
    casterEffects: !model.emptyCast && Array.isArray(guide.casterEffects) ? guide.casterEffects : [],
    critical: Number.isFinite(critical) ? `${chance(critical)} critical at this tempo` : 'Critical chance unavailable for this tempo' };
}
