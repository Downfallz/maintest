import { test, expect } from '@playwright/test';
import { openSpells } from './battle-spells-fixture.js';
import { audioModule, probeAudio } from './battle-audio-probe.js';
import { readFileSync } from 'node:fs';
import { actionCue } from '../../table/battle-playback.js';
import { WINDUP_MS, IMPACT_MS, SETTLE_MS, REDUCED_MS } from '../../table/battle-timing.js';
import { mountSpellScene, spellFrame, presentSpell, renderedEffects, actorPosition, critWord } from './battle-spell-scene.js';
import { placements, rimColumn } from '../../table/battle-layout.js';
import { CREATURE_ART, figureGeometry, figureHead } from '../../table/battle-art.js';
import { returningBattlePlayer } from './battle-help-fixture.js';
import { fitsViewport } from './fit.js';
test.beforeEach(returningBattlePlayer);
import { mount, entry, before, creature } from './battle-playback-fixture.js';
// From one of the playback's timers to the next, from the start of a cast: each jump fires the timer due and draws one
// frame, where runFor would draw every software frame of the 1440 × 1000 scene between them (#749, #784).
async function stages(page, steps = [WINDUP_MS, IMPACT_MS, SETTLE_MS]) { for (const step of steps) await page.clock.fastForward(step); }
const fits = page => fitsViewport(page, '.creature, #playback-skip, #playback-result, #combat-open, #settings');
test('a cast that crit says Crit! beside the caster as it lands, with no die, and the word leaves with the result', async ({ page }, info) => {
  test.setTimeout(60000);
  // Cast by the creature at the field's right edge: the word stays on screen there (calloutSpot).
  const h = await mount(page);
  await h.publish([entry(12), entry(10, { actor: 3, criticalRoll: 19 })]);
  // The feed is fetched on the real clock: the lunge begins only once it has arrived, so the test clock waits for it.
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await page.clock.runFor(860);
  // The field names the caster whose critical landed and nothing of the roll (ADR 0208): no face, no threshold.
  await expect(page.locator('#battle')).toHaveAttribute('data-crit', '3');
  // The word says the critical on the field, so the chip over the target says the number alone (#1309); the dock's
  // card keeps its mark beside the number, and the live region says "critical" once.
  const chip = page.locator('[data-creature="4"] .creature-effect .effect-chip');
  await expect(chip.locator('.chip-value')).toHaveText('−7'); await expect(chip.locator('.chip-crit')).toHaveCount(0);
  await expect(chip).not.toHaveAttribute('data-critical', 'true'); await expect(chip).toContainText('Damage 7!');
  await expect(page.locator('#reading-detail .chip-crit')).toHaveText('CRIT');
  expect((await page.locator('#playback-announcement').textContent()).match(/critical/gi)).toHaveLength(1);
  // The frames the word's storyboard reads (docs/art/storyboards/movement.md, "A critical's word"), in ms from the start
  // of the cast: its entry with the view's punch, the word at rest (200 ms after the contact), the caster home under it,
  // the settle, then the frame after the result left. The bench films the same times (`filmstrip.mjs --crit`).
  const shot = ms => page.screenshot({ path: info.outputPath(ms === 1160 ? 'critical-word.jpg' : `critical-word-${ms}.jpg`), type: 'jpeg', quality: 85 });
  await shot(860);
  let at = 860;
  for (const ms of [900, 1040, 1160, 1800, 2600, 3000]) {
    await page.clock.runFor(ms - at); at = ms;
    await expect(page.locator('#battle')).toHaveAttribute('data-crit', '3'); await shot(ms);
  }
  // The player's own cast waits for no OK: the word leaves with the result, one settle after the impact.
  await page.clock.runFor(WINDUP_MS + IMPACT_MS + SETTLE_MS - at);
  await expect(page.locator('#battle')).not.toHaveAttribute('data-crit', /./);
  await page.clock.runFor(60); await shot(3100);
  await expect(page.locator('#battle')).not.toHaveAttribute('data-crit', /./); expect(h.errors).toEqual([]);
});
// #1309: the word was pictured beside an ally at the right edge only. An opponent's caster stands in the top row, under
// the OPPONENT label; a caster in the middle of a row has a neighbour on each side; and on a short screen the top row
// is where the word's top limit (calloutSpot) can bring it down onto the acting rim.
const CRIT_CASES = [['opponent', 'an opponent\'s caster in the top row', 6, 1, false], ['middle', 'a caster in the middle of a row', 2, 5, false],
  ['short', 'an opponent\'s caster on a short screen', 6, 1, true]];
