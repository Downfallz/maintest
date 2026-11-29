// The effects bench (`/battle-lab?bench`, docs/art/battle-craft-plan.md, BC2): one authored spell look played on
// chosen creatures of the laboratory's fixture. It holds no rule and reads no host: who is struck is where the
// creature stands, not what a spell does. Never import this module from the live table.
import { battleFixture } from './battle-lab-fixture.js';
import { IMPACT_MS, REDUCED_MS, SETTLE_MS, WINDUP_MS, playbackRate } from './battle-timing.js';
import { spellVisual } from './battle-playback.js';
import { stageLabel } from './terms.js';

const words = id => id.split(':')[1].split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');

// Every entry of `data/presentation/spell-art.json`, in the order of their names. `spells` is what the content
// says of each id (`battle/bench-spells.mjs`, read when the bundle is built): the name a player reads, the
// mutations that teach it and whether a creature starts with it. An id it lacks is named by its slug, and what
// casts it is left unsaid. An entry with a staging carries it (ADR 0196).
function castBy(spell) {
  if (spell?.mutations?.length) return spell.mutations.map(one => `${one.name}, ${stageLabel(one.level)}`).join(' / ');
  return spell?.starting ? 'starting spell' : '';
}
export function benchEntries(art, spells = {}) {
  return Object.entries(art)
    .map(([id, { family, motif, delivery, staging }]) => ({ id, name: spells[id]?.name ?? words(id), castBy: castBy(spells[id]),
      family, motif, delivery, ...(staging ? { staging } : {}) }))
    .sort((one, other) => one.name.localeCompare(other.name, 'en'));
}

// How the bench lists an entry, and how a film strip is titled: the spell, what casts it, its look, then what
// the film asked of it.
export function benchTitle(entry) {
  return [entry.name, entry.castBy, entry.family, entry.motif, entry.delivery].filter(Boolean).join(' · ');
}
export function filmTitle(entry, { speed = 1, outcome = 'played', wound = false, crit = false, damage = 0, defeat = false, round = 1, still = false } = {}) {
  // A film of the field at rest plays no spell: it is titled by the ground it shows.
  if (still) return ['The field at rest', `round ${round}`, `${speed}×`].join(' · ');
  const played = outcome !== 'fizzled';
  const asked = [played ? '' : 'fizzled', wound && played ? 'the caster pays in blood' : '', crit && played ? 'a critical' : '',
    damage > 0 && played ? `${damage} health lost` : '', defeat && played ? 'the blow defeats' : '', round > 1 ? `round ${round}` : ''];
  return [benchTitle(entry), ...asked.filter(Boolean), `${speed}×`].join(' · ');
}

// The rounds the bench can stand in: the ground changes with the round (`battle/src/battle-horizon.ts`), up to
// the last fault a long match opens.
export const BENCH_ROUNDS = Object.freeze({ first: 1, last: 30 });
export function benchRound(asked) {
  const round = Math.round(Number(asked));
  return Number.isFinite(round) ? Math.min(BENCH_ROUNDS.last, Math.max(BENCH_ROUNDS.first, round)) : BENCH_ROUNDS.first;
}

// What the bench can ask of a play, each a fixture's choice and no rule: the spell played or fizzled.
export const BENCH_OUTCOMES = Object.freeze(['played', 'fizzled']);

