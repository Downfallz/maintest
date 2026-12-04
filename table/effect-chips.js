import { IMMUNE_PLAQUE } from './terms.js';

// One vocabulary for every effect shown on a creature: a spell's outcome at impact, an upkeep tick, a condition
// ending in the aftermath. A chip says what moved (its kind, which picks the icon and colour), by how much, and
// keeps the engine's own words as its text for screen readers, History and the specs.
const words = value => String(value ?? '').replace(/([a-z])([A-Z])/g, '$1 $2');
const signed = (sign, amount) => `${sign}${amount}`;

/** A recorded spell outcome (feed.js recapAction effect) as a chip. */
export function outcomeChip(effect) {
  const amount = Number.isInteger(effect?.amount) ? effect.amount : effect?.effect?.amount ?? effect?.effect?.amountPerRound;
  const text = effect?.text ?? '';
  switch (effect?.kind) {
    case 'DamageOutcome': return { kind: 'damage', value: signed('−', amount ?? 0), critical: effect.critical === true, text };
    case 'HealOutcome': return { kind: 'heal', value: signed('+', amount ?? 0), text };
    case 'EnergyOutcome': return amount < 0 ? { kind: 'drain', value: signed('−', -amount), text } : { kind: 'energy', value: signed('+', amount ?? 0), text };
    case 'EnergyDrainOutcome': return { kind: 'drain', value: signed('−', Math.abs(amount ?? 0)), text };
    case 'ConditionOutcome': {
      const condition = effect.effect?.kind ?? null;
      return { kind: 'condition', condition, value: [words(condition ?? 'Condition'), Number.isInteger(amount) ? amount : ''].filter(Boolean).join(' '), text };
    }
    default: return { kind: 'other', value: text || 'Effect', text };
  }
}

/** An upkeep tick (feed.js roundEnergyGrants / upkeepTicks row) as a chip. */
export function tickChip(row) {
  const text = `${row.sign}${row.amount} ${row.unit === 'energy' ? 'EN' : 'HP'}`;
  if (row.unit === 'energy') return { kind: row.sign === '−' ? 'drain' : 'energy', value: signed(row.sign, row.amount), text };
  return { kind: row.sign === '−' ? 'damage' : 'heal', value: signed(row.sign, row.amount), text };
}

/**
 * A condition that ended in the aftermath, or a stun immunity gained, as a chip. The plaque says the condition's
 * short word, which the host serves with its cue (`plaque`, #1396): at 320 px a row's three plaques share the width
 * of three creatures, so it says `off`, not `ends`. The text keeps the whole name, for screen readers and History.
 */
export function endedChip(condition, effects = []) {
  const whole = words(condition ?? 'Condition');
  const plaque = effects.find(cue => cue.kind === condition)?.plaque || whole;
  return { kind: 'ends', condition, value: `${plaque} off`, text: `${whole} ends` };
}
// The chip's icon is the stun's, so its word need not say it.
export function immuneChip() {
  return { kind: 'immune', value: IMMUNE_PLAQUE, text: 'Immune to stun' };
}
