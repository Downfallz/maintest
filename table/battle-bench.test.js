import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { benchCreatures, benchDefaultTargets, benchDuration, benchEntries, benchFrame, benchStage, benchTitle, benchWordEnds, filmInterval,
  filmTitle, seededRandom, benchRound, FILM_FRAMES, FILM_TICK_MS } from './battle-bench.js';
import { IMPACT_MS, REDUCED_MS, SETTLE_MS, WINDUP_MS } from './battle-timing.js';
import { CRIT_FILM_MS, fileName, filmTimes, motionLines, parseArguments } from '../scripts/battle/filmstrip.mjs';
import { laboratoryOnly } from '../battle/live-guard.mjs';
import { benchSpells } from '../battle/bench-spells.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const art = JSON.parse(read('../data/presentation/spell-art.json'));
const entries = benchEntries(art);
const entry = id => entries.find(one => one.id === id);

test('the bench lists every entry of the spell art, each with its look and a name to read', () => {
  assert.equal(entries.length, Object.keys(art).length);
  assert.equal(entries.length, 44);
  assert.deepEqual(entries.map(one => one.id).sort(), Object.keys(art).sort());
  for (const one of entries) {
    assert.deepEqual([one.family, one.motif, one.delivery], [art[one.id].family, art[one.id].motif, art[one.id].delivery]);
    assert.match(one.name, /^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
  }
  assert.deepEqual(entries.map(one => one.name), entries.map(one => one.name).sort((a, b) => a.localeCompare(b, 'en')));
});

// #867: the bench lists a spell by the name its file gives it, and says which mutation casts it, at which Stage.
test('the bench names each spell and the mutation that casts it from the content, at build time', async () => {
  const spells = await benchSpells(fileURLToPath(new URL('../data', import.meta.url)));
  const named = benchEntries(art, spells);
  const find = id => named.find(one => one.id === id);
  assert.deepEqual([find('spell:pummel:v1').name, find('spell:pummel:v1').castBy], ['Pummel', 'Brute, Stage I']);
  assert.deepEqual([find('spell:ice_spear:v1').name, find('spell:ice_spear:v1').castBy], ['Deep Freeze', 'Cataclysm, Stage III']);
  assert.deepEqual([find('spell:heavy_strike:v1').name, find('spell:heavy_strike:v1').castBy], ['Strike', 'starting spell']);
  assert.equal(find('spell:wait:v1').castBy, 'starting spell');
  // Every spell the art draws is cast by a mutation or known from the start: none is left unnamed.
  assert.ok(named.every(one => one.castBy !== ''), named.filter(one => !one.castBy).map(one => one.id).join());
  assert.equal(benchTitle(find('spell:pummel:v1')), 'Pummel · Brute, Stage I · physical · impact · melee');
  // A sample of the kit is cast by nothing.
  assert.equal(benchTitle({ name: 'Kit: burst', castBy: '', family: 'physical', motif: 'impact', delivery: 'melee' }), 'Kit: burst · physical · impact · melee');
});

test('a film\'s title names the spell, its mutation, the outcome filmed and the speed', () => {
  const pummel = { name: 'Pummel', castBy: 'Brute, Stage I', family: 'physical', motif: 'impact', delivery: 'melee' };
  assert.equal(filmTitle(pummel), 'Pummel · Brute, Stage I · physical · impact · melee · 1×');
  assert.equal(filmTitle(pummel, { speed: 2, outcome: 'fizzled' }), 'Pummel · Brute, Stage I · physical · impact · melee · fizzled · 2×');
  assert.equal(filmTitle(pummel, { wound: true }), 'Pummel · Brute, Stage I · physical · impact · melee · the caster pays in blood · 1×');
  assert.equal(filmTitle(pummel, { damage: 6, defeat: true }), 'Pummel · Brute, Stage I · physical · impact · melee · 6 health lost · the blow defeats · 1×');
  assert.equal(filmTitle(pummel, { damage: 6, defeat: true, outcome: 'fizzled' }), 'Pummel · Brute, Stage I · physical · impact · melee · fizzled · 1×');
  assert.equal(filmTitle(pummel, { crit: true, damage: 7 }), 'Pummel · Brute, Stage I · physical · impact · melee · a critical · 7 health lost · 1×');
  assert.equal(filmTitle(pummel, { crit: true, outcome: 'fizzled' }), 'Pummel · Brute, Stage I · physical · impact · melee · fizzled · 1×');
  // BC9: the round the ground stands in is said when it is not the first, and a film of the field at rest names no spell.
  assert.equal(filmTitle(pummel, { round: 12 }), 'Pummel · Brute, Stage I · physical · impact · melee · round 12 · 1×');
  assert.equal(filmTitle(pummel, { round: 12, still: true }), 'The field at rest · round 12 · 1×');
});

test('the bench stands in the round it is told, inside the rounds the ground knows', () => {
  const pummel = { name: 'Pummel', family: 'physical', motif: 'impact', delivery: 'melee' };
  const frame = round => benchFrame({ entry: pummel, actor: 'a1', targets: ['b1'], stage: 'decision', round });
  assert.equal(frame(undefined).round, 1);
  assert.equal(frame(12).round, 12);
  assert.deepEqual(['x', 0, -3, 99, 4.4].map(benchRound), [1, 1, 1, 30, 4]);
});

// #843: a fizzle and a blood cost are what the scene already draws; the bench asks for them as a fixture's choice.
test('a fizzle is played as the live page plays one: the caster\'s fizzle mark, no recipient and no effect', () => {
  const pummel = entry('spell:pummel:v1');
  for (const stage of ['windup', 'impact']) {
    const { cue } = benchFrame({ entry: pummel, actor: 'a1', targets: ['b1', 'b2'], stage, outcome: 'fizzled', wound: true });
    assert.equal(cue.kind, 'fizzle');
    assert.deepEqual(cue.visual, { family: 'neutral', motif: 'fizzle', delivery: 'cast' });
    assert.deepEqual([cue.recipients, cue.contact, cue.struck, cue.effects], [[], [], [], []]);
  }
  assert.equal(benchFrame({ entry: pummel, actor: 'a1', targets: ['b1'], stage: 'resolved', outcome: 'fizzled' }).cue, undefined);
});

test('a caster who pays in blood receives a wound beside the spell\'s own recipients', () => {
  const pummel = entry('spell:pummel:v1');
  const { cue } = benchFrame({ entry: pummel, actor: 'a1', targets: ['b1'], stage: 'impact', wound: true });
  assert.equal(cue.kind, 'strike');
  assert.deepEqual(cue.recipients, ['b1', 'a1']);
  assert.deepEqual(cue.contact, ['b1']);
  assert.deepEqual(cue.effects.map(one => [one.creature, one.wound]), [['a1', true]]);
  // A caster who is also among its targets is listed once.
  assert.deepEqual(benchFrame({ entry: pummel, actor: 'a1', targets: ['a1', 'b1'], stage: 'impact', wound: true }).cue.recipients, ['a1', 'b1']);
  // A caster among its own recipients receives the spell too, as the host says of a ward cast on oneself: the
  // scene draws the wound alone when the wound is all its caster received.
  const own = benchFrame({ entry: pummel, actor: 'a1', targets: ['a1', 'a2'], stage: 'impact', wound: true }).cue.effects;
  assert.deepEqual(own.map(one => [one.creature, one.wound]), [['a1', true], ['a1', false]]);
  // A spell that strikes is all harm to its caster, as on the live page: the wound alone.
  const harmed = benchFrame({ entry: pummel, actor: 'a1', targets: ['a1', 'b1'], stage: 'impact', wound: true }).cue.effects;
  assert.deepEqual(harmed.map(one => [one.creature, one.wound]), [['a1', true]]);
  assert.deepEqual(benchFrame({ entry: pummel, actor: 'a1', targets: ['b1'], stage: 'impact' }).cue.effects, []);
});

// BC5: the weight of a blow and a death are what the scene reads from a cue's changes; the bench says them.
test('a blow takes the health it was told from each creature it strikes, and none it was not told', () => {
  const pummel = entry('spell:pummel:v1');
  const frame = options => benchFrame({ entry: pummel, actor: 'a1', targets: ['b1', 'b2', 'a2'], stage: 'impact', ...options });
  assert.deepEqual(frame({}).cue.changes, []);
  assert.deepEqual(frame({ damage: 6 }).cue.changes, [{ creature: 'b1', health: -6 }, { creature: 'b2', health: -6 }]);
  assert.deepEqual(frame({ damage: 0 }).cue.changes, []);
  // A fizzle harms nobody, whatever was asked.
  assert.deepEqual(frame({ damage: 6, defeat: true, outcome: 'fizzled' }).cue.changes, []);
});

test('a blow that defeats fells the first creature it strikes, from the impact on', () => {
  const pummel = entry('spell:pummel:v1');
  const frame = (stage, options = { defeat: true }) => benchFrame({ entry: pummel, actor: 'a1', targets: ['a2', 'b2', 'b1'], stage, ...options });
  const fallen = stage => frame(stage).creatures.filter(one => !one.isAlive).map(one => one.id);
  assert.deepEqual([fallen('decision'), fallen('windup'), fallen('impact'), fallen('resolved')], [[], [], ['b2'], ['b2']]);
  assert.deepEqual(frame('impact').cue.changes, [{ creature: 'b2', defeated: true }]);
  assert.deepEqual(frame('impact', { defeat: true, damage: 9 }).cue.changes, [{ creature: 'b2', health: -9, defeated: true }, { creature: 'b1', health: -9 }]);
  // Nobody across the field is struck: nobody falls. A fizzle fells nobody.
  assert.deepEqual(benchFrame({ entry: pummel, actor: 'a1', targets: ['a2'], stage: 'impact', defeat: true }).creatures.every(one => one.isAlive), true);
  assert.deepEqual(frame('impact', { defeat: true, outcome: 'fizzled' }).creatures.every(one => one.isAlive), true);
});

// #1309: the bench plays a critical, so the caster's `Crit!` is filmed like every other beat.
test('a critical names its caster from the impact until the result leaves, and tells the cue it crit', () => {
  const pummel = entry('spell:pummel:v1');
  const frame = (stage, options = {}) => benchFrame({ entry: pummel, actor: 'a1', targets: ['b1'], stage, crit: true, ...options });
  // The word is the frame's, as on the live page (`live.ts`): none before the blow lands.
  assert.deepEqual([frame('decision').crit, frame('windup').crit], [null, null]);
  assert.deepEqual(frame('impact').crit, { id: 'a1', key: 'crit:bench' });
  // The live page holds the result for the settle, the word with it; then both leave.
  assert.deepEqual(frame('resolved').crit, { id: 'a1', key: 'crit:bench' });
  assert.equal(frame('resolved', { settled: true }).crit, null);
  // The cue says it crit, which is what punches the zoom on a blow that took health (`punches`).
  assert.deepEqual([frame('windup').cue.roll, frame('impact').cue.roll], [{ critical: true }, { critical: true }]);
  // A cast that did not crit, and a fizzle, say nothing.
  assert.deepEqual([frame('impact', { crit: false }).crit, frame('impact', { crit: false }).cue.roll], [null, null]);
  assert.deepEqual([frame('impact', { outcome: 'fizzled' }).crit, frame('impact', { outcome: 'fizzled' }).cue.roll], [null, null]);
  assert.equal(benchFrame({ entry: pummel, actor: 'a1', targets: ['b1'], stage: 'impact' }).crit, null);
});

test('a critical\'s word stands on the bench as long as the live page says it', () => {
  // From the impact to the end of the settle; with less motion, the frame after the action and its settle.
  assert.equal(benchWordEnds(), WINDUP_MS + IMPACT_MS + SETTLE_MS);
  assert.equal(benchWordEnds(2), (WINDUP_MS + IMPACT_MS + SETTLE_MS) / 2);
  assert.equal(benchWordEnds(1, true), REDUCED_MS + SETTLE_MS);
  // The reduced frame is reading time and keeps its length at any speed; the settle follows the speed.
  assert.equal(benchWordEnds(2, true), REDUCED_MS + SETTLE_MS / 2);
});

test('the bench plays on the six creatures of the fixture, three a side', () => {
  const creatures = benchCreatures();
  assert.equal(creatures.length, 6);
  assert.equal(creatures.filter(one => one.enemy).length, 3);
  assert.ok(creatures.every(one => one.isAlive && one.form && one.name));
  assert.deepEqual(benchDefaultTargets('a1'), ['b1']);
  assert.deepEqual(benchDefaultTargets('b2'), ['a1']);
  assert.deepEqual(benchDefaultTargets('nobody'), []);
});

test('a play is the windup then the impact, shortened by the speed', () => {
  assert.equal(benchDuration(), WINDUP_MS + IMPACT_MS);
  assert.equal(benchDuration(2), (WINDUP_MS + IMPACT_MS) / 2);
  assert.equal(benchStage(0), 'windup');
  assert.equal(benchStage(WINDUP_MS - 1), 'windup');
  assert.equal(benchStage(WINDUP_MS), 'impact');
  assert.equal(benchStage(WINDUP_MS + IMPACT_MS - 1), 'impact');
  assert.equal(benchStage(WINDUP_MS + IMPACT_MS), 'resolved');
  assert.equal(benchStage(WINDUP_MS / 2, 2), 'impact');
  // A speed the playback does not know plays at 1×, as everywhere else.
  assert.equal(benchStage(WINDUP_MS - 1, 7), 'windup');
});

test('a frame carries the chosen look to the chosen creatures while it plays, and nothing at rest', () => {
  const pummel = entry('spell:pummel:v1');
  const rest = benchFrame({ entry: pummel, actor: 'a1', targets: ['b2'], stage: 'decision' });
  assert.equal(rest.cue, undefined);
  assert.equal(rest.actor, 'a1');
  assert.equal(rest.target, 'b2');
  assert.equal(benchFrame({ entry: pummel, actor: 'a1', targets: ['b2'], stage: 'resolved' }).cue, undefined);
  for (const stage of ['windup', 'impact']) {
    const { cue } = benchFrame({ entry: pummel, actor: 'a1', targets: ['b2', 'b3'], stage });
    const { family, motif, delivery, staging } = art['spell:pummel:v1'];
    assert.deepEqual(cue.visual, { family, motif, delivery, staging });
    assert.deepEqual(cue.recipients, ['b2', 'b3']);
    assert.deepEqual(cue.contact, ['b2', 'b3']);
    assert.deepEqual(cue.struck, ['b2', 'b3']);
    assert.equal(cue.kind, 'strike');
  }
});

test('where a creature stands decides whether it is struck: the bench holds no rule', () => {
  const ward = entry('spell:bone_ward:v1');
  const { cue, target } = benchFrame({ entry: ward, actor: 'a1', targets: ['a1', 'a2', 'ghost'], stage: 'impact' });
  assert.deepEqual(cue.recipients, ['a1', 'a2']);
  assert.deepEqual(cue.contact, ['a2']);
  assert.deepEqual(cue.struck, []);
  assert.equal(cue.kind, 'pulse');
  assert.equal(target, 'a2');
  // An opposing caster strikes your side.
  assert.deepEqual(benchFrame({ entry: ward, actor: 'b1', targets: ['a2', 'b3'], stage: 'impact' }).cue.struck, ['a2']);
});

test('the pinned randomness repeats for one seed and stays in [0, 1)', () => {
  const one = seededRandom(7), same = seededRandom(7), other = seededRandom(8);
  const drawn = Array.from({ length: 50 }, one);
  assert.deepEqual(drawn, Array.from({ length: 50 }, same));
  assert.notDeepEqual(drawn, Array.from({ length: 50 }, other));
  assert.ok(drawn.every(value => value >= 0 && value < 1));
  assert.ok(new Set(drawn).size > 45);
});

test('twelve frames spread over one whole play, on whole ticks', () => {
  for (const speed of [0.5, 1, 2]) {
    const interval = filmInterval(speed);
    assert.equal(interval % FILM_TICK_MS, 0);
    assert.ok(interval * (FILM_FRAMES - 1) >= benchDuration(speed));
    assert.ok((interval - FILM_TICK_MS) * (FILM_FRAMES - 1) < benchDuration(speed));
  }
});

// The bundle is built by `npm --prefix battle run build`, which CI runs before these tests; a checkout without
// it says so rather than passing.
test('the live bundle holds no bench code, and the laboratory bundle holds it', { skip: !existsSync(new URL('battle-build/live.js', import.meta.url)) && 'the battle bundle is not built' }, () => {
  assert.ok(read('battle-build/game.js').includes('battleBench'));
  const live = read('battle-build/live.js');
  assert.ok(!live.includes('battleBench'));
  assert.ok(!live.includes('spell:adrenaline_tonic:v1'));
});

test('the build refuses the laboratory and the bench in the live bundle, and nothing the live view imports', () => {
  for (const path of ['../table/battle-bench.js', 'src/bench.ts', '../data/presentation/spell-art.json',
    '../table/battle-lab-state.js', '../table/battle-lab-fixture.js']) assert.equal(laboratoryOnly(path), true, path);
  for (const path of ['src/live.ts', 'src/scene.ts', 'src/spell-effects.ts', '../table/battle-timing.js',
    'src/workbench.ts', '../table/battle-art.js']) assert.equal(laboratoryOnly(path), false, path);
  assert.match(read('../battle/build.mjs'), /live\.some\(laboratoryOnly\)/);
});

test('the film strip script reads its options, and refuses what it cannot film', () => {
  const read = parseArguments(['spell:pummel:v1', '--actor', 'a2', '--targets', 'b1,b3', '--speed', '2', '--out', 'sheet.png']);
  assert.deepEqual(read.spells, ['spell:pummel:v1']);
  assert.deepEqual(read.film, { actor: 'a2', targets: ['b1', 'b3'], speed: 2 });
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--fizzle']).film, { outcome: 'fizzled' });
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--wound']).film, { wound: true });
  // The live page draws no outcome with a fizzle (`actionCue`), so a wound with one would film what never plays.
  assert.throws(() => parseArguments(['spell:pummel:v1', '--fizzle', '--wound']), /fizzle/);
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--damage', '6', '--defeat']).film, { damage: 6, defeat: true });
  assert.throws(() => parseArguments(['spell:pummel:v1', '--damage', '2.5']), /whole number/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--fizzle', '--defeat']), /fizzle/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--fizzle', '--damage', '3']), /fizzle/);
  assert.equal(fileName('spell:pummel:v1', { damage: 6, defeat: true }), 'pummel-6-defeat.png');
  assert.equal(parseArguments(['spell:pummel:v1', '--motion']).motion, true);
  // The motion beside a sheet is JSON Lines: the title, then a frame a line, each read by itself.
  const lines = motionLines({ title: 'Pummel · 1×', frames: [{ ms: 0, stage: 'windup', view: { trauma: 0 }, figures: [] }, { ms: 240, stage: 'windup', view: { trauma: 0 }, figures: [] }] }).trimEnd().split('\n');
  assert.deepEqual(lines.map(line => JSON.parse(line)).map(one => one.title ?? one.ms), ['Pummel · 1×', 0, 240]);
  // Their sheets lie beside the spell's own.
  assert.deepEqual([fileName('spell:pummel:v1'), fileName('spell:pummel:v1', { outcome: 'fizzled' }), fileName('spell:pummel:v1', { wound: true })],
    ['pummel.png', 'pummel-fizzled.png', 'pummel-wound.png']);
  assert.equal(read.out, 'sheet.png');
  // #1362: the field as short as the live page's on a 568 px phone, so a sheet shows the word beside the head.
  assert.equal(parseArguments(['spell:pummel:v1', '--viewport', '390x568', '--field', '336']).field, 336);
  assert.equal(read.field, undefined, 'the bench lays out its own field unless asked');
  assert.throws(() => parseArguments(['spell:pummel:v1', '--field', '80']), /from 120/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--viewport', '390x300', '--field', '336']), /no taller/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--viewport', '390x380', '--field', '336']), /56 px header/, 'the header takes 56 px above the field');
  assert.equal(parseArguments(['spell:pummel:v1', '--viewport', '390x392', '--field', '336']).field, 336);
  // BC9: a round, and the field at rest, which names no effect and plays nothing.
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--round', '12']).film, { round: 12 });
  assert.throws(() => parseArguments(['spell:pummel:v1', '--round', '31']), /whole round/);
  assert.deepEqual(parseArguments(['--still', '--interval', '1000']).film, { still: true, interval: 1000 });
  assert.throws(() => parseArguments(['spell:pummel:v1', '--still']), /names no effect/);
  assert.throws(() => parseArguments(['--still', '--defeat']), /plays nothing/);
  assert.deepEqual([fileName('', { still: true }), fileName('', { still: true, round: 12 }), fileName('spell:pummel:v1', { round: 12 })],
    ['ground.png', 'ground-round12.png', 'pummel-round12.png']);
  assert.equal(parseArguments(['--all']).all, true);
  assert.throws(() => parseArguments([]), /Name one or more effects/);
  assert.throws(() => parseArguments(['--all', 'spell:pummel:v1']), /Name one or more effects/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--speed', 'fast']), /positive number/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--out']), /needs a value/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--loud']), /Unknown option/);
  // A speed the page does not offer would film at 1× under another speed's title.
  assert.throws(() => parseArguments(['spell:pummel:v1', '--speed', '1.5']), /0\.5, 1 or 2/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--interval', '250']), /multiple of 20/);
  assert.throws(() => parseArguments(['--all', '--out', 'sheet.png']), /folder/);
  assert.throws(() => parseArguments(['spell:pummel:v1', 'spell:frostbite:v1', '--out', 'sheet.png']), /folder/);
});

