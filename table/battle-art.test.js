import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CREATURE_ART, creatureAppearance, creatureForm, figureArt, figureGeometry, figureHead } from './battle-art.js';
import { placements } from './battle-layout.js';
import { livePresentation } from './battle-live.js';
import { presentedView } from './presentation.js';

const brute = 'tier:brute:v1', predator = 'tier:prowler:v1', warped = 'tier:occultist:v1';

// The packages as the host serves them: the authored level and the art the builder publishes beside the content.
const art = JSON.parse(readFileSync(new URL('../data/presentation/mutation-art.json', import.meta.url), 'utf8'));
const tiersRoot = new URL('../data/Tiers/', import.meta.url);
const tiers = readdirSync(tiersRoot).filter(path => path.endsWith('.json')).map(path => JSON.parse(readFileSync(new URL(path, tiersRoot), 'utf8')));
const packages = new Map(tiers.map(tier => [tier.id, { id: tier.id, name: tier.name, level: tier.level, visual: art[tier.id] ?? null }]));

test('the acquired root, not name, seat or roster order, determines a single-family form', () => {
  for (const [root, form] of [[brute, 'brute'], [predator, 'predator'], [warped, 'warped']]) {
    const one = { id: 8, name: 'Misleading name', acquiredTiers: [root, 'tier:later:v1', root] };
    assert.equal(creatureForm(one, packages), form);
    assert.equal(livePresentation({ board: { allies: [one] } }, packages).creatures[0].form, form);
    assert.equal(livePresentation({ board: { enemies: [one] } }, packages).creatures[0].form, form);
  }
});

test('unmutated, legacy, malformed and orphaned mutations use the neutral ancestor', () => {
  for (const acquiredTiers of [undefined, [], ['future'], ['tier:ravager:v1'], ['__proto__', 'toString']]) {
    assert.equal(creatureForm({ acquiredTiers }, packages), 'base-creature');
    if (acquiredTiers) assert.equal(creatureForm({ acquiredTiers: [...acquiredTiers].reverse() }, packages), 'base-creature');
  }
});

test('historical forms come from the displayed frame, never the latest mutations', () => {
  const one = { id: 1, acquiredTiers: [warped] };
  const view = { board: { allies: [one], enemies: [] } };
  const action = { actor: { id: 1 }, round: 1, frame: { before: [{ ...one, acquiredTiers: [] }], after: [{ ...one, acquiredTiers: [brute] }] } };
  for (const [stage, form] of [['before', 'base-creature'], ['after', 'brute']]) {
    assert.equal(livePresentation(presentedView(view, { actions: [action], index: 0, stage }), packages).creatures[0].form, form);
  }
  assert.equal(livePresentation(view, packages).creatures[0].form, 'warped');
});

test('a missing family image falls back to the ancestor, then the selectable vector', () => {
  assert.equal(figureArt('brute', () => true).form, 'brute');
  assert.equal(figureArt('unknown', () => true).form, 'base-creature');
  assert.equal(figureArt('brute', key => key === 'creature-base-creature').form, 'base-creature');
  assert.equal(figureArt('brute', () => false).key, 'missing-figure');
});

test('runtime WebPs preserve the audited ART-2 bytes, dimensions and bounds', () => {
  const inventory = JSON.parse(readFileSync(new URL('../docs/art/source-intake.json', import.meta.url)));
  for (const art of CREATURE_ART) {
    const source = inventory.assets.find(one => one.form === art.form);
    const bytes = readFileSync(new URL(`battle-art/${art.file}`, import.meta.url));
    assert.equal(bytes.length, source.referenceWebp.sizeBytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), source.referenceWebp.sha256);
    assert.deepEqual(art.bounds, source.alpha.boundsAtLeast['128']);
    assert.deepEqual([art.width, art.height], [source.width, source.height]);
  }
});

test('both facing directions keep silhouette and contact point inside shared hit targets', () => {
  for (const [width, height] of [[1440, 700], [844, 206], [390, 550], [320, 280]]) {
    for (const home of placements(width, height)) for (const art of CREATURE_ART) for (const enemy of [true, false]) {
      const g = figureGeometry(art, home, enemy);
      const [left, top, right, bottom] = art.bounds;
      const anchorX = g.originX * art.width, anchorY = g.originY * art.height;
      const x1 = enemy ? art.width - right : left, x2 = enemy ? art.width - left : right;
      assert.ok((x1 - anchorX) * g.scale >= -home.hitWidth / 2 - 1e-8);
      assert.ok((x2 - anchorX) * g.scale <= home.hitWidth / 2 + 1e-8);
      assert.ok((top - anchorY) * g.scale >= -home.size - 1e-8);
      assert.equal((bottom - anchorY) * g.scale, 0);
      assert.ok(Number.isFinite(g.scale) && g.scale > 0);
    }
  }
});