for (const [name, where, actor, target, short] of CRIT_CASES) test(`Crit! is pictured beside ${where}`, async ({ page }, info) => {
  test.setTimeout(60000);
  if (short) await page.setViewportSize({ width: page.viewportSize().width, height: page.viewportSize().width < 900 ? 568 : 600 });
  const h = await mount(page);
  await h.publish([entry(12), entry(10, { actor, targets: [target], criticalRoll: 19, after: before.map(one => creature(one.id, one.id === target ? 13 : 20)) })]);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  // The word at rest: 320 ms after the contact, as the first picture.
  await page.clock.runFor(1160);
  await expect(page.locator('#battle')).toHaveAttribute('data-crit', String(actor));
  // The docked spell choice has stepped aside for the result: the field the word stands on is the whole one.
  await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'false');
  await expect(page.locator(`[data-creature="${target}"] .creature-effect .chip-crit`)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath(`critical-word-${name}.jpg`), type: 'jpeg', quality: 85 });
  expect(h.errors).toEqual([]);
});
// M2 of docs/art/match-frame-follow-ups-plan.md (#1313): the word covers no figure's rim. On the live page's short
// stage (a phone 568 px tall leaves the field 336) it cannot stand above a top-row caster's head and stands beside it.
// The scene alone has no viewport tag, so a phone's project lays it out 980 px wide: the desktop project sets each size.
test('Crit! stands clear of every figure\'s rim, above its caster\'s head or beside it, on a short field and a tall one', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the widths are set one by one');
  test.setTimeout(90000);
  for (const [width, height] of [[320, 336], [390, 336], [320, 740], [390, 844], [1440, 1000]]) {
    await page.setViewportSize({ width, height });
    await mountSpellScene(page);
    for (const caster of ['1', '2', '3', '4', '5', '6']) {
      const frame = { ...spellFrame({ contact: [] }), cue: null, actor: caster, crit: { id: caster, key: `crit-${caster}` } };
      await presentSpell(page, frame, 'resolved'); await page.clock.runFor(400);
      const word = await critWord(page);
      expect(word.covered, `${width} by ${height}, caster ${caster}`).toEqual([]);
      expect(word.left).toBeGreaterThanOrEqual(0); expect(word.right).toBeLessThanOrEqual(word.field[0]); expect(word.top).toBeGreaterThanOrEqual(0);
      // At least a quarter of it over its caster's own column: over a neighbour it would read as the neighbour's critical.
      // The column the scene searched with is its caster's (rimColumn, tested in table/battle-layout.test.js).
      const { figure } = word, column = rimColumn(figure.x, figure.art, figure.scale, figure.flipped, 1.13);
      expect(word.placed).toEqual(column);
      // #1361: above the head on a tall field, the word leans to the side the figure faces, unless an edge pushed it.
      if (height >= 740 && word.left > .5 && word.right < word.field[0] - .5)
        expect(Math.sign((word.left + word.right) / 2 - figure.x), `${width} by ${height}, caster ${caster} faces`).toBe(figure.flipped ? -1 : 1);
      const over = Math.min(word.right, column.right) - Math.max(word.left, column.left);
      expect(over).toBeGreaterThanOrEqual((word.right - word.left) / 4 - .5);
    }
  }
});
// #1375: a mutation's crest stood on the slot's top, not the head: at 320 by 568 the receipt pushed the opponent's onto
// their own names and the team's lay on the opponent row's health; at 700 px a crest lay under the row behind's stats.
// The scene alone, the captions handed to it as the page measures them: here, a box under each creature's feet.
test('a mutation\'s crest stands over its creature\'s head, under the receipt, and covers no caption', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the widths are set one by one');
  test.setTimeout(90000);
  for (const [width, height, inset] of [[320, 336, 74], [390, 336, 74], [700, 700, 60], [1280, 712, 60]]) {
    await page.setViewportSize({ width, height });
    await mountSpellScene(page);
    const homes = placements(width, height);
    // A name, then a row of badges: each part its own box, as the page reads them.
    const captions = Object.fromEntries(homes.map((home, index) => [String(index + 1), [
      { left: home.x - home.hitWidth * .3, top: home.y + 2, right: home.x + home.hitWidth * .3, bottom: home.y + 18 },
      { left: home.x - home.hitWidth * .4, top: home.y + 20, right: home.x + home.hitWidth * .4, bottom: home.y + 40 }]]));
    const markers = ['1', '2', '3', '4', '5', '6'].map(id => ({ id, mutation: 'Brute', stage: 1, colour: '#d08a4f', gains: ['Pummel', 'Brace'], fallback: '' }));
    const frame = { ...spellFrame({ contact: [] }), cue: null, reveal: { round: 1, inset, captions, markers } };
    await page.evaluate(() => { window.artScene.onCrestCovers = ({ boxes }) => { window.crestBoxes = boxes; }; });
    await presentSpell(page, frame, 'decision', true); await page.clock.runFor(400);
    const crests = await page.evaluate(() => [...window.artScene.mutationReveal.crests].map(([id, crest]) => {
      // The plate is centred on the container, the pointer 6 px under it: the container's height counts both.
      const figure = window.artScene.figures.get(id), plate = (crest.height - 6) / 2, scale = crest.scaleX;
      return { id, left: crest.x - crest.width / 2 * scale, top: crest.y - plate * scale, right: crest.x + crest.width / 2 * scale, bottom: crest.y + (plate + 6) * scale, scale,
        head: figure.image.y - (figure.art.ground[1] - figure.art.bounds[1]) * figure.scale };
    }));
    expect(crests).toHaveLength(6);
    // The box the scene reports to the page (data-crest, the name it hides) is the one it draws.
    const reported = await page.evaluate(() => window.crestBoxes);
    for (const crest of crests) for (const side of ['left', 'top', 'right', 'bottom'])
      expect(reported[crest.id][side], `${width} by ${height}, creature ${crest.id}, ${side}`).toBeCloseTo(crest[side], 1);
    // Neighbours in a row keep 4 px between them.
    for (const crest of crests) for (const other of crests) if (other.id !== crest.id && Math.abs(other.bottom - crest.bottom) < 1 && other.left > crest.left)
      expect(other.left - crest.right, `${width} by ${height}, creatures ${crest.id} and ${other.id}`).toBeGreaterThanOrEqual(4 - .5);
    for (const crest of crests) {
      const where = `${width} by ${height}, creature ${crest.id}`;
      expect(crest.left, where).toBeGreaterThanOrEqual(0); expect(crest.right, where).toBeLessThanOrEqual(width);
      expect(crest.top, where).toBeGreaterThanOrEqual(inset); expect(crest.scale, where).toBeGreaterThanOrEqual(.1);
      // Over its own name, unless the receipt leaves it no room at a size that reads (CREST_FLOOR); on no other's caption.
      if (crest.top > inset + 2.5) expect(crest.bottom, where).toBeLessThanOrEqual(captions[crest.id][0].top - 2 + .5);
      for (const [id, caption] of Object.entries(captions).flatMap(([other, parts]) => parts.map(part => [other, part]))) if (id !== crest.id) {
        const across = Math.min(crest.right, caption.right) - Math.max(crest.left, caption.left), down = Math.min(crest.bottom, caption.bottom) - Math.max(crest.top, caption.top);
        expect(across > 0 && down > 0, `${where} over creature ${id}'s caption`).toBe(false);
      }
      // Its tip never stands higher than 4 px over the head: it comes down from there, never up into the row behind.
      expect(crest.bottom, where).toBeGreaterThanOrEqual(crest.head - 4 - 1);
    }
    await page.screenshot({ path: info.outputPath(`crests-${width}x${height}.png`) });
  }
});
test('Crit! is drawn under its caster while the caster is away from home, and over the field once it is back', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one size: the depth does not depend on it');
  test.setTimeout(60000);
  await mountSpellScene(page);
  const frame = { ...spellFrame({ kind: 'strike', struck: ['4'], effects: [{ creature: '4', tone: 'harm', text: 'Damage 7', wound: false }],
    visual: { family: 'physical', motif: 'impact', delivery: 'melee' }, recipients: ['4'], contact: ['4'], changes: [] }), crit: { id: '1', key: 'crit-1' } };
  await presentSpell(page, { ...frame, crit: undefined }, 'decision'); await presentSpell(page, { ...frame, crit: undefined }, 'windup');
  await page.clock.runFor(WINDUP_MS); await presentSpell(page, frame, 'impact'); await page.clock.runFor(320);
  const struck = await critWord(page);
  // Under the caster and under both of its acting rims, as drawn.
  expect(struck.away).toBe(true); expect(struck.depth).toBeLessThan(struck.casterDepth);
  expect(struck.rims).toHaveLength(2); for (const rim of struck.rims) expect(struck.depth).toBeLessThan(rim);
  await page.clock.runFor(IMPACT_MS);
  const home = await critWord(page);
  expect(home.away).toBe(false); expect(home.depth).toBe(2000);
});
// M2 (#1313): a round's end writes a plaque over each creature a condition left. Over the leftmost creature of a row at
// 320 px it crossed the screen's left edge; it now stands whole inside the field, 4 px clear, on every width.
test('a round\'s end plaque over a creature at the field\'s edge stands whole inside the field', async ({ page }, info) => {
  test.setTimeout(60000);
  const h = await mount(page);
  await page.locator('#settings').click(); await page.selectOption('#playback-preference', 'step'); await page.getByRole('button', { name: 'Close settings' }).click();
  const ended = { effect: { kind: 'DefenseBuff', amount: 2 } };
  const cleanup = { sequence: 11, event: { kind: 'ConditionsExpired', roundId: 2, expired: { 1: [ended], 3: [ended], 4: [ended] } } };
  await h.publish([entry(10, { actor: 4, targets: [1] }), cleanup], { board: { ...h.state.view.board, roundNumber: 3, phase: 'Planning', subPhase: 'Evolution', timeline: [] },
    waitingFor: 'Evolution', waitingAsked: 6, options: { evolution: { remaining: 2, choices: [] } } });
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
  await stages(page, [WINDUP_MS, IMPACT_MS]);
  await page.locator('#playback-next').click();
  await expect(page.locator('#round-phase .round-short')).toHaveText('END');
  const plaques = page.locator('.creature-effect:not([hidden]) .effect-chip');
  await expect(plaques).toHaveCount(3); await page.clock.runFor(400);
  const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
  for (const plaque of await plaques.all()) {
    await expect(plaque.locator('.chip-value')).toHaveText('Def+ off');
    const box = await plaque.evaluate(node => node.getBoundingClientRect().toJSON());
    expect(box.left).toBeGreaterThanOrEqual(field.left + 4 - .5); expect(box.right).toBeLessThanOrEqual(field.right - 4 + .5);
  }
  await page.screenshot({ path: info.outputPath('round-end-plaques.jpg'), type: 'jpeg', quality: 85 });
  expect(h.errors).toEqual([]);
});
// #1396: at 320 px the three plaques of one row overlapped each other, `Defense Buff ends` being wider than a
// creature's column. A plaque says the short word the host serves and `off`; the widest of them (`Regen off`,
// measured against the others at 320, in the runner's wider fallback font too) repeated along a row stands apart.
test('a round\'s end plaques of one row stand apart from each other', async ({ page }, info) => {
  test.setTimeout(60000);
  const h = await mount(page);
  await page.locator('#settings').click(); await page.selectOption('#playback-preference', 'step'); await page.getByRole('button', { name: 'Close settings' }).click();
  const ended = { effect: { kind: 'Regeneration', amountPerRound: 1 } };
  const cleanup = { sequence: 11, event: { kind: 'ConditionsExpired', roundId: 2, expired: { 1: [ended], 2: [ended], 3: [ended] } } };
  await h.publish([entry(10, { actor: 4, targets: [1] }), cleanup], { board: { ...h.state.view.board, roundNumber: 3, phase: 'Planning', subPhase: 'Evolution', timeline: [] },
    waitingFor: 'Evolution', waitingAsked: 6, options: { evolution: { remaining: 2, choices: [] } } });
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
  await stages(page, [WINDUP_MS, IMPACT_MS]);
  await page.locator('#playback-next').click();
  await expect(page.locator('#round-phase .round-short')).toHaveText('END');
  const plaques = page.locator('.creature-effect:not([hidden]) .effect-chip');
  await expect(plaques).toHaveCount(3); await page.clock.runFor(400);
  await expect(plaques.locator('.chip-value')).toHaveText(['Regen off', 'Regen off', 'Regen off']);
  // The runner's sans (DejaVu on Ubuntu) is about 13% wider than Inter: pinned here, a local run measures what CI
  // measures, where `Regen ends` stood 10.7 px apart in Inter and overlapped (#1423).
  await page.addStyleTag({ content: '.creature-effect, .creature-effect * { font-family: "DejaVu Sans", sans-serif !important; }' });
  const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
  const boxes = (await plaques.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))).sort((a, b) => a.left - b.left);
  expect(boxes[0].left).toBeGreaterThanOrEqual(field.left + 4 - .5); expect(boxes[2].right).toBeLessThanOrEqual(field.right - 4 + .5);
  // At least 2 px apart: the margin is the field's gutters, and a font a little wider must not close it unseen.
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].left - boxes[i - 1].right, `plaque ${i + 1} clear of plaque ${i}`).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: info.outputPath('round-end-row.jpg'), type: 'jpeg', quality: 85 });
  expect(h.errors).toEqual([]);
});
// M3 (#1323): a creature's labels stand on its head, read from its picture, not on the slot the layout gives it. On a
// wide field the slot stood 100 to 160 px over a figure scaled to its width, level with the back row. At 1280 px (the
// desktop project, where the journey films the match) and on a phone, every plaque of a round's end stands within
// 2 to 12 px over its own creature's visible top, worked out here from the layout and the pictures' opaque bounds.
test('a round\'s end plaques stand just over their own creature\'s head', async ({ page }, info) => {
  test.setTimeout(60000);
  if (page.viewportSize().width > 900) await page.setViewportSize({ width: 1280, height: 800 });
  const h = await mount(page);
  await page.locator('#settings').click(); await page.selectOption('#playback-preference', 'step'); await page.getByRole('button', { name: 'Close settings' }).click();
  const ended = { effect: { kind: 'DefenseBuff', amount: 2 } };
  const cleanup = { sequence: 11, event: { kind: 'ConditionsExpired', roundId: 2, expired: { 1: [ended], 3: [ended], 5: [ended] } } };
  await h.publish([entry(10, { actor: 4, targets: [1] }), cleanup], { board: { ...h.state.view.board, roundNumber: 3, phase: 'Planning', subPhase: 'Evolution', timeline: [] },
    waitingFor: 'Evolution', waitingAsked: 6, options: { evolution: { remaining: 2, choices: [] } } });
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
  await stages(page, [WINDUP_MS, IMPACT_MS]);
  await page.locator('#playback-next').click();
  await expect(page.locator('#round-phase .round-short')).toHaveText('END');
  await expect(page.locator('.creature-effect:not([hidden]) .effect-chip')).toHaveCount(3); await page.clock.runFor(400);
  // Each figure's visible top at home, worked out in the runner: the layout's slot for the field's size, the
  // picture the scene says it shows, and that picture's opaque bounds (figureHead, checked against the pictures in
  // table/battle-art.test.js).
  const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
  const shown = await page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => [node.dataset.creature, node.dataset.artworkShown]));
  const homes = placements(field.width, field.height);
  const heads = Object.fromEntries(shown.map(([id, art], index) => {
    const asset = CREATURE_ART.find(one => `form:${one.form}` === art);
    return [id, field.top + figureHead(asset, homes[index], figureGeometry(asset, homes[index], false).scale)];
  }));
  for (const id of ['1', '3', '5']) {
    const holder = page.locator(`[data-creature="${id}"] .creature-effect`);
    await expect(holder.locator('.chip-value')).toHaveText('Def+ off');
    const box = await holder.evaluate(node => node.getBoundingClientRect().toJSON());
    expect(heads[id] - box.bottom, `creature ${id}'s plaque over its head`).toBeGreaterThanOrEqual(2);
    expect(heads[id] - box.bottom, `creature ${id}'s plaque over its head`).toBeLessThanOrEqual(12);
  }
  await page.screenshot({ path: info.outputPath('plaques-on-heads.jpg'), type: 'jpeg', quality: 85 });
  expect(h.errors).toEqual([]);
});
// #1366: on a short screen the row above hangs its captions where the front row's heads end, and a front-row plaque lay
// on them (390 by 520, 320 by 480). It comes down onto its own creature's head instead. A docked sheet opens only once
// the round's end is read: no plaque is left over its shortened field.
// Two boxes nearer than `margin` px: the plaques keep 2 px off a caption (plaqueClearance), half a pixel left to rounding.
const read = (a, b, margin = 0) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -margin && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -margin;
// #1410: at 568 by 320, held sideways, the field is 144 px tall and the back row's plaques lay on their own names.
for (const [width, height] of [[390, 520], [320, 480], [844, 390], [568, 320], [320, 568], [390, 844]]) test(`a round's end plaque covers no other creature's caption at ${width} by ${height}, and none stays over a docked sheet's field`, async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the sizes are set one by one');
  test.setTimeout(60000);
  await page.setViewportSize({ width, height });
  const h = await mount(page);
  // Held sideways the spell choice docks over the bar for a guest (no member's header): Settings is pressed as a keyboard would.
  await page.locator('#settings').dispatchEvent('click'); await page.selectOption('#playback-preference', 'step'); await page.getByRole('button', { name: 'Close settings' }).dispatchEvent('click');
  const ended = { effect: { kind: 'DefenseBuff', amount: 2 } };
  // At 568 a front creature carries two plaques stacked, its badges on two rows: the lower one stood 2 px from its name.
  const second = width === 568 ? { 1: [ended, { effect: { kind: 'Bleed', amount: 1 } }] } : {};
  const cleanup = { sequence: 11, event: { kind: 'ConditionsExpired', roundId: 2, expired: { ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(id => [id, [ended]])), ...second } } };
  await h.publish([entry(10, { actor: 4, targets: [1] }), cleanup], { board: { ...h.state.view.board, roundNumber: 3, phase: 'Planning', subPhase: 'Evolution', timeline: [] },
    waitingFor: 'Evolution', waitingAsked: 6, options: { evolution: { remaining: 2, choices: [] } } });
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
  await stages(page, [WINDUP_MS, IMPACT_MS]);
  await page.locator('#playback-next').click();
  await expect(page.locator('#round-phase .round-short')).toHaveText('END');
  await expect(page.locator('.creature-effect:not([hidden]) .effect-chip')).toHaveCount(width === 568 ? 7 : 6); await page.clock.runFor(400);
  const creatures = await page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => ({ id: node.dataset.creature,
    chips: [...node.querySelectorAll(':scope > .creature-effect .effect-chip')].map(chip => chip.getBoundingClientRect().toJSON()),
    // What each part of a caption draws, not its block: a name's block is as wide as the creature's column. A name cut
    // to its room draws only inside its block (#1435).
    parts: [...node.querySelectorAll('.caption > :not(.unseen)')].map(part => {
      if (part.matches('.health-track')) return part.getBoundingClientRect().toJSON();
      const range = document.createRange(); range.selectNodeContents(part); const words = range.getBoundingClientRect().toJSON(), block = part.getBoundingClientRect();
      if (getComputedStyle(part).overflowX === 'visible') return words;
      const left = Math.max(words.left, block.left), right = Math.min(words.right, block.right);
      return { ...words, left, right, width: right - left }; })
      .filter(box => box.width > 0 && box.height > 0) })));
  const covered = creatures.flatMap(one => one.chips.flatMap(chip => creatures.filter(other => other.id !== one.id)
    .filter(other => other.parts.some(part => read(chip, part, 1.5))).map(other => `${one.id} over ${other.id}'s caption`)));
  expect(covered).toEqual([]);
  // Nor on its own caption: the plaque stands over its own name.
  for (const one of creatures) for (const chip of one.chips) expect(one.parts.filter(part => read(chip, part, 1.5)), `creature ${one.id}`).toEqual([]);
  // Nor on another creature's plaque (#1416): a guard, since no round's end plaque moves apart at these sizes today
  // (battle-order.spec.js holds the move).
  const stacked = creatures.flatMap(one => creatures.filter(other => other.id > one.id)
    .filter(other => one.chips.some(chip => other.chips.some(theirs => read(chip, theirs, 1.5)))).map(other => `${one.id} and ${other.id}`));
  expect(stacked, 'plaques apart').toEqual([]);
  if (width === 568) {
    // A short field opens each side into three columns (#1410, docs/art/storyboards/movement.md, "The formation on a
    // short field"): no caption on another's, every caption inside the field, the back row's name low enough for the
    // tallest plaque, an order's place, and the back row's and the flank's badges on one row.
    const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
    const touching = creatures.flatMap(one => creatures.filter(other => other.id > one.id)
      .filter(other => one.parts.some(part => other.parts.some(theirs => read(part, theirs, 1.5)))).map(other => `${one.id} and ${other.id}`));
    expect(touching, 'captions apart').toEqual([]);
    for (const one of creatures) for (const part of one.parts) {
      expect(part.left >= field.left && part.right <= field.right && part.bottom <= field.bottom, `creature ${one.id}'s caption inside the field`).toBe(true);
    }
    for (const id of ['3', '6']) expect(creatures.find(one => one.id === id).parts[0].top - field.top, `creature ${id}'s name under its plaque's room`).toBeGreaterThanOrEqual(32);
    for (const id of ['2', '3', '5', '6']) expect(creatures.find(one => one.id === id).parts[1].bottom - creatures.find(one => one.id === id).parts[1].top, `creature ${id}'s badges on one row`).toBeLessThanOrEqual(21);
  }
  await page.screenshot({ path: info.outputPath(`round-end-plaques-${width}x${height}.jpg`), type: 'jpeg', quality: 85 });
  // The round's end read, the mutation sheet docks under the field: its plaques are gone with the reading.
  await page.locator('#playback-next').click(); await page.clock.runFor(400);
  await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'true');
  await expect(page.locator('.creature-effect:not([hidden]) .effect-chip')).toHaveCount(0);
  expect(h.errors).toEqual([]);
});
test('with less motion Crit! is there on the frame after the action, with the number alone over the target, and leaves with the result', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const h = await mount(page);
  await h.publish([entry(12), entry(10, { actor: 3, criticalRoll: 19 })]);
  // No windup: the frame after the action is shown at once, the word on it.
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'impact');
  await expect(page.locator('#battle')).toHaveAttribute('data-crit', '3');
  const chip = page.locator('[data-creature="4"] .creature-effect .effect-chip');
  await expect(chip.locator('.chip-value')).toHaveText('−7'); await expect(chip.locator('.chip-crit')).toHaveCount(0);
  // The field closed its docked sheet for the result and is blank until it is drawn again: a few frames, then the picture.
  await page.clock.runFor(120);
  await page.screenshot({ path: info.outputPath('critical-word-less-motion.jpg'), type: 'jpeg', quality: 85 });
  // The rest of that frame's reading time, then the settle that holds the result: the word is the result's, and leaves with it.
  await page.clock.fastForward(REDUCED_MS - 120);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved'); await expect(page.locator('#battle')).toHaveAttribute('data-crit', '3');
  await page.clock.fastForward(SETTLE_MS);
  await expect(page.locator('#battle')).not.toHaveAttribute('data-crit', /./); expect(h.errors).toEqual([]);
});
test('a cast that could crit and did not shows nothing on the caster', async ({ page }, info) => {
  test.setTimeout(60000);
  const h = await mount(page), short = entry(10, { actor: 3, criticalRoll: 9 });
  short.event.resolution.isCritical = false;
  await h.publish([entry(12), short]);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await page.clock.runFor(1400);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', /impact|resolved/);
  await expect(page.locator('#battle')).not.toHaveAttribute('data-crit', /./);
  await page.screenshot({ path: info.outputPath('critical-miss.png') });
  expect(h.errors).toEqual([]);
});
test('ordered confirmed frames reveal damage at impact and never replay duplicate responses', async ({ page }, info) => {
  // Full-size frames rendered across several paced seconds outlast 30 s on a busy desktop runner, as in the pacing spec.
  test.setTimeout(60000);
  const h = await mount(page);
  await h.publish([entry(12), entry(10), entry(10)]);
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
  await expect(page.locator('[data-creature="4"] .creature-stats')).toContainText('20/20');
  await fits(page); await page.clock.runFor(860);
  await expect(page.locator('[data-creature="4"] .creature-stats')).toContainText('13/20');
  await expect(page.locator('[data-creature="4"] .creature-effect')).toContainText('Damage 7!');
  // A record that kept no roll draws no word on the field (ADR 0208): the chip is the field's one mark, and keeps it.
  await expect(page.locator('#battle')).not.toHaveAttribute('data-crit', /./); await expect(page.locator('[data-creature="4"] .creature-effect .chip-crit')).toHaveText('CRIT');
  await page.screenshot({ path: info.outputPath('confirmed-impact.jpg'), type: 'jpeg', quality: 85 });
  // From each of the playback's timers to the next, rather than every software frame of the scene between them (#784):
  // the 860 ms above are inside the impact, which ends one windup and one impact after the cast began.
  await h.publish([entry(10), entry(12)]); await page.clock.fastForward(WINDUP_MS + IMPACT_MS - 860);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved'); await page.clock.fastForward(SETTLE_MS);
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '12');
  await stages(page); await expect(page.locator('#playback-skip')).toBeHidden();
  await h.publish([entry(12)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'decision');
  expect(h.errors).toEqual([]);
});
test('the next choice is withdrawn while results are read, and skip settles to the latest board', async ({ page }) => {
  // Three casts of full-size frames on a frozen clock: about 31 s on a quiet desktop, past a minute on a busy two-worker runner.
  test.setTimeout(120000);
  const h = await mount(page); await h.publish([entry(10, { actor: 4, targets: [1] }), entry(11, { actor: 5, targets: [1] })]);
  // An opponent's action offers OK alone, never Skip, and the next choice waits for it.
  await expect(page.locator('#playback-next')).toBeVisible(); await expect(page.locator('#playback-skip')).toBeHidden();
  await expect(page.locator('#combat-dialog')).toBeHidden();
  // Past the incoming impact's timers (windup and impact): a held action has none left to wait for.
  await stages(page, [WINDUP_MS, IMPACT_MS]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved');
  await expect(page.locator('#combat-dialog')).toBeHidden();
  await page.locator('#playback-next').click(); await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '11');
  await stages(page, [WINDUP_MS, IMPACT_MS]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved');
  await page.locator('#playback-next').click();
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'decision'); await expect(page.locator('#combat-dialog')).toBeVisible();
  await h.publish([entry(12)]); await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'true'); await expect(page.locator('#combat-dialog')).toBeHidden();
  await stages(page); await expect(page.locator('#combat-dialog')).toBeVisible();
  await openSpells(page); await expect(page.locator('#combat-dialog')).toBeVisible(); expect(h.errors).toEqual([]);
});
test('an incoming last action holds for its OK however long; the next round and its mutation wait for it', async ({ page }) => {
  // Full-size frames rendered across several paced seconds outlast 30 s on a busy desktop runner, as in the pacing spec.
  test.setTimeout(60000);
  const h = await mount(page); const after = before.map(one => creature(one.id, one.id === 1 ? 0 : 20));
  const board = { ...h.state.view.board, roundNumber: 3, phase: 'Planning', subPhase: 'Evolution', allies: after.slice(0, 3), enemies: after.slice(3) };
  await h.publish([entry(10, { actor: 4, targets: [1], after })], { board, waitingFor: 'Evolution' });
  // Through the cast's timers, then one jump past twice what the cast and its settle take: a timer pending now fires
  // in it once, and would move the held action on.
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await stages(page, [WINDUP_MS, IMPACT_MS]); await page.clock.fastForward(2 * (WINDUP_MS + IMPACT_MS + SETTLE_MS));
  await expect(page.locator('[data-creature="1"] .creature-tag')).toHaveText('DEFEATED'); await expect(page.locator('#round-number')).toHaveText('02');
  await expect(page.locator('#planning-open')).toBeHidden(); await expect(page.locator('#planning-dialog')).toBeHidden();
  await expect(page.locator('#playback-next')).toHaveText('OK'); await expect(page.locator('#playback-next')).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#round-number')).toHaveText('03'); expect(h.errors).toEqual([]);
});
test('the final lethal action remains in its round before the next upkeep snapshot', async ({ page }) => {
  const h = await mount(page); const after = before.map(one => creature(one.id, one.id === 4 ? 0 : 20));
  const board = { ...h.state.view.board, roundNumber: 3, phase: 'Planning', subPhase: 'Evolution', allies: after.slice(0, 3), enemies: after.slice(3) };
  await h.publish([entry(10, { after })], { board, waitingFor: 'Evolution' });
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await expect(page.locator('#round-number')).toHaveText('02'); await page.clock.runFor(860);
  await expect(page.locator('[data-creature="4"] .creature-tag')).toHaveText('DEFEATED');
  await page.clock.fastForward(WINDUP_MS + IMPACT_MS - 860); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved');
  await page.clock.fastForward(SETTLE_MS); await expect(page.locator('#round-number')).toHaveText('03'); expect(h.errors).toEqual([]);
});
test('multi-target impacts, conditions and an enemy actor render without lab assumptions', async ({ page }) => {
  const h = await mount(page);
  const after = before.map(one => ({ ...one, health: one.id < 3 ? 13 : 20,
    isStunned: one.id === 2, conditions: one.id === 2 ? [{ effect: { kind: 'Bleed', amountPerRound: 2 }, remainingRounds: 2 }] : [] }));
  await h.publish([entry(10, { actor: 4, targets: [1, 2], after, outcomes: [
    { kind: 'DamageOutcome', target: 1, amount: 7 }, { kind: 'DamageOutcome', target: 2, amount: 7 },
    { kind: 'ConditionOutcome', target: 2, effect: { kind: 'Bleed', amountPerRound: 2 } }] })]);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup'); await page.clock.runFor(860);
  await expect(page.locator('[data-creature="1"] .creature-effect')).toContainText('Damage 7');
  await expect(page.locator('[data-creature="2"] .creature-effect')).toContainText('Bleed 2');
  await page.locator('[data-creature="2"]').click(); await expect(page.locator('#inspect-effects')).toContainText('Stunned');
  expect(h.errors).toEqual([]);
});
for (const kind of ['fizzle', 'support', 'legacy']) test(`${kind} keeps the real outcome readable without a fabricated strike`, async ({ page }) => {
  const h = await mount(page);
  await h.publish([entry(10, { fizzled: kind === 'fizzle', legacy: kind === 'legacy', targets: kind === 'support' ? [] : [4],
    outcomes: kind === 'support' ? [{ kind: 'HealOutcome', target: 1, amount: 3 }, { kind: 'EnergyOutcome', target: 1, amount: 2 }] : undefined })]);
  // While it plays, the reading card opens the full result; a legacy cast, which settles at once, the dock's result.
  const opener = page.locator(kind === 'legacy' ? '#playback-result' : '#reading-open');
  // A legacy cast settles at once, and the spell choice opens by itself (ADR 0149): the dock's result is under it.
  if (kind === 'legacy') { await expect(page.locator('#combat-dialog')).toBeVisible(); await page.locator('#combat-dialog-close').click(); }
  await expect(opener).toBeVisible();
  await page.clock.runFor(860); await opener.click();
  await expect(page.locator('#result-text')).toContainText(kind === 'fizzle' ? 'fizzled: Not enough energy' : kind === 'support' ? 'Heal 3' : 'Damage 7');
  if (kind === 'legacy') await expect(page.locator('#playback-skip')).toBeHidden();
  expect(h.errors).toEqual([]);
});
test('the dock\'s instruction is back once the last action has settled', async ({ page }) => {
  const h = await mount(page); await h.publish([entry(10)]);
  await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'true');
  // From each of the playback's timers to the next, rather than every software frame of the scene between them (#749).
  for (const step of [WINDUP_MS, IMPACT_MS, SETTLE_MS]) await page.clock.fastForward(step);
  await expect(page.locator('#playback-skip')).toBeHidden();
  // The spell choice is back by itself (ADR 0149); closed, it leaves the dock's instruction and last result.
  await expect(page.locator('#combat-dialog')).toBeVisible(); await page.locator('#combat-dialog-close').click();
  await expect(page.locator('#playback-result')).toBeVisible();
  await expect(page.locator('#instruction')).toBeVisible();
  await expect(page.locator('#instruction')).toContainText('choose a spell, then targets');
});
test('reduced motion shows applied results immediately and resize cancels playback safely', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); const h = await mount(page); await h.publish([entry(10)]);
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'impact');
  await expect(page.locator('[data-creature="4"] .creature-stats')).toContainText('13/20');
  await page.setViewportSize({ width: 844, height: 390 }); await page.clock.runFor(100);
  await expect(page.locator('#playback-skip')).toBeHidden(); await fits(page); expect(h.errors).toEqual([]);
});
for (const reason of ['hidden', 'revoked']) test(`${reason} clears private playback and fences its pending callbacks`, async ({ page }) => {
  const h = await mount(page); await h.publish([entry(10)]); await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'true');
  if (reason === 'hidden') await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  if (reason === 'revoked') { h.state.status = 403; await page.evaluate(() => window.notifyBattle()); }
  await expect(page.locator('#result-text')).toBeEmpty(); await expect(page.locator('.creature')).toHaveCount(0);
  // One jump past every timer the playback had pending: a callback that was not fenced would fire and move the stage.
  await page.clock.fastForward(3000); await expect(page.locator('#result-text')).toBeEmpty();
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'decision');
  if (reason === 'hidden') {
    h.state.view.feed = [entry(10), entry(11)]; h.state.view.feedNext = 12;
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); });
    // Back in view, the cast cut short and the one that came while hidden play from the last result shown (ADR 0148).
    await expect(page.locator('.creature')).toHaveCount(6); await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
    await expect(page.locator('#playback-skip')).toHaveText('Skip all (2)');
  }
  expect(h.errors).toEqual([]);
});