// One sample staging a primitive of the effects kit, so a primitive can be seen and filmed before a spell uses
// it. They are the bench's own, not content: no spell is drawn this way until its stage of the plan stages it.
const sample = (beat, look, staging) => ({ id: `kit:${beat}`, name: `Kit: ${beat}`, family: look.family, motif: look.motif, delivery: look.delivery, staging });
export function benchSamples() {
  const physical = { family: 'physical', motif: 'impact', delivery: 'melee' };
  const elemental = { family: 'elemental', motif: 'fire', delivery: 'cast' };
  const necromantic = { family: 'necromantic', motif: 'spirits', delivery: 'cast' };
  const biological = { family: 'biological', motif: 'quill', delivery: 'projectile' };
  const astral = { family: 'astral', motif: 'vital', delivery: 'cast' };
  return [
    // No staging at all: every spell has one since BC8, and what plays without one (a page older than its
    // catalogue, a kit that did not arrive) is still the motif alone. This one keeps that seen and tested.
    { id: 'kit:plain', name: 'Kit: no staging', ...elemental },
    sample('burst', physical, [{ beat: 'motif', at: 840, lasts: 700 }, { beat: 'burst', at: 840, count: 8, shape: 'shard', tint: 'bone', direction: 'along', spread: 50 }]),
    sample('flow', elemental, [{ beat: 'motif', at: 840 }, { beat: 'flow', at: 900, lasts: 900, shape: 'spark', tint: 'ember' }]),
    sample('trail', biological, [{ beat: 'trail', at: 240, lasts: 600 }, { beat: 'motif', at: 840 }]),
    sample('gather', necromantic, [{ beat: 'gather', at: 100, lasts: 700, level: 'feet' }, { beat: 'motif', at: 840 }]),
    // The three forms of the glow: the soft light, a shock ring aimed along the blow, then one all around.
    sample('glow', astral, [{ beat: 'glow', at: 840, lasts: 500 }, { beat: 'glow', at: 840, lasts: 400, shape: 'ring', direction: 'along', reach: 300 },
      { beat: 'glow', at: 1000, lasts: 400, shape: 'ring', reach: 300 }, { beat: 'motif', at: 840 }]),
    sample('flash', physical, [{ beat: 'flash', at: 840 }, { beat: 'motif', at: 840, lasts: 120 }]),
    sample('shake', physical, [{ beat: 'shake', at: 900, lasts: 240, strength: .5 }, { beat: 'motif', at: 840, lasts: 700 }]),
    sample('pulse', astral, [{ beat: 'pulse', at: 840, lasts: 600, strength: 1 }, { beat: 'motif', at: 840 }]),
    // The view moves in on the caster over the windup and lets go as the blow lands.
    sample('push', physical, [{ beat: 'push', at: 120, lasts: 600, strength: 1 }, { beat: 'motif', at: 840 }]),
    // More than the field may hold: seven streams of 24 start together on each target (#882). The kit gives
    // each only the room the streams before it left, so the field never holds more than its budget.
    sample('budget', elemental, [{ beat: 'motif', at: 840 },
      ...Array.from({ length: 7 }, () => ({ beat: 'flow', at: 900, lasts: 900, count: 24, shape: 'spark', tint: 'ember' }))]),
  ];
}

// The six creatures of the laboratory's fixture, yours first, each with the side it stands on.
export function benchCreatures() {
  const board = battleFixture();
  const stand = enemy => one => ({ id: one.id, name: one.name, form: one.form, isAlive: true, enemy });
  return [...board.allies.map(stand(false)), ...board.enemies.map(stand(true))];
}

// The first creature across the field: what a choice of caster starts from.
export function benchDefaultTargets(actor) {
  const creatures = benchCreatures();
  const caster = creatures.find(one => one.id === actor);
  const across = creatures.find(one => one.enemy !== caster?.enemy);
  return caster && across ? [across.id] : [];
}

// The length of one play at a speed, and the stage the scene shows once so much of it has elapsed.
export function benchDuration(speed = 1) {
  return (WINDUP_MS + IMPACT_MS) / playbackRate(speed);
}
export function benchStage(elapsed, speed = 1) {
  const rate = playbackRate(speed);
  if (elapsed < WINDUP_MS / rate) return 'windup';
  return elapsed < (WINDUP_MS + IMPACT_MS) / rate ? 'impact' : 'resolved';
}

// How long a critical's word stands, from the start of the play. The live page says it from the impact to the end of
// the settle that holds the result (`battle/src/live.ts`). With less motion the play is the frame after the action,
// which is reading time and keeps its length at any speed, then the same settle.
export function benchWordEnds(speed = 1, reduced = false) {
  const rate = playbackRate(speed);
  return reduced ? REDUCED_MS + SETTLE_MS / rate : (WINDUP_MS + IMPACT_MS + SETTLE_MS) / rate;
}