test('a figure\'s head is its picture\'s opaque top, drawn from its feet at its scale (#1323)', () => {
  for (const [width, height] of [[1280, 600], [390, 550], [320, 280]]) {
    for (const home of placements(width, height)) for (const art of CREATURE_ART) {
      const { scale, originY } = figureGeometry(art, home, false);
      // The texture's top row sits at the feet less the anchor's height; the opaque top lies its bounds' top below.
      assert.ok(Math.abs(figureHead(art, home, scale) - (home.y - originY * art.height * scale + art.bounds[1] * scale)) < 1e-9);
      assert.ok(figureHead(art, home, scale) >= home.y - home.size - 1e-9);
    }
  }
  // On the wide field the slot stands well over a figure scaled to its width: that gap is what the labels left (#1323).
  const front = placements(1280, 600)[0], art = CREATURE_ART[0];
  assert.ok(figureHead(art, front, figureGeometry(art, front, false).scale) - (front.y - front.size) > 40);
});

const id = name => `tier:${name}:v1`;
const appearance = names => creatureAppearance({ acquiredTiers: names.map(id) }, packages);

test('every authored package is drawn by the mutation art the builder publishes', () => {
  assert.deepEqual(Object.keys(art).sort(), tiers.map(tier => tier.id).sort());
});

test('without the catalogue, or with packages nobody drew, every creature is its base', () => {
  const undrawn = new Map(tiers.map(tier => [tier.id, { id: tier.id, level: tier.level, visual: null }]));
  for (const bought of [undefined, new Map(), undrawn]) {
    const one = creatureAppearance({ acquiredTiers: [brute, 'tier:ironbound:v1'] }, bought);
    assert.equal(one.form, 'base-creature'); assert.deepEqual(one.layers, []);
  }
});

test('multiclass body precedence uses stage, unique investment and a fixed tie order', () => {
  for (const [names, form] of [
    [['prowler', 'brute'], 'brute'], [['occultist', 'prowler'], 'predator'],
    [['brute', 'ironbound', 'prowler', 'assassin', 'deathstalker'], 'predator'],
    [['brute', 'ironbound', 'berserker', 'occultist', 'necromancer'], 'brute'],
    [['brute', 'ironbound', 'dreadnought', 'occultist', 'necromancer', 'lich', 'archmage'], 'warped'],
  ]) {
    const expected = appearance(names);
    assert.equal(expected.form, form);
    assert.deepEqual(appearance([...names].reverse()), expected);
    assert.deepEqual(appearance([...names, ...names]), expected);
  }
});

test('layers have a fixed budget and stage three replaces its stage two motif', () => {
  const result = appearance(['brute', 'berserker', 'ravager', 'ironbound', 'dreadnought',
    'prowler', 'plague_doctor', 'blightweaver', 'occultist', 'necromancer', 'lich', 'titan', 'apex', 'archmage']);
  assert.equal(result.form, 'brute');
  assert.deepEqual(result.layers.map(cue => cue.slot), ['body', 'accent', 'capstone']);
  assert.deepEqual(result.layers.map(cue => cue.motif), ['plates', 'glands', 'reinforcement']);
  assert.deepEqual(result.layers.map(cue => cue.stage), [3, 3, 4]);
  const two = appearance(['brute', 'ironbound']);
  const three = appearance(['brute', 'ironbound', 'dreadnought']);
  assert.equal(two.layers.length, 1); assert.equal(three.layers.length, 1);
  assert.equal(two.layers[0].stage, 2); assert.equal(three.layers[0].stage, 3);
});

test('same-family branches share the bounded accent slot and root-only mixes add no anatomy', () => {
  assert.deepEqual(appearance(['brute', 'berserker', 'ironbound']).layers.map(cue => cue.motif), ['fissures', 'plates']);
  assert.deepEqual(appearance(['brute', 'prowler', 'occultist']).layers, []);
});

test('a capstone is drawn on its owner only, in the capstone slot', () => {
  const owner = appearance(['occultist', 'necromancer', 'lich', 'archmage']);
  assert.deepEqual(owner.layers.map(cue => [cue.slot, cue.motif]), [['body', 'souls'], ['capstone', 'circuit']]);
  assert.deepEqual(appearance(['brute']).layers, []);
});

test('the appearance is said in the catalogue\'s package names, never the motif names', () => {
  assert.equal(appearance(['occultist', 'necromancer', 'lich', 'archmage']).description, 'Warped body · Revenant (Stage III) · Archmage (Stage IV)');
  assert.equal(appearance([]).description, 'Unmutated');
});

test('malformed acquired tiers draw nothing', () => {
  assert.deepEqual(creatureAppearance({ acquiredTiers: 'invalid' }, packages).layers, []);
  assert.deepEqual(creatureAppearance({ acquiredTiers: [null, 7, {}] }, packages).layers, []);
});

test('historical layers use only the displayed snapshot without sorting or changing host data', () => {
  const old = { id: 1, acquiredTiers: ['brute', 'ironbound'].map(id) };
  const latest = { ...old, acquiredTiers: ['brute', 'ironbound', 'dreadnought', 'titan'].map(id) };
  const view = { board: { allies: [latest], enemies: [] } };
  const original = structuredClone(view);
  const action = { actor: { id: 1 }, round: 1, frame: { before: [old], after: [latest] } };
  assert.equal(livePresentation(presentedView(view, { actions: [action], index: 0, stage: 'before' }), packages).creatures[0].layers[0].stage, 2);
  assert.deepEqual(livePresentation(presentedView(view, { actions: [action], index: 0, stage: 'after' }), packages).creatures[0].layers.map(cue => cue.stage), [3, 4]);
  assert.deepEqual(view, original);
});