test('transient connection loss settles playback and repeated events stay consumed on recovery', async ({ page }) => {
  const h = await mount(page); await h.publish([entry(10)]); await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'true');
  h.state.status = 503; await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'stale');
  await expect(page.locator('#playback-skip')).toBeHidden();
  h.state.status = 200; await h.publish([entry(10)]);
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live');
  await expect(page.locator('#playback-skip')).toBeHidden(); expect(h.errors).toEqual([]);
});
test('confirmed results and commands fit short portrait and landscape', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The same viewport sweep runs once.');
  const h = await mount(page);
  for (const [index, size] of [{ width: 320, height: 568 }, { width: 844, height: 390 }].entries()) {
    await page.setViewportSize(size); await page.clock.runFor(150);
    // Two results, so Skip all is offered (ADR 0141).
    await h.publish([entry(10 + 2 * index), entry(11 + 2 * index)]); await expect(page.locator('#playback-skip')).toBeVisible();
    await fits(page); await page.locator('#playback-skip').click(); await fits(page);
    // Settled, the dock holds the result, the instruction and the next action together, inside its own bounds.
    await expect.poll(() => page.evaluate(() => {
      const dock = document.querySelector('.command-dock').getBoundingClientRect();
      return [...document.querySelectorAll('#playback-result, #instruction, #combat-open')].filter(node => !node.hidden && node.getClientRects().length).flatMap(node => {
        const box = node.getBoundingClientRect();
        return box.top < dock.top - 1 || box.bottom > dock.bottom + 1 ? [node.id] : [];
      });
    })).toEqual([]);
  }
  expect(h.errors).toEqual([]);
});