// The frame the scene presents. The first round keeps the ground whole; `round` is the fixture's word for another
// one (BC9), and a film waits for that round's scenery before it starts, so no plate loads mid-film.
// The cue of a cast that played: who received it, what it did, and the caster's own blood when it pays in it.
function playedCue({ entry, actor, paid, known, contact, struck, changes, crit }) {
  const recipients = paid && !known.includes(actor) ? [...known, actor] : known;
  // A caster among the recipients of its own ward or heal received the spell as well as its cost: with the wound
  // alone, the scene draws the cost and nothing of the spell on it. A spell that strikes is all harm to its
  // caster on the live page, and stays the wound alone.
  const own = paid && known.includes(actor) && struck.length === 0
    ? [{ creature: actor, text: entry.name ?? '', tone: 'neutral', wound: false }] : [];
  const effects = paid ? [{ creature: actor, text: 'Blood cost', tone: 'harm', wound: true }, ...own] : [];
  return { kind: struck.length || paid ? 'strike' : 'pulse',
    visual: { family: entry.family, motif: entry.motif, delivery: entry.delivery, ...(entry.staging ? { staging: entry.staging } : {}) },
    recipients, contact, struck, effects, changes, roll: crit ? { critical: true } : null };
}

// The word of a critical is on the field from the impact until the result leaves, a settle after the play.
const wordHeld = (stage, settled) => stage === 'impact' || (stage === 'resolved' && !settled);
// What the blow did to each creature struck: the health lost, and the first one felled when the fixture says so.
function benchChanges(struck, damage, fallen) {
  return struck.flatMap(id => {
    const change = { ...(damage > 0 ? { health: -damage } : {}), ...(id === fallen ? { defeated: true } : {}) };
    return Object.keys(change).length ? [{ creature: id, ...change }] : [];
  });
}

// A creature across the field from the caster is struck; one on the caster's side, or the caster, receives.
// A fizzle is drawn as the live page draws one (`actionCue`): the fizzle's mark on the caster, and no outcome.
// A caster who pays in blood receives a wound, as a blood cost's harm to its caster is drawn.
// `damage` is the health each struck creature loses, which is the weight of the blow (`table/battle-motion.js`);
// `defeat` fells the first one struck, from the impact on. Both are the fixture's word, as a cue's changes are
// the host's on the live page.
// `crit` makes the cast a critical (#1309): the cue says it crit, and the frame names its caster from the impact on, so
// the field says `Crit!` beside it as on the live page (ADR 0208). The live page holds a result for a settle, the word
// with it: the bench's resolved frame keeps the word until it is `settled`.
export function benchFrame({ entry, actor, targets, stage, outcome = 'played', wound = false, damage = 0, defeat = false, round = 1, crit = false, settled = false }) {
  const standing = benchCreatures();
  const caster = standing.find(one => one.id === actor);
  const known = targets.filter(id => standing.some(one => one.id === id));
  const contact = known.filter(id => id !== actor);
  const played = outcome !== 'fizzled';
  const struck = contact.filter(id => standing.find(one => one.id === id).enemy !== caster?.enemy);
  const fallen = defeat && played ? struck[0] : undefined;
  const creatures = fallen && (stage === 'impact' || stage === 'resolved')
    ? standing.map(one => one.id === fallen ? { ...one, isAlive: false } : one) : standing;
  const said = crit && played && Boolean(caster) && wordHeld(stage, settled);
  const frame = { round: benchRound(round), stage, actor, target: contact[0] ?? null, targets: [], creatures, crit: said ? { id: actor, key: 'crit:bench' } : null };
  if (stage !== 'windup' && stage !== 'impact') return frame;
  if (!played) {
    return { ...frame, cue: { kind: 'fizzle', visual: spellVisual({ status: 'Fizzled' }), recipients: [], contact: [], struck: [], effects: [], changes: [], roll: null } };
  }
  return { ...frame, cue: playedCue({ entry, actor, paid: Boolean(wound && caster), known, contact, struck, changes: benchChanges(struck, damage, fallen), crit }) };
}

// Phaser's particles and its camera shake draw from `Math.random`: the bench hands them this instead, seeded
// anew at each play, so two films of one effect agree (mulberry32).
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// A film's clock moves in ticks of this length, whatever the interval between two frames: a tween that starts
// when another ends starts one tick later, as on a screen, and not one frame of the sheet later.
export const FILM_TICK_MS = 20;
export const FILM_FRAMES = 12;

// The interval between two frames that spreads a sheet over one whole play, as a whole number of ticks.
export function filmInterval(speed = 1, frames = FILM_FRAMES) {
  return Math.ceil(benchDuration(speed) / (frames - 1) / FILM_TICK_MS) * FILM_TICK_MS;
}