// #1309: `--crit` films the caster's `Crit!`, on the frames its storyboard reads.
test('the film strip script films a critical on the frames its storyboard names', () => {
  const crit = parseArguments(['spell:pummel:v1', '--crit', '--damage', '7']);
  assert.deepEqual(crit.film, { crit: true, damage: 7, at: [...CRIT_FILM_MS] });
  // Every time the storyboard reads on the strip is one of the sheet's frames.
  const storyboard = read('../docs/art/storyboards/movement.md');
  const strip = storyboard.slice(storyboard.indexOf('## A critical\'s word')).split('### On the film strip')[1].split('### Left')[0];
  const named = [...strip.matchAll(/^- (\d+) ms(?: and (\d+) ms)?/gm)].flatMap(found => found.slice(1).filter(Boolean).map(Number));
  assert.ok(named.length >= 8, 'the storyboard names its frames as "- 860 ms"');
  for (const ms of named) assert.ok(CRIT_FILM_MS.includes(ms), `${ms} ms`);
  // One sheet of twelve, on whole ticks, from the play's first frame to after the word left.
  assert.equal(CRIT_FILM_MS.length, FILM_FRAMES);
  assert.ok(CRIT_FILM_MS.every(ms => ms % FILM_TICK_MS === 0));
  assert.equal(CRIT_FILM_MS[0], 0);
  assert.ok(CRIT_FILM_MS.at(-1) > WINDUP_MS + IMPACT_MS + SETTLE_MS);
  // At another speed the same moments, on whole ticks.
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--crit', '--speed', '2']).film.at, [0, 300, 420, 440, 460, 520, 580, 900, 1300, 1500, 1520, 1560]);
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--speed', '0.5', '--crit']).film.at, CRIT_FILM_MS.map(ms => ms * 2));
  // A sheet's own interval or count is the caller's choice: the frames are spread evenly, as for any effect.
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--crit', '--interval', '280']).film, { crit: true, interval: 280 });
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--crit', '--frames', '14']).film, { crit: true, frames: 14 });
  // A fizzle has no critical, and the field at rest plays nothing.
  assert.throws(() => parseArguments(['spell:pummel:v1', '--crit', '--fizzle']), /fizzle/);
  assert.throws(() => parseArguments(['--still', '--crit']), /plays nothing/);
  assert.deepEqual([fileName('spell:pummel:v1', { crit: true }), fileName('spell:pummel:v1', { crit: true, damage: 7 })], ['pummel-crit.png', 'pummel-crit-7.png']);
});