// ART-4: actual Phaser vector rendering, with the same confirmed cue adapter the live queue uses, fed the
// spell art the builder publishes on the cards and the harmful effects the catalogue names.
const drawn = new Map(Object.entries(JSON.parse(readFileSync(new URL('../../data/presentation/spell-art.json', import.meta.url), 'utf8')))
  .map(([id, visual]) => [id, { id, name: id, visual }]));
const visualCue = (spell, outcomes, status = 'Resolved') => actionCue({ actor: { id: 1 },
  action: { spell: `spell:${spell}:v1`, targets: [4, 5, 6] }, status,
  effects: outcomes.map(([id, tone, metadata]) => ({ target: { id }, tone, text: 'Confirmed', ...metadata })) }, drawn, new Set(['Bleed']));

test('each family draws its motif on the confirmed recipients only, and every cast is cleared', async ({ page }, info) => {
  test.setTimeout(90000); // Several rendered casts and captures per viewport, including software GPUs.
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await mountSpellScene(page);
  for (const [spell, motif, outcomes] of [
    ['pummel', 'impact', [[4, 'harm']]], ['tornado', 'wave', [[4, 'harm'], [5, 'harm']]],
    ['throwing_star', 'quill', [[4, 'harm'], [5, 'harm']]], ['noxious_cure', 'spores', [[2, 'recovery'], [3, 'condition']]],
    ['lightning_bolt', 'arc', [[4, 'harm']]], ['meteor', 'fire', [[4, 'harm'], [5, 'harm']]],
    ['ice_spear', 'ice', [[4, 'condition']]], ['bone_ward', 'bones', [[1, 'condition', { kind: 'ConditionOutcome', effect: { kind: 'Bleed' }, onCaster: true }], [2, 'condition']]],
    ['summon_minions', 'spirits', [[1, 'harm'], [4, 'condition'], [5, 'condition']]],
    ['toxic_waves', 'void', [[4, 'harm'], [5, 'harm']]], ['rejuvenate', 'vital', [[2, 'recovery']]],
  ]) {
    const frame = spellFrame(visualCue(spell, outcomes));
    await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'windup');
    await page.clock.runFor(400);
    if (frame.cue.visual.delivery !== 'melee') {
      const position = await actorPosition(page);
      // No lunge: a cast loads where it stands, and a projectile's caster throws from its ground, a few pixels
      // from home at most (docs/art/storyboards/movement.md).
      const away = Math.hypot(position.x - position.homeX, position.y - position.homeY);
      if (frame.cue.visual.delivery === 'projectile') expect(away).toBeLessThanOrEqual(8.5);
      else expect(away).toBe(0);
    }
    await presentSpell(page, frame, 'impact'); await page.clock.runFor(32);
    const effects = await renderedEffects(page);
    expect(effects.map(effect => effect.creature).sort()).toEqual(outcomes.map(([id]) => String(id)).sort());
    expect(effects.filter(effect => effect.creature !== '1').every(effect => effect.motif === motif && effect.alpha > 0)).toBe(true);
    if (frame.cue.effects.some(effect => effect.wound)) expect(effects.find(effect => effect.creature === '1').motif).toBe('wound');
    if (['summon_minions', 'bone_ward', 'throwing_star', 'lightning_bolt', 'noxious_cure', 'toxic_waves'].includes(spell)) {
      await page.screenshot({ path: info.outputPath(`art4-${spell}.png`) });
    }
    await presentSpell(page, frame, 'decision');
    expect(await renderedEffects(page)).toEqual([]);
  }
  expect(errors).toEqual([]);
});

