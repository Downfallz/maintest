import { test, expect } from '@playwright/test';
import { openSpells } from './battle-spells-fixture.js';
import { returningBattlePlayer } from './battle-help-fixture.js';
import { fitsViewport, fitsBattlefield } from './fit.js';
import { decided } from './decision.js';
test.beforeEach(returningBattlePlayer);
const legal = { candidates: [4, 5, 6], minTargets: 1, maxTargets: 2 };
const ids = ['spell-0', 'spell-1', 'spell-2', 'unknown-spell'];
const creature = id => ({ id, name: `Creature ${id}`, health: 20, maxHealth: 20, energy: 3, isAlive: true, conditions: [], knownSpells: ids });
async function mount(page, kind = 'Action') {
  const state = { writes: [], shown: [], reads: 0, errors: [], seatStatus: 200, view: {
    waitingFor: kind, waitingAsked: 21, waitingCreature: 1, feed: [], feedNext: 0,
    board: { slot: 'Player1', roundNumber: 9, phase: 'Combat', subPhase: kind, allies: [1, 2, 3].map(creature), enemies: [4, 5, 6].map(creature),
      timeline: [{ creature: 1, owner: 'Player1', speed: 'Standard' }, { creature: 2, owner: 'Player1', speed: 'Quick' }] },
    options: { intent: { creatures: [{ creature: 1, castableSpells: ids.filter(id => !['spell-1', 'spell-2'].includes(id)), unaffordableSpells: ['spell-2'] }] },
      action: { actor: 1, spells: ids.filter(id => id !== 'spell-1').map(spell => ({ spell, legalTargets: legal })) } },
    guidance: [{ spell: 'spell-0', cost: 2, energyAfterCost: 1, standardCriticalChance: .25, quickCriticalChance: 0, targets: [4, 5, 6].map(target => ({ target, plain: [{ kind: 'DamageOutcome', amount: 3 }], critical: [{ kind: 'DamageOutcome', amount: 6 }] })), casterEffects: [{ kind: 'HealOutcome', amount: 2, onCaster: true }] }, { spell: 'spell-1', unavailableReason: 'Cannot use while stunned' }, { spell: 'spell-2', energyAfterCost: -4, chosenSpeed: 'Standard', standardCriticalChance: .35 }] } };
  const cards = ids.slice(0, -1).map((id, index) => ({ id, name: index === 0 ? 'Host Strike' : `The exceptionally long ${['bone strike', 'protective ward', 'ritual of recovery'][index % 3]} ${index}`,
    type: ['Offensive', 'Defensive', 'Passive'][index % 3], creatureClass: ['Brawler', 'Scoundrel', 'Sorcerer'][index % 3],
    cost: index === 0 ? 0 : index === 2 ? 7 : 2, critical: index % 2 ? '20%' : '0%', criticalThreshold: index % 2 ? 17 : null, targeting: 'One creature in the host offer',
    effects: ['A detailed effect that remains readable in the full reference.'], casterEffects: ['A separate effect on the caster.'], criticalNote: 'Critical note from the served catalogue.' }));
  page.on('pageerror', error => state.errors.push(error.message));
  // The host's change notice, so a test refreshes the seat now instead of waiting out the 5 s poll.
  await page.addInitScript(() => {
    localStorage.setItem('downfall.table.seats', JSON.stringify({ player1: 'seat' }));
    const original = window.fetch;
    window.fetch = (url, options) => String(url).endsWith('/events') ? Promise.resolve(new Response(new ReadableStream({ start(controller) {
      // A host says it is still there every twenty seconds (ADR 0119): without it the page takes a quiet stream for a
      // dropped one after 45 seconds (ADR 0164) and opens another, and a long test would notify the closed one.
      const alive = setInterval(() => { try { controller.enqueue(new TextEncoder().encode(': keep-alive\n\n')); } catch { clearInterval(alive); } }, 20000);
      window.notifyBattle = () => controller.enqueue(new TextEncoder().encode('event: changed\ndata: 1\n\n'));
    } }), { headers: { 'Content-Type': 'text/event-stream' } })) : original(url, options);
  });
  await page.route('**/api/**', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname === '/api/lobby/resume') return route.fulfill({ json: { tables: [{ table: { id: 'spellbook', format: '3v3' }, seats: [{ seat: 'player1', token: 'seat' }] }] } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards } });
    if (url.pathname.endsWith('/events')) return route.fulfill({ contentType: 'text/event-stream', body: 'event: ready\ndata: 0\n\n' });
    if (url.pathname.endsWith('/decision')) { state.writes.push(decided(request)); state.view.waitingFor = null; return route.fulfill({ status: 204 }); }
    if (url.pathname === '/api/seat/player1') {
      state.reads++;
      if (url.searchParams.has('shown')) state.shown.push(Number(url.searchParams.get('shown')));
      return route.fulfill({ status: state.seatStatus, json: state.view });
    }
    return route.fulfill({ status: 500 });
  });
  await page.goto('/table/battle.html'); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#loading')).toBeHidden(); await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live'); await openSpells(page); return state;
}
const notify = page => page.evaluate(() => window.notifyBattle());
const target = (page, id) => page.locator(`.creature[data-creature="${id}"]`);
const preview = page => page.locator('#combat-preview');
const choose = page => page.locator('[data-spell="spell-0"]').click();
test('selected effects and cost stay beside a fixed explicit confirmation', async ({ page }, info) => {
  // Two layout checks, a full-page picture and a whole target selection: 12 to 13 s on an idle desktop, past 30 on
  // a loaded runner, as the heaviest journeys elsewhere are given.
  test.setTimeout(60000);
  const h = await mount(page); await choose(page);
  // The caster carries the acting halo, without a word: the scene lights the creature whose slot it is.
  await expect(page.locator('#battle')).toHaveAttribute('data-halo', '1');
  // Every figure stands above its caption: the name hangs under the feet, not over the body.
  const lift = await page.evaluate(() => [...document.querySelectorAll('#actor-layer .creature')].map(node => node.offsetHeight - node.querySelector('.caption').offsetHeight));
  expect(lift.every(height => height > 40)).toBe(true);
  await expect(preview(page)).toContainText('2 energy → 1 left');
  await expect(preview(page)).not.toContainText('Damage 3');
  await expect(target(page, 1)).toHaveAttribute('data-target-state', 'unavailable');
  await expect(target(page, 1)).toHaveCSS('opacity', '1');
  await expect(target(page, 1).locator('.caption')).toHaveCSS('opacity', '1');
  await expect(target(page, 4)).toContainText('+ Target');
  await expect(page.locator('#playback-pacing')).toBeHidden();
  const box = await page.locator('#combat-confirm').boundingBox();
  await target(page, 4).click();
  // The estimate is the spell card's design: the target's chips, plain and on a crit, and the caster's once.
  const estimate = preview(page).locator('.target-estimate').first();
  await expect(estimate.locator('.target-name')).toHaveText('Creature 4');
  await expect(estimate.locator('.preview-chips').first().locator('.effect-chip[data-kind="damage"]')).toContainText('Damage 3');
  await expect(estimate.locator('.target-crit .effect-chip[data-kind="damage"]')).toContainText('Damage 6');
  await expect(preview(page).locator('.spell-chip-crit')).toContainText('25%');
  // The estimate says the chance as a percent and speaks of no die or roll (ADR 0208).
  await expect(preview(page)).not.toContainText(/d20|\broll|\bdic?e\b/i);
  await expect(preview(page).locator('.target-caster .effect-chip[data-kind="heal"]')).toContainText('Heal 2');
  await target(page, 5).click(); await expect(target(page, 6)).toContainText('Selection full');
  await expect(target(page, 6)).toBeDisabled(); await expect(target(page, 4)).toContainText('✓ Selected');
  expect(await page.locator('#combat-confirm').boundingBox()).toEqual(box);
  await fitsViewport(page, '.creature, #combat-confirm, #combat-back, #combat-cancel'); await fitsBattlefield(page);
  await page.screenshot({ path: info.outputPath('au10-target-preview.png') });
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
  await page.locator('#combat-confirm').click();
  await expect.poll(() => h.writes).toEqual([{ kind: 'Action', creature: 1, spell: 'spell-0', targets: [4, 5], asked: 21 }]);
  await expect(page.locator('#playback-pacing')).toBeHidden();
});
test('a lasting condition shows how long it lasts on its chip, a ticking one per round too', async ({ page }) => {
  const h = await mount(page);
  h.view.guidance[0].targets = [4, 5, 6].map(target => ({ target, critical: [],
    plain: [{ kind: 'ConditionOutcome', effect: { kind: 'InitiativeDebuff', amount: 3, duration: { rounds: 2 } } },
      { kind: 'ConditionOutcome', effect: { kind: 'Bleed', amountPerRound: 2, duration: { rounds: 3 } } }] }));
  await notify(page); await choose(page); await target(page, 4).click();
  const lasting = preview(page).locator('.target-estimate').first().locator('.chip-lasting');
  await expect(lasting).toHaveText(['2 rds', '/ rd · 3 rds']); await expect(lasting.first()).toBeVisible();
  await expect(preview(page).locator('.target-estimate').first()).toContainText('Initiative Debuff 3 · 2 rounds');
  expect(h.writes).toEqual([]);
});
test('a stunned legal target keeps its stun visible and spoken while targets are chosen', async ({ page }) => {
  const h = await mount(page); h.view.board.enemies[1].isStunned = true; await notify(page);
  await expect(target(page, 5)).toContainText('STUNNED'); await choose(page);
  await expect(target(page, 5).locator('.creature-tag')).toHaveText('+ Stunned');
  await expect(target(page, 5)).toHaveAccessibleName(/Stunned\. Select a target\.$/);
  await expect(target(page, 4).locator('.creature-tag')).toHaveText('+ Target');
  // The pill stands just over its name, not over the figure's head (#1087's review).
  const gap = await target(page, 4).evaluate(node => node.querySelector('.caption').getBoundingClientRect().top - node.querySelector('.creature-tag').getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(0); expect(gap).toBeLessThan(12);
  await target(page, 5).click(); await expect(target(page, 5).locator('.creature-tag')).toHaveText('✓ Stunned');
  await expect(target(page, 5)).toHaveAttribute('data-target-state', 'selected');
  await fitsBattlefield(page); expect(h.writes).toEqual([]);
});
test('same-question changes replace cost, remove dead targets and erase missing guidance', async ({ page }) => {
  const h = await mount(page); await choose(page); await target(page, 4).click();
  h.view.guidance[0].energyAfterCost = 0; h.view.options.action.spells[0].legalTargets = { candidates: [5, 6], minTargets: 1, maxTargets: 2 };
  h.view.board.enemies[0].isAlive = false; await notify(page);
  await expect(preview(page)).toContainText('2 energy → 0 left'); await expect(page.locator('#combat-confirm')).toBeDisabled();
  await expect(preview(page)).not.toContainText('Damage 3'); await expect(target(page, 4)).toBeDisabled();
  h.view.guidance = []; await notify(page); await expect(preview(page)).toContainText('Preview unavailable for this question');
  await expect(preview(page)).not.toContainText(' left'); expect(h.writes).toEqual([]);
});
test('hidden intent displays its host cost without binding or revealing targets', async ({ page }) => {
  const h = await mount(page, 'Intent'); await choose(page);
  await expect(page.locator('#intent-preview')).toContainText('2 energy → 1 left');
  await expect(page.locator('#intent-preview')).toContainText('Targets are chosen when this hidden spell resolves');
  await expect(page.locator('#intent-preview')).not.toContainText('Damage 3');
  await fitsViewport(page, '#combat-declare, #combat-dialog-close'); expect(h.writes).toEqual([]);
  await page.locator('#combat-declare').click(); await expect.poll(() => h.writes).toEqual([{ kind: 'Intent', creature: 1, spell: 'spell-0', asked: 21 }]);
});
test('revoking access clears target estimates rather than leaving private text in the dock', async ({ page }) => {
  const h = await mount(page); await choose(page); await target(page, 4).click();
  h.seatStatus = 403; await notify(page); await expect(preview(page)).toBeHidden(); await expect(preview(page)).toBeEmpty(); expect(h.writes).toEqual([]);
});
test('short portrait, landscape and enlarged preview text preserve touch targets and confirmation', async ({ page }) => {
  await mount(page); await choose(page); await target(page, 4).click();
  for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport); await fitsViewport(page, '.creature, #combat-confirm, #combat-back, #combat-cancel'); await fitsBattlefield(page);
    expect(await preview(page).evaluate(node => node.clientHeight)).toBeGreaterThan(40);
  }
  await page.addStyleTag({ content: '.target-preview, .target-preview * { font-size: 24px !important; }' });
  await fitsViewport(page, '.creature, #combat-confirm, #combat-back, #combat-cancel'); await fitsBattlefield(page);
  await preview(page).focus(); await page.keyboard.press('End');
  await expect.poll(() => preview(page).evaluate(node => node.scrollTop)).toBeGreaterThan(0);
});
// Held sideways the targets dock is 108 px (#1391): at 568 by 320 the frame is the short landscape one, not a phone's
// upright rows, and the estimate's prompt to pick leaves the sight, kept for a screen reader; the heading's count and
// each target's pill say it. Upright it stays in view.
test('held sideways the targets dock keeps the field, and the prompt to pick is out of sight but still spoken', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  await mount(page); await choose(page);
  const note = page.locator('#combat-preview .target-note[data-asks="true"]');
  await expect(note).toHaveText('Select a legal target to preview its effects.');
  for (const [width, height] of [[568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.locator('#battle').evaluate(node => getComputedStyle(node).gridTemplateRows.split(' ').at(-1))).toBe('108px');
    expect(await note.evaluate(node => node.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    await expect(note).toHaveCount(1);
    await fitsViewport(page, '.creature, #combat-confirm'); await fitsBattlefield(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => note.evaluate(node => node.getBoundingClientRect().width)).toBeGreaterThan(100);
});
// Held sideways (and on a short upright phone) the top row of targets reaches the field's top, and its names lay under `OPPONENT · MEDIUM` at 568 by
// 320 (#1409): the opponent's label gives way while targets are chosen, as it does to the upkeep's chips, and comes
// back once the cast is left. Hidden by visibility, so nothing around it moves.
test('held sideways the opponent label gives way while targets are chosen', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  await mount(page);
  const label = page.locator('#enemy-label');
  const seen = () => label.evaluate(node => getComputedStyle(node).display !== 'none' && getComputedStyle(node).visibility !== 'hidden');
  await page.setViewportSize({ width: 568, height: 320 });
  await expect.poll(seen).toBe(true);
  await choose(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-combat', 'targets');
  for (const [width, height] of [[568, 320], [844, 390], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(seen).toBe(false);
    expect(await label.evaluate(node => getComputedStyle(node).display)).not.toBe('none');
  }
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator('#combat-back').click();
  await expect(page.locator('#battle')).toHaveAttribute('data-combat', 'spells');
  await expect.poll(seen).toBe(true);
});
// Held sideways at 568 by 320 the field is 122 px tall, and its two rows of names stand 25 px apart: a pill over a name
// had no room. The top row's pills stood above the field, on the order row, and Creature 2's lay on Creature 3's name
// (`…ature 3`, #1418). Each target's mark (+ to choose, ✓ chosen), on its own pill or on its name, stays inside the
// field and off every other name. A badge row more (a stun's star, a defense) still lifts a name: the brief's
// "The defense on its own row".
test('held sideways at 568 every target keeps its mark inside the field and off the names', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  const h = await mount(page);
  for (const spell of h.view.options.action.spells) spell.legalTargets = { candidates: [1, 2, 3, 4, 5, 6], minTargets: 1, maxTargets: 2 };
  await notify(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await choose(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-combat', 'targets');
  await target(page, 4).click();
  await expect(target(page, 4)).toHaveAttribute('data-target-state', 'selected');
  const read = () => page.evaluate(() => {
    const box = node => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    const shown = node => getComputedStyle(node).display !== 'none' && getComputedStyle(node).visibility !== 'hidden' && node.textContent.trim() !== '';
    const names = [...document.querySelectorAll('#actor-layer .creature')].map(node => {
      const range = document.createRange(); range.selectNodeContents(node.querySelector('.creature-name'));
      return { id: node.dataset.creature, ...box(range) };
    });
    return { field: box(document.querySelector('#phaser-mount canvas')), creatures: [...document.querySelectorAll('#actor-layer .creature[data-target-state]')].map(node => {
      const tag = node.querySelector('.creature-tag'), name = node.querySelector('.creature-name'), onTag = shown(tag);
      // The mark's carrier: the pill when it is drawn, the name when the name is the pill.
      const mark = (onTag ? tag.textContent : getComputedStyle(name, '::before').content).replace(/^"|"$/g, '').trim()[0] ?? '';
      return { id: node.dataset.creature, state: node.dataset.targetState, mark, pill: box(onTag ? tag : name), onTag };
    }), names };
  });
  await expect.poll(async () => {
    const { field, creatures, names } = await read();
    const lies = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const outside = one => one.pill.top < field.top - 1 || one.pill.bottom > field.bottom + 1 || one.pill.left < field.left - 1 || one.pill.right > field.right + 1;
    return creatures.filter(one => one.state === 'legal' || one.state === 'selected').flatMap(one => [
      ...(one.state === 'legal' && one.mark !== '+' ? [`${one.id} shows no +`] : []),
      ...(one.state === 'selected' && one.mark !== '✓' ? [`${one.id} shows no ✓`] : []),
      ...(outside(one) ? [`${one.id}'s mark leaves the field`] : []),
      ...names.filter(name => name.id !== one.id && lies(one.pill, name)).map(name => `${one.id}'s mark lies on ${name.id}'s name`),
    ]);
  }).toEqual([]);
});
// Held sideways at 568 by 320 a caption is 52 px wide. With initiative, a defense and a stun, its badges ran about 24 px
// past each side of it on the back row and the flank, and wrapped to three rows on the front, lifting the name (#1429).
// In this frame the chips are smaller: the badges fit in the caption on one row, off every other creature's name, stats
// and badges, measured in CI's font (DejaVu Sans, #1423). The same measure holds outside targets (#1459: on
// `second-round` a stun's star wrapped under the initiative and lifted the name), and with two conditions, which ran
// past 52 px even in the targets frame. A three-digit initiative (a base of 5 today) needs about 58 px: it keeps one
// row inside the field, clear of every neighbour: a caption's stats already run past its sides (#1410), and it is
// not held to the caption (#1461).
const sideways = (page, count, caption = true) => page.evaluate(([count, inside]) => {
  // A name's block is as wide as its column outside targets: what it draws there is its text. While targets are chosen
  // the name is its pill, drawn to its box.
  const box = node => {
    if (!node.matches('.creature-name') || node.closest('#battle[data-combat="targets"]')) return node.getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect();
  };
  const lies = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const drawn = node => node.getBoundingClientRect().width > 0 && getComputedStyle(node).display !== 'none';
  const creatures = [...document.querySelectorAll('#actor-layer .creature')];
  const parts = node => [...node.querySelectorAll('.creature-name, .creature-init, .creature-defense, .creature-conditions .cue, .stat')].filter(drawn);
  return creatures.flatMap(node => {
    const caption = box(inside ? node.querySelector('.caption') : document.querySelector('#actor-layer')), id = node.dataset.creature;
    const badges = [...node.querySelectorAll('.creature-init, .creature-defense, .creature-conditions .cue')].filter(drawn);
    // One row: initiative, defense and the conditions' group share a horizontal line (two conditions may stack in it).
    const row = [...node.querySelector('.creature-badges').children].filter(drawn);
    const oneRow = Math.max(...row.map(badge => box(badge).top)) < Math.min(...row.map(badge => box(badge).bottom)) - 1;
    return [
      ...(badges.length < count ? [`${id} draws ${badges.length} badges`] : []),
      ...(oneRow ? [] : [`${id}'s badges wrap`]),
      ...badges.filter(badge => box(badge).left < caption.left - 1 || box(badge).right > caption.right + 1).map(badge => `${id}'s ${badge.className} leaves its caption`),
      ...badges.flatMap(badge => creatures.filter(other => other !== node).flatMap(other => parts(other).filter(part => lies(box(badge), box(part)))
        .map(part => `${id}'s ${badge.className} lies on ${other.dataset.creature}'s ${part.className}`))),
    ];
  });
}, [count, caption]);
const dejaVu = page => page.addStyleTag({ content: '#actor-layer .creature :is(.creature-name, .creature-init, .creature-defense, .stat) { font-family: "DejaVu Sans" !important; }' });
async function heldSideways(page, badges, { targets = true } = {}) {
  const h = await mount(page);
  for (const spell of h.view.options.action.spells) spell.legalTargets = { candidates: [1, 2, 3, 4, 5, 6], minTargets: 1, maxTargets: 2 };
  for (const one of [...h.view.board.allies, ...h.view.board.enemies]) Object.assign(one, badges);
  // Outside targets: the opponent's turn, the field alone, as on the walk's `second-round`.
  if (!targets) h.view.waitingFor = null;
  await notify(page);
  await page.setViewportSize({ width: 568, height: 320 });
  if (targets) { await choose(page); await expect(page.locator('#battle')).toHaveAttribute('data-combat', 'targets'); }
  else await expect(page.locator('#battle')).not.toHaveAttribute('data-combat', 'targets');
  await dejaVu(page);
  return h;
}
const stunned = { currentInitiative: 12, totalDefense: 13, isStunned: true };
const loaded = { ...stunned, conditions: [{ effect: { kind: 'Bleed', amountPerRound: 2 }, remainingRounds: 2 }] };
const swift = { ...loaded, currentInitiative: 104 };
test('held sideways at 568 initiative, defense and a stun fit in each target\'s caption', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  await heldSideways(page, stunned);
  await expect.poll(() => sideways(page, 3)).toEqual([]);
});
test('held sideways at 568 a defense and two conditions fit in each target\'s caption, a three-digit initiative in the field', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  const h = await heldSideways(page, loaded);
  await expect.poll(() => sideways(page, 4)).toEqual([]);
  for (const one of [...h.view.board.allies, ...h.view.board.enemies]) Object.assign(one, swift);
  await notify(page); await expect(target(page, 4).locator('.creature-init')).toHaveText('104');
  await expect.poll(() => sideways(page, 4, false)).toEqual([]);
});
test('held sideways at 568 outside targets initiative, defense and a stun fit in each caption', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  await heldSideways(page, stunned, { targets: false });
  await expect.poll(() => sideways(page, 3)).toEqual([]);
  // The same chips as in the targets frame, so a badge reads the same from one screen to the next.
  await expect(target(page, 4).locator('.creature-init')).toHaveCSS('border-top-width', '0px');
});
test('held sideways at 568 outside targets two conditions fit too, a three-digit initiative in the field', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  const h = await heldSideways(page, loaded, { targets: false });
  await expect.poll(() => sideways(page, 4)).toEqual([]);
  for (const one of [...h.view.board.allies, ...h.view.board.enemies]) Object.assign(one, swift);
  await notify(page); await expect(target(page, 4).locator('.creature-init')).toHaveText('104');
  await expect.poll(() => sideways(page, 4, false)).toEqual([]);
});
// Upright at 320 the target's tag is 11 px, the pages' floor, and its words fit whole in CI's font: `+ Select target` was
// cut there (`111/103`, #1436). The spoken label keeps the full sentence.
test('upright at 320 a target\'s tag fits whole at 11 px, off the other names and stats', async ({ page }, info) => {
  test.skip(info.project.name !== 'small-phone', 'The sizes are set here: one project reads them.');
  const h = await mount(page);
  for (const spell of h.view.options.action.spells) spell.legalTargets = { candidates: [1, 2, 3, 4, 5, 6], minTargets: 1, maxTargets: 1 };
  await notify(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await choose(page);
  await page.addStyleTag({ content: '#actor-layer .creature :is(.creature-tag, .creature-name, .stat) { font-family: "DejaVu Sans" !important; }' });
  await expect(target(page, 4)).toHaveAccessibleName(/Select a target\.$/);
  const read = () => page.evaluate(() => {
    const box = node => node.getBoundingClientRect();
    const lies = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const creatures = [...document.querySelectorAll('#actor-layer .creature')];
    return creatures.flatMap(node => {
      const tag = node.querySelector('.creature-tag'), id = node.dataset.creature;
      if (getComputedStyle(tag).display === 'none' || !tag.textContent) return [];
      return [
        ...(parseFloat(getComputedStyle(tag).fontSize) < 11 ? [`${id}'s tag is ${getComputedStyle(tag).fontSize}`] : []),
        ...(tag.scrollWidth > tag.clientWidth ? [`${id}'s \`${tag.textContent}\` is cut (${tag.scrollWidth}/${tag.clientWidth})`] : []),
        ...creatures.filter(other => other !== node).flatMap(other => [...other.querySelectorAll('.creature-name, .stat')].filter(part => box(part).width > 0 && lies(box(tag), box(part)))
          .map(part => `${id}'s tag lies on ${other.dataset.creature}'s ${part.className}`)),
      ];
    });
  });
  await expect.poll(read).toEqual([]);
  // A single-target spell with a pick made: the other targets offer a change, in words as short.
  await target(page, 4).click(); await expect(target(page, 4)).toHaveAttribute('data-target-state', 'selected');
  await expect.poll(read).toEqual([]);
});
test('an interrupted connection stays visible beside the estimate and prevents confirmation until refreshed', async ({ page }) => {
  const h = await mount(page); await choose(page); await target(page, 4).click();
  h.seatStatus = 503; await notify(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'stale');
  await expect(page.locator('#connection')).toBeVisible();
  await expect(page.locator('#connection')).toContainText('Connection interrupted');
  await expect(page.locator('#combat-confirm')).toBeDisabled(); expect(h.writes).toEqual([]);
  h.seatStatus = 200; h.view.guidance[0].energyAfterCost = 0; await notify(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live');
  await expect(preview(page)).toContainText('2 energy → 0 left');
  await expect(page.locator('#combat-confirm')).toBeEnabled(); expect(h.writes).toEqual([]);
});
// The estimate beside the target heading is titled with the spell, so the heading shows only the caster there, from
// 620 px; a phone stacks them and keeps both (#1320). A screen reader hears the heading whole at every width.
test('the spell is named once while targets are chosen from 620 px, and a phone keeps it in the heading', async ({ page }, info) => {
  const h = await mount(page); await choose(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-combat', 'targets');
  await expect(preview(page).locator('.spell-card-name')).toHaveText('Host Strike');
  const title = page.locator('#combat-title');
  const named = () => page.evaluate(() => {
    const visible = node => { const box = node.getBoundingClientRect(); return box.width > 1 && box.height > 1 && getComputedStyle(node).visibility !== 'hidden'; };
    const texts = [...document.querySelectorAll('#combat-targets *, #combat-preview *')].filter(node => node.children.length === 0 && visible(node)).map(node => node.textContent);
    return texts.filter(text => text.includes('Host Strike')).length;
  });
  // What the heading draws: its text, less a part clipped out of sight.
  const shown = () => title.evaluate(node => [...node.childNodes].filter(one => one.nodeType === 3 || one.getBoundingClientRect().width > 1).map(one => one.textContent).join('').trim());
  for (const width of info.project.name === 'desktop' ? [1440, 1280, 760, 700, 620, 619] : [info.project.name === 'phone' ? 390 : 320]) {
    await page.setViewportSize({ width, height: width < 620 ? 740 : 800 });
    // Beside: the estimate stands to the left of the heading, not over it.
    const beside = await page.evaluate(() => document.getElementById('combat-preview').getBoundingClientRect().right <= document.getElementById('combat-title').getBoundingClientRect().left);
    expect(beside).toBe(width >= 620);
    if (width >= 620) { await expect.poll(named).toBe(1); await expect.poll(shown).toBe('Creature 1'); }
    else { await expect.poll(named).toBe(2); await expect.poll(shown).toBe('Creature 1 · Host Strike'); }
    // Hidden from sight, never from a screen reader: the spell stays in the heading's text, laid out.
    expect(await page.evaluate(() => document.querySelector('#combat-title .combat-title-spell').getClientRects().length)).toBeGreaterThan(0);
  }
  expect(h.errors).toEqual([]);
});