test('the film strip script takes the frames\' times, and the size of the screen it films on', () => {
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--at', '860,900,1040']).film, { at: [860, 900, 1040] });
  assert.throws(() => parseArguments(['spell:pummel:v1', '--at', '900,860']), /rising/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--at', '850']), /multiples of 20/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--at', 'soon']), /multiples of 20/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--at', '860', '--interval', '200']), /--at/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--at', '860', '--frames', '4']), /--at/);
  // The first frame is the play's first, whatever the times named; then one frame a time.
  assert.deepEqual(filmTimes({ at: [0, 860, 900] }, 240), [860, 900]);
  assert.deepEqual(filmTimes({ at: [860, 900] }, 240), [860, 900]);
  assert.deepEqual(filmTimes({ frames: 4 }, 240), [240, 480, 720]);
  assert.deepEqual(filmTimes({ frames: 3, interval: 100 }, 240), [100, 200]);
  assert.throws(() => filmTimes({ at: [850] }, 240), /multiples of 20/);
  // The phone of the browser suite unless told: 320 by 740 is its small phone, 1440 by 1000 its desktop.
  assert.deepEqual(parseArguments(['spell:pummel:v1']).viewport, { width: 390, height: 844 });
  assert.deepEqual(parseArguments(['spell:pummel:v1', '--viewport', '320x740']).viewport, { width: 320, height: 740 });
  assert.throws(() => parseArguments(['spell:pummel:v1', '--viewport', '320']), /--viewport/);
  assert.throws(() => parseArguments(['spell:pummel:v1', '--viewport', '0x740']), /--viewport/);
});

test('the film strip script run with nothing to film says so and exits 1', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/battle/filmstrip.mjs', import.meta.url))], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Name one or more effects/);
  assert.equal(run.stdout, '');
});

// With or without the browser suite installed, a film that cannot start ends: it does not leave its server
// listening and the caller waiting.
test('the film strip script exits 1 when its browser does not start', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/battle/filmstrip.mjs', import.meta.url)), 'spell:pummel:v1'],
    { encoding: 'utf8', timeout: 20000, env: { ...process.env, STUDIO_CHROMIUM: '/definitely-not-a-browser' } });
  assert.equal(run.signal, null);
  assert.equal(run.status, 1);
  assert.notEqual(run.stderr, '');
});