const quills = () => spellFrame(visualCue('throwing_star', [[4, 'harm'], [5, 'harm']]));
async function mounted(page) {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await mountSpellScene(page); return errors;
}
test('quills fly to each confirmed recipient and are gone once the action settles', async ({ page }) => {
  // The effects fade over drawn frames, so the clock runs frame by frame: a loaded runner needs more than 30 s (#784).
  test.setTimeout(60000);
  const errors = await mounted(page); const frame = quills();
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'windup');
  expect((await renderedEffects(page)).map(effect => effect.creature)).toEqual(['4', '5']);
  await presentSpell(page, frame, 'decision'); await page.clock.runFor(1400);
  expect(await renderedEffects(page)).toEqual([]); expect(errors).toEqual([]);
});
test('a resize during the windup cancels the quills in flight', async ({ page }) => {
  // The effects fade over drawn frames, so the clock runs frame by frame: a loaded runner needs more than 30 s (#784).
  test.setTimeout(60000);
  const errors = await mounted(page); const frame = quills();
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'windup');
  await page.setViewportSize({ width: 844, height: 390 }); await page.clock.runFor(1400);
  expect(await renderedEffects(page)).toEqual([]); expect(errors).toEqual([]);
});
test('reduced motion draws no vector at impact', async ({ page }) => {
  const errors = await mounted(page); const frame = quills();
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'impact', true);
  expect(await renderedEffects(page)).toEqual([]); expect(errors).toEqual([]);
});
test('a fizzle launches nothing and leaves only a broken cast mark at the caster', async ({ page }) => {
  // The effects fade over drawn frames, so the clock runs frame by frame: a loaded runner needs more than 30 s (#784).
  test.setTimeout(60000);
  const errors = await mounted(page); const fizzle = spellFrame(visualCue('throwing_star', [[4, 'harm']], 'Fizzled'));
  await presentSpell(page, fizzle, 'decision'); await presentSpell(page, fizzle, 'windup'); expect(await renderedEffects(page)).toEqual([]);
  await presentSpell(page, fizzle, 'impact');
  expect((await renderedEffects(page)).map(effect => [effect.creature, effect.motif])).toEqual([['1', 'fizzle']]);
  await page.clock.runFor(1800); expect(await renderedEffects(page)).toEqual([]); expect(errors).toEqual([]);
});
test('a caster that is its own beneficiary shows both the blood cost and the ward', async ({ page }) => {
  const errors = await mounted(page);
  const selfWard = spellFrame(visualCue('bone_ward', [[1, 'condition', { kind: 'ConditionOutcome', effect: { kind: 'Bleed' }, onCaster: true }],
    [1, 'condition', { kind: 'ConditionOutcome', effect: { kind: 'DefenseBuff' }, onCaster: false }]]));
  await presentSpell(page, selfWard, 'decision'); await presentSpell(page, selfWard, 'impact');
  expect((await renderedEffects(page)).map(effect => effect.motif).sort()).toEqual(['bones', 'wound']); expect(errors).toEqual([]);
});
test('figures created by a mutation stand on their rings when reduced motion enters impact directly', async ({ page }) => {
  const errors = await mounted(page); const frame = quills();
  await presentSpell(page, frame, 'decision');
  const changed = { ...frame, creatures: frame.creatures.map(one => ({ ...one, form: 'base-creature' })) };
  await presentSpell(page, changed, 'impact', true);
  expect(await page.evaluate(() => [...window.artScene.figures.values()].every(figure =>
    figure.image.x === figure.home.x && figure.image.y === figure.home.y))).toBe(true);
  expect(errors).toEqual([]);
});

test('live playback shows the necromantic recipients apart from the caster blood cost', async ({ page }, info) => {
  const h = await mount(page);
  const shapes = ['tier:occultist:v1', 'tier:brute:v1', 'tier:prowler:v1', 'tier:brute:v1', 'tier:prowler:v1', 'tier:occultist:v1'];
  const start = before.map((one, index) => ({ ...one, acquiredTiers: [shapes[index]] }));
  const after = start.map(one => ({ ...one, health: one.id === 1 ? 18 : 20, energy: one.id === 1 ? 2 : 5,
    conditions: [4, 5].includes(one.id) ? [{ effect: { kind: 'Bleed', amountPerRound: 2 }, remainingRounds: 2 }] : [] }));
  const action = entry(10, { spell: 'spell:summon_minions:v1', targets: [4, 5], after, outcomes: [
    { kind: 'DamageOutcome', target: 1, amount: 2, onCaster: true },
    { kind: 'ConditionOutcome', target: 4, effect: { kind: 'Bleed', amountPerRound: 2 } },
    { kind: 'ConditionOutcome', target: 5, effect: { kind: 'Bleed', amountPerRound: 2 } },
  ] });
  action.event.frame.before = start;
  action.event.resolution.isCritical = false;
  await h.publish([action], { board: { ...h.state.view.board, allies: after.slice(0, 3), enemies: after.slice(3) } });
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await page.clock.runFor(900);
  await expect(page.locator('[data-creature="1"] .creature-effect')).toContainText('Damage 2');
  await expect(page.locator('[data-creature="4"] .creature-effect')).toContainText('Bleed 2');
  await expect(page.locator('[data-creature="5"] .creature-effect')).toContainText('Bleed 2');
  await expect(page.locator('[data-creature="6"] .creature-effect')).toBeEmpty();
  await fits(page); await page.screenshot({ path: info.outputPath('art4-live-necromancy.png') });
  // The player's own cast plays out and moves on by itself (ADR 0141). The 900 ms above crossed the windup, so one
  // jump of the impact's length passes its end, and the settle that end schedules is due one settle later. Jumps fire
  // the playback's timers without drawing every frame of the 1440 × 1000 scene in software between them, which took
  // a loaded runner past the test's 30 seconds (#749).
  await page.clock.fastForward(IMPACT_MS); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved');
  await page.clock.fastForward(SETTLE_MS); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'decision');
  expect(h.errors).toEqual([]);
});

test('three effects on one creature stack over its head instead of running off the screen', async ({ page }, info) => {
  const h = await mount(page);
  const after = before.map(one => one.id === 6 ? { ...one, health: 13, conditions: [{ effect: { kind: 'Bleed', amountPerRound: 2 }, remainingRounds: 2 },
    { effect: { kind: 'Poison', amountPerRound: 1 }, remainingRounds: 2 }] } : one);
  const action = entry(10, { targets: [6], after, outcomes: [{ kind: 'DamageOutcome', target: 6, amount: 7 },
    { kind: 'ConditionOutcome', target: 6, effect: { kind: 'Bleed', amountPerRound: 2 } },
    { kind: 'ConditionOutcome', target: 6, effect: { kind: 'Poison', amountPerRound: 1 } }] });
  await h.publish([action], { board: { ...h.state.view.board, allies: after.slice(0, 3), enemies: after.slice(3) } });
  await page.clock.runFor(900);
  const holder = page.locator('[data-creature="6"] .creature-effect');
  await expect(holder.locator(':scope > *')).toHaveCount(3);
  await expect(holder).toHaveCSS('flex-direction', 'column');
  const width = page.viewportSize().width;
  for (const box of await holder.locator(':scope > *').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))) {
    expect(box.left).toBeGreaterThanOrEqual(0); expect(box.right).toBeLessThanOrEqual(width);
  }
  await page.screenshot({ path: info.outputPath('stacked-effects.png') });
  expect(h.errors).toEqual([]);
});

test('a result on a whole team reads every target in the card, the last one included', async ({ page }, info) => {
  const h = await mount(page);
  const after = before.map(one => [1, 2, 3].includes(one.id) ? { ...one, health: 13, conditions: [{ effect: { kind: 'Bleed', amountPerRound: 2 }, remainingRounds: 2 }] } : one);
  const action = entry(10, { actor: 4, targets: [1, 2, 3], after, outcomes: [1, 2, 3].flatMap(target => [
    { kind: 'DamageOutcome', target, amount: 7 }, { kind: 'ConditionOutcome', target, effect: { kind: 'Bleed', amountPerRound: 2 } }]) });
  action.event.resolution.isCritical = false;
  // The runner's sans (DejaVu on Ubuntu) is wider than many a developer's: pinned here, a local run lays the card out
  // as CI does, where each target's name breaks onto a second line on a small phone.
  await page.addStyleTag({ content: '#playback-pacing, #playback-pacing * { font-family: "DejaVu Sans", sans-serif !important; }' });
  await h.publish([action], { board: { ...h.state.view.board, allies: after.slice(0, 3), enemies: after.slice(3) } });
  await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup'); await stages(page, [WINDUP_MS]);
  const detail = page.locator('#reading-detail'), groups = detail.locator('.reading-group');
  await expect(groups).toHaveCount(3);
  const box = await detail.evaluate(node => node.getBoundingClientRect().toJSON());
  for (const group of await groups.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON())))
    expect(group.bottom).toBeLessThanOrEqual(box.bottom + 1);
  // The card grows for them without pushing its OK off the screen.
  await fitsViewport(page, '#playback-next');
  await page.screenshot({ path: info.outputPath('team-wide-reading.png') });
  expect(h.errors).toEqual([]);
});

// ART-6: one playback rate for the queue and the renderer, and an opt-in sound that stops with the action.
async function atSpeed(page, h, speed) {
  await page.locator('#settings').click(); await page.selectOption('#playback-speed', speed);
  await page.getByRole('button', { name: 'Close settings' }).click();
}
test('at 2x the confirmed result lands at half the windup', async ({ page }, info) => {
  const h = await mount(page); await atSpeed(page, h, '2');
  await h.publish([entry(10)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await page.clock.runFor(400); await expect(page.locator('[data-creature="4"] .creature-stats')).toContainText('20/20');
  await page.clock.runFor(35); await expect(page.locator('[data-creature="4"] .creature-stats')).toContainText('13/20');
  await page.screenshot({ path: info.outputPath('art6-speed.png') }); expect(h.errors).toEqual([]);
});
test('the scene is handed the speed the queue plays at', async ({ page }) => {
  const h = await mount(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-rate', '1');
  await atSpeed(page, h, '1.5'); await expect(page.locator('#battle')).toHaveAttribute('data-rate', '1.5');
  expect(h.errors).toEqual([]);
});
test('changing the speed mid-action settles it and a repeated poll does not replay it', async ({ page }) => {
  const h = await mount(page); await atSpeed(page, h, '2');
  await h.publish([entry(10)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await atSpeed(page, h, '1.5'); await expect(page.locator('#playback-skip')).toBeHidden();
  await h.publish([entry(10)]); await expect(page.locator('#playback-skip')).toBeHidden(); expect(h.errors).toEqual([]);
});
test('a reduced-motion result stays readable for 650 ms even at 2x', async ({ page }) => {
  const h = await mount(page); await atSpeed(page, h, '2');
  await page.locator('#settings').click(); await page.locator('#reduce-motion').check();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await h.publish([entry(11)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'impact');
  await page.clock.runFor(500); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'impact');
  await page.clock.runFor(180); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'resolved');
  expect(h.errors).toEqual([]);
});
test('the scene lunges at the speed it is given', async ({ page }) => {
  await mountSpellScene(page);
  const frame = spellFrame({ kind: 'strike', struck: ['4'], effects: [{ creature: '4', tone: 'harm', text: 'Damage 7', wound: false }],
    visual: { family: 'physical', motif: 'impact', delivery: 'melee' }, recipients: ['4'], contact: ['4'], changes: [] });
  const travelled = async rate => {
    await presentSpell(page, frame, 'decision', false, rate); await presentSpell(page, frame, 'windup', false, rate);
    // 430 ms is past the whole 2x lunge (120 ms draw, 300 ms strike) and early in the 1x strike (240 ms, then 600 ms).
    await page.clock.runFor(430);
    const position = await actorPosition(page); return Math.abs(position.x - position.homeX);
  };
  const atOne = await travelled(1), atTwo = await travelled(2);
  expect(atTwo).toBeGreaterThan(atOne * 3);
});

async function soundOn(page) {
  await page.locator('#settings').click(); await page.locator('#sound').check();
  await expect(page.locator('#sound')).toBeChecked();
  await page.getByRole('button', { name: 'Close settings' }).click();
}
const probe = page => page.evaluate(() => window.audioProbe);
async function sounding(page, h, sequence) {
  // A second result behind it, so Skip all is offered while the first one sounds.
  await h.publish([entry(sequence), entry(sequence + 1)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup');
  await page.clock.runFor(860); await expect.poll(() => probe(page).then(one => one.starts)).toBe(1);
}
test('no audio context exists before the player turns sound on', async ({ page }) => {
  await probeAudio(page); const h = await mount(page);
  await h.publish([entry(10)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup'); await stages(page);
  expect(await probe(page)).toEqual({ contexts: 0, starts: 0, stops: 0 }); expect(h.errors).toEqual([]);
});
test('one confirmed impact sounds once, however often it is polled', async ({ page }) => {
  // Three seconds of clock on a desktop canvas rendered in software: 12s on a laptop, over twice that on a CI runner.
  test.setTimeout(60000);
  await probeAudio(page); const h = await mount(page); await soundOn(page);
  await sounding(page, h, 12);
  await h.publish([entry(12)]); await page.clock.runFor(3000);
  expect((await probe(page)).starts).toBe(1); expect(h.errors).toEqual([]);
});
test('skipping during the impact cuts its tone', async ({ page }) => {
  await probeAudio(page); const h = await mount(page); await soundOn(page);
  await sounding(page, h, 12);
  await page.locator('#playback-skip').click();
  expect((await probe(page)).stops).toBeGreaterThan(0); expect(h.errors).toEqual([]);
});
test('a hidden page cuts the tone that was playing', async ({ page }) => {
  await probeAudio(page); const h = await mount(page); await soundOn(page);
  await sounding(page, h, 12);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  expect((await probe(page)).stops).toBeGreaterThan(0); expect(h.errors).toEqual([]);
});
test('a seat revoked while sound is being turned on leaves it off', async ({ page }) => {
  await probeAudio(page, { holdResume: true }); const h = await mount(page);
  await page.locator('#settings').click(); await page.locator('#sound').check();
  await page.getByRole('button', { name: 'Close settings' }).click();
  h.state.status = 403; await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('.creature')).toHaveCount(0);
  await page.evaluate(() => window.releaseAudio());
  await expect(page.locator('#sound')).not.toBeChecked(); expect(h.errors).toEqual([]);
});
test('turning sound off keeps the next impact silent', async ({ page }) => {
  await probeAudio(page); const h = await mount(page); await soundOn(page);
  await page.locator('#settings').click(); await page.locator('#sound').uncheck();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await h.publish([entry(13)]); await expect(page.locator('#battle')).toHaveAttribute('data-playback', 'windup'); await stages(page);
  expect((await probe(page)).starts).toBe(0); expect(h.errors).toEqual([]);
});

// The owner itself, against a context the test controls.
async function owner(page) { await page.goto('/table/battle.html'); await audioModule(page); }
// var, not let: a direct eval's let and const stay inside the eval, and the test needs them after it.
const fakeContext = `
  var resume = () => {}; var counts = { starts: 0, stops: 0, releases: 0, resumes: 0 };
  var envelope = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  var context = { state: 'running', currentTime: 0, destination: {},
    resume: () => { counts.resumes++; return new Promise(done => { resume = done; }); },
    createOscillator: () => ({ frequency: envelope, connect() {}, disconnect() { counts.releases++; }, start() { counts.starts++; }, stop() { counts.stops++; }, onended: null }),
    createGain: () => ({ gain: envelope, connect() {}, disconnect() { counts.releases++; } }) };`;
test('muting while a resume is pending keeps sound off when it lands', async ({ page }) => {
  await owner(page);
  expect(await page.evaluate(async source => { eval(source); const audio = new window.TestBattleAudio(() => context);
    const pending = audio.enable(true); audio.stop(); resume(); return await pending; }, fakeContext)).toBe(false);
});
test('an animation cancelled while a resume is pending does not turn sound off', async ({ page }) => {
  await owner(page);
  expect(await page.evaluate(async source => { eval(source); const audio = new window.TestBattleAudio(() => context);
    const pending = audio.enable(true); audio.silence(); resume(); return await pending; }, fakeContext)).toBe(true);
});
test('a new tone releases the one before it, so one voice at most is alive', async ({ page }) => {
  await owner(page);
  expect(await page.evaluate(async source => { eval(source); const audio = new window.TestBattleAudio(() => context);
    context.resume = async () => {}; await audio.enable(true);
    audio.play({ family: 'necromantic', motif: 'spirits', delivery: 'cast' }); audio.play(); audio.stop(); return counts; }, fakeContext))
    .toMatchObject({ starts: 2, stops: 4, releases: 4 });
});
test('a context the platform suspended is asked back on the next impact instead of staying silent', async ({ page }) => {
  await owner(page);
  expect(await page.evaluate(async source => { eval(source); const audio = new window.TestBattleAudio(() => context);
    context.resume = async () => { counts.resumes++; }; await audio.enable(true);
    context.state = 'suspended'; audio.play(); return counts; }, fakeContext)).toMatchObject({ starts: 0, resumes: 2 });
});
test('unavailable audio leaves sound off and throws nothing', async ({ page }) => {
  await owner(page);
  expect(await page.evaluate(() => new window.TestBattleAudio(() => { throw new Error('unavailable'); }).enable(true))).toBe(false);
});

const wardFrame = () => spellFrame({ kind: 'pulse', struck: [], effects: [{ creature: '2', tone: 'condition', text: 'Confirmed ward', wound: false }],
  visual: { family: 'necromantic', motif: 'bones', delivery: 'cast' }, recipients: ['2'], contact: ['2'], changes: [] });
const effectState = page => page.evaluate(() => window.artScene.children.list.filter(one => one.name === 'spell-vfx').map(one => ({ x: one.x, y: one.y, scale: one.scaleX })));
test('a ward rises and grows into place', async ({ page }, info) => {
  await mountSpellScene(page); const frame = wardFrame();
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'impact');
  const initial = await effectState(page); await page.clock.runFor(120); const settled = await effectState(page);
  expect(settled[0].y).toBeLessThan(initial[0].y); expect(settled[0].scale).toBeGreaterThan(initial[0].scale);
  await page.screenshot({ path: info.outputPath('art6-ward.png') });
});
test('an arc stays pinned to its endpoints while it lands', async ({ page }) => {
  await mountSpellScene(page);
  const frame = spellFrame({ kind: 'strike', struck: ['4'], effects: [{ creature: '4', tone: 'harm', text: 'Damage 5', wound: false }],
    visual: { family: 'elemental', motif: 'arc', delivery: 'cast' }, recipients: ['4'], contact: ['4'], changes: [] });
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'impact');
  const initial = await effectState(page); await page.clock.runFor(50); const landing = await effectState(page);
  expect(initial[0].scale).toBe(1); expect(landing[0].scale).toBe(1);
  expect(landing[0].x).toBe(initial[0].x); expect(landing[0].y).toBe(initial[0].y);
});
test('returning to a decision clears the effects', async ({ page }) => {
  await mountSpellScene(page); const frame = wardFrame();
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'impact');
  await presentSpell(page, frame, 'decision'); expect(await renderedEffects(page)).toEqual([]);
});
test('reduced motion shows the result with no effect drawn', async ({ page }) => {
  await mountSpellScene(page); const frame = wardFrame();
  await presentSpell(page, frame, 'decision'); await presentSpell(page, frame, 'impact', true);
  expect(await renderedEffects(page)).toEqual([]);
});
test('a page opened again plays the opponent\'s actions it missed before the player\'s own turn', async ({ page }) => {
  test.setTimeout(60000);
  const h = await mount(page);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('downfall.battle.seen.v1'))).toContain('"sequence":9');
  // The page is closed while the opponent plays its slot; it is now this seat's turn.
  h.state.view = { ...h.state.view, feed: [entry(10, { actor: 4, targets: [1] })], feedNext: 11, waitingAsked: 6 };
  await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '10');
  await expect(page.locator('#reading-kind')).toContainText("Opponent's action"); await expect(page.locator('#combat-dialog')).toBeHidden();
  await stages(page, [WINDUP_MS, IMPACT_MS]); await expect(page.locator('#playback-next')).toHaveText('OK');
  await page.locator('#playback-next').click();
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', ''); await expect(page.locator('#combat-dialog')).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('downfall.battle.seen.v1'))).toContain('"sequence":10');
  // Opened again with nothing new, the board is as it is.
  await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#combat-dialog')).toBeVisible(); await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '');
  expect(h.errors).toEqual([]);
});
