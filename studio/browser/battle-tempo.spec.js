import { test, expect } from '@playwright/test';
import { returningBattlePlayer } from './battle-help-fixture.js';
import { fitsViewport } from './fit.js';
import { decided, drawnFor } from './decision.js';
import { rowsBesideDetail, servePageArt } from './battle-spells-fixture.js';
test.beforeEach(returningBattlePlayer);
const creature = id => ({ id, name: `Creature ${id}`, health: 20, maxHealth: 20, energy: id + 2, isAlive: true, conditions: [], knownSpells: ['strike'], acquiredTiers: id === 1 ? ['brute'] : [] });
async function mount(page, ids = [1, 2, 3], { visual = null, art = true } = {}) {
  const state = { errors: [], writes: [], drawn: [], shown: [], refuse: null, lost: false, hold: null,
    view: { waitingFor: 'Speed', waitingAsked: 11, waitingCreature: ids[0], feed: [], feedNext: 0,
      board: { slot: 'Player1', phase: 'Planning', subPhase: 'Speed', roundNumber: 1, allies: ids.map(creature), enemies: [4, 5, 6].map(creature), timeline: [], speedChoices: [] },
      options: { speed: { missing: ids } }, guidance: [{ spell: 'strike', standardCriticalChance: .4 }] } };
  const accept = command => {
    state.view.board.speedChoices.push({ creature: command.creature, speed: command.speed });
    const next = ids.find(id => !state.view.board.speedChoices.some(one => one.creature === id));
    state.view.waitingAsked++; state.view.waitingCreature = next ?? null; state.view.waitingFor = next ? 'Speed' : null;
    if (!next) state.afterLast?.();
  };
  page.on('pageerror', error => state.errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('downfall.table.seats', JSON.stringify({ player1: 'seat' })));
  if (art) await servePageArt(page); else await page.route('**/page-art/*', route => route.fulfill({ status: 404, body: '' }));
  await page.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname === '/api/lobby/resume') return route.fulfill({ json: { tables: [{ table: { id: 'tempo', format: `${ids.length}v${ids.length}` }, seats: [{ seat: 'player1', token: 'seat' }] }] } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards: [{ id: 'strike', name: 'Strike', visual, cost: 2, critical: '10%', targeting: 'One enemy', effects: ['Recorded spell effect'], criticalNote: 'Recorded crit note.' }], packages: [{ id: 'brute', name: 'Brute', level: 1, spells: ['strike'] }] } });
    if (url.pathname.endsWith('/events')) return route.fulfill({ contentType: 'text/event-stream', body: 'event: ready\ndata: 0\n\n' });
    if (url.pathname.endsWith('/decision')) {
      const command = decided(request); state.writes.push(command); state.drawn.push(drawnFor(request));
      if (state.hold) await state.hold;
      if (state.refuse === command.creature) return route.fulfill({ status: 409, json: { message: 'Review this tempo.' } });
      accept(command);
      if (state.lost) { state.lost = false; return route.abort('failed'); }
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === '/api/seat/player1') {
      if (url.searchParams.has('shown')) state.shown.push(Number(url.searchParams.get('shown')));
      return route.fulfill({ json: state.view });
    }
    return route.fulfill({ status: 500 });
  });
  await page.goto('/table/battle.html'); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#loading')).toBeHidden(); await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live'); await openTempos(page);
  return state;
}
// The team's tempos open by themselves, docked beside the field (ADR 0150); a journey reaches them whether they
// opened, or were closed and wait behind the dock's button.
async function openTempos(page) {
  const dialog = page.locator('#planning-dialog'), button = page.locator('#planning-open');
  await expect.poll(async () => {
    if (await dialog.isVisible()) return true;
    if (await button.isVisible()) await button.click({ timeout: 1000 }).catch(() => {});
    return dialog.isVisible();
  }, { timeout: 15000 }).toBe(true);
}
async function fill(page, count) { for (let i = 0; i < count; i++) await page.locator('[data-speed="Standard"]').click(); }
for (const count of [1, 2, 3]) test(`${count} creature tabs keep an editable team draft and send once per asking`, async ({ page }, info) => {
  test.setTimeout(60000);
  const h = await mount(page, [1, 2, 3].slice(0, count));
  // The creature's spells are the spell choice's cards, their crit chip at Precision with the host's current chance.
  const strike = page.locator('.tempo-reference [data-reference-spell="strike"]');
  await expect(strike.locator('.spell-chip-crit')).toContainText('40%'); await expect(strike.locator('.spell-chip-crit small')).toHaveText('Precision · current');
  await expect(page.locator('#planning-dialog [data-spell]')).toHaveCount(0);
  await fill(page, count);
  if (count > 1) await expect(strike.locator('.spell-chip-crit small')).toHaveText('Precision · catalogue');
  await page.locator('[data-tempo-tab="1"]').click(); await page.locator('[data-speed="Quick"]').click();
  expect(h.writes).toEqual([]); await expect(page.locator('#planning-confirm')).toHaveText(`Confirm tempos · ${count}/${count}`);
  await fitsViewport(page, '#planning-confirm, #planning-close');
  if (count === 3) await page.screenshot({ path: info.outputPath('au5-team-tempos.png') });
  await page.locator('#planning-confirm').dblclick();
  await expect(page.locator('#planning-dialog')).toBeHidden();
  expect(h.writes).toEqual([1, 2, 3].slice(0, count).map((creature, index) => ({ kind: 'Speed', creature, speed: index ? 'Standard' : 'Quick', asked: 11 + index })));
  expect([...new Set(h.shown)]).toEqual([11, 12, 13].slice(0, count)); expect(h.errors).toEqual([]);
});
// The page says how long each asking was drawn before its tempo was sent (inventory question 3), which the host
// reads when it lost its own stamp of the moment it was shown.
test('each tempo sent says how long its asking was drawn before the tap', async ({ page }) => {
  const h = await mount(page, [1, 2]);
  await fill(page, 2);
  await page.locator('#planning-confirm').click();
  await expect.poll(() => h.drawn.length).toBe(2);
  for (const span of h.drawn) { expect(Number.isInteger(span)).toBe(true); expect(span).toBeGreaterThanOrEqual(0); }
  expect(h.errors).toEqual([]);
});
test('a refusal after one accepted creature leaves a reviewable draft and requires another confirmation', async ({ page }) => {
  const h = await mount(page); h.refuse = 2; await fill(page, 3); await page.locator('#planning-confirm').click();
  await expect(page.locator('#planning-dialog-error')).toHaveText('Review this tempo.');
  await expect(page.locator('.tempo-accepted')).toContainText('Creature 1: Precision');
  await expect(page.locator('[data-tempo-tab]')).toHaveCount(2); expect(h.writes.map(one => one.creature)).toEqual([1, 2]);
  h.refuse = null; await page.locator('[data-speed="Quick"]').click(); await page.locator('#planning-confirm').click();
  await expect(page.locator('#planning-dialog')).toBeHidden(); expect(h.writes.map(one => one.creature)).toEqual([1, 2, 2, 3]); expect(h.errors).toEqual([]);
});
test('a lost response after acceptance reconciles without resending the accepted creature', async ({ page }) => {
  const h = await mount(page); h.lost = true; await fill(page, 3); await page.locator('#planning-confirm').click();
  await expect(page.locator('#planning-dialog-error')).toContainText('may have arrived');
  await expect(page.locator('[data-tempo-tab]')).toHaveCount(2); await expect(page.locator('#planning-confirm')).toBeEnabled();
  expect(h.writes.map(one => one.creature)).toEqual([1]); await page.locator('#planning-confirm').click();
  await expect(page.locator('#planning-dialog')).toBeHidden(); expect(h.writes.map(one => one.creature)).toEqual([1, 2, 3]); expect(h.errors).toEqual([]);
});
test('backgrounding during a write clears the batch and reopening shows only authoritative remaining choices', async ({ page }) => {
  const h = await mount(page); let release; h.hold = new Promise(resolve => { release = resolve; });
  await fill(page, 3); await page.locator('#planning-confirm').click(); await expect.poll(() => h.writes.length).toBe(1);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  release(); await expect(page.locator('#planning-dialog')).toBeHidden();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await openTempos(page); await expect(page.locator('[data-tempo-tab]')).toHaveCount(2);
  await expect(page.locator('#planning-confirm')).toBeDisabled(); expect(h.writes.length).toBe(1); expect(h.errors).toEqual([]);
});
test('keyboard tabs and short landscapes keep the footer reachable without losing drafts to Help', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 }); const h = await mount(page);
  await page.locator('[data-tempo-tab="1"]').focus(); await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-tempo-tab="2"]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('[data-speed="Quick"]').click(); await page.locator('#help-open').click();
  await page.locator('#help-close').click(); await expect(page.locator('[data-tempo-tab="2"]')).toContainText('Instinct');
  await fitsViewport(page, '#planning-confirm, #planning-close'); expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
test('the team\'s tempos open by themselves, docked beside a field that stays in view, each tab wearing its tempo', async ({ page }, info) => {
  const h = await mount(page);
  const dialog = page.locator('#planning-dialog');
  await expect(dialog).toHaveAttribute('data-kind', 'Speed');
  expect(await dialog.evaluate(node => node.matches(':modal'))).toBe(false);
  await expect(page.locator('#planning-open')).toBeHidden();
  // The field gives up the room the sheet takes rather than sitting behind it.
  const [sheet, field] = await Promise.all([dialog.boundingBox(), page.locator('#battle-zone').boundingBox()]);
  const beside = sheet.x >= field.x + field.width - 1, below = sheet.y >= field.y + field.height - 1;
  expect(beside || below).toBe(true); expect(field.height).toBeGreaterThan(120);
  await expect(page.locator('#planning-choices [data-speed="Quick"]')).toBeFocused();
  await expect(page.locator('#planning-choices .actor-chip[data-kind="energy"]')).toHaveText('3 energy');
  await page.locator('[data-speed="Quick"]').click();
  await expect(page.locator('[data-tempo-tab="1"]')).toHaveAttribute('data-tempo', 'Quick');
  await expect(page.locator('[data-tempo-tab="1"] .tempo-tab-value')).toHaveText('⚡ Instinct');
  await expect(page.locator('[data-tempo-tab="2"] .tempo-tab-value')).toHaveText('Not chosen');
  await fitsViewport(page, '#planning-confirm, #planning-close, [data-speed]');
  await page.screenshot({ path: info.outputPath('tempo-docked.png') });
  // Escape closes the docked sheet and keeps the draft; the dock's button opens it again, not by itself.
  await page.keyboard.press('Escape'); await expect(dialog).toBeHidden(); await expect(page.locator('#planning-open')).toBeVisible();
  await page.locator('#planning-open').click(); await expect(page.locator('[data-tempo-tab="1"]')).toHaveAttribute('data-tempo', 'Quick');
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
test('confirming the last tempo leads to the turn order before the first spell choice of the creature acting first', async ({ page }) => {
  const h = await mount(page); h.afterLast = null;
  const slot = (id, speed) => ({ creature: id, owner: id < 4 ? 'Player1' : 'Player2', speed, initiative: 5 });
  // Once the last tempo is accepted the host builds the order, and the first question is this seat's.
  h.afterLast = () => Object.assign(h.view, { waitingFor: 'Action', waitingCreature: 1, waitingAsked: 20,
    board: { ...h.view.board, phase: 'Combat', subPhase: 'Activation', activationCursor: 0, timeline: [1, 4, 2, 5, 3, 6].map(id => slot(id, 'Standard')) },
    feed: [{ sequence: 7, event: { kind: 'TimelineBuilt', roundId: 1, timeline: { slots: [], rollOffs: [] } } }], feedNext: 8,
    options: { action: { creature: 1, spells: [{ spell: 'strike', legalTargets: { candidates: [4, 5, 6], minTargets: 1, maxTargets: 1 } }] } } });
  await fill(page, 3); await page.locator('#planning-confirm').click();
  await expect(page.locator('#order-continue')).toBeVisible(); await expect(page.locator('#combat-dialog')).toBeHidden();
  await page.locator('#order-continue').click(); await expect(page.locator('#combat-dialog')).toBeVisible();
  expect(h.errors).toEqual([]);
});
// Held sideways the tempos dock at the field's side, and the tag of the creature in hand reads on one line, centred
// on its figure and held inside the field where centring would cross its edge (#1390: `CHOOSING` / `TEMPO` lay on a
// health). An upright phone holds it inside too.
test('the tag of the creature in hand is one line inside the field, held sideways or upright', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  await mount(page);
  for (const [width, height] of [[844, 390], [568, 320], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'true');
    const tag = page.locator('#actor-layer [data-creature="1"] .creature-tag');
    await expect(tag).toHaveText('CHOOSING TEMPO');
    await expect.poll(() => page.evaluate(() => {
      const tag = document.querySelector('#actor-layer [data-creature="1"] .creature-tag').getBoundingClientRect();
      const field = document.querySelector('#phaser-mount canvas').getBoundingClientRect();
      return { line: tag.height < 20, inside: tag.left >= field.left && tag.right <= field.right };
    }), `at ${width} by ${height}`).toEqual({ line: true, inside: true });
  }
});
// From 760 px the Team tempos sheet docks under the round's bar, which keeps the whole width (#1363): it docked from the
// window's top and the bar's tools moved with the column each time it docked or left by itself.
test('on a wide screen the tempos dock under the round\'s bar, which keeps the whole width', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The wide frame is read on the desktop profile.');
  await page.setViewportSize({ width: 1280, height: 800 });
  await mount(page);
  await expect(page.locator('#planning-dialog')).toHaveAttribute('data-kind', 'Speed');
  await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'true');
  await expect.poll(() => page.evaluate(() => {
    const sheet = document.getElementById('planning-dialog').getBoundingClientRect(), bar = document.querySelector('#battle .hud-top').getBoundingClientRect();
    return { under: Math.round(sheet.top) === Math.round(bar.bottom), whole: Math.round(bar.width) === innerWidth };
  })).toEqual({ under: true, whole: true });
});
test('on a phone the field keeps its two rows beside the tempos and marks the creature they are about', async ({ page }, info) => {
  test.skip(page.viewportSize().width >= 620, 'a phone held upright');
  const h = await mount(page);
  await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'true');
  // Two rows: the team on one line, the opponent on another, never the wide screen's staggered formations.
  const tops = await page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => [node.classList.contains('enemy'), Math.round(node.getBoundingClientRect().top)]));
  expect(new Set(tops.filter(([enemy]) => !enemy).map(([, top]) => top)).size).toBe(1);
  expect(new Set(tops.filter(([enemy]) => enemy).map(([, top]) => top)).size).toBe(1);
  await expect(page.locator('#actor-layer [data-creature="1"]')).toHaveAttribute('data-sheet-focus', 'true');
  await expect(page.locator('#actor-layer [data-creature="1"] .creature-tag')).toHaveText('CHOOSING TEMPO');
  await expect(page.locator('#actor-layer [data-creature="2"] .creature-tag')).toHaveText('TEMPO ?');
  await page.locator('[data-speed="Quick"]').click();
  await expect(page.locator('#actor-layer [data-creature="1"] .creature-tag')).toHaveText('⚡ INSTINCT');
  await expect(page.locator('#actor-layer [data-creature="2"]')).toHaveAttribute('data-sheet-focus', 'true');
  await page.screenshot({ path: info.outputPath('tempo-field.png') });
  // The creature in hand and its two tempos stay pinned while its spells scroll beneath them.
  await page.locator('#planning-choices').evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect(page.locator('[data-speed="Quick"]')).toBeInViewport(); await expect(page.locator('[data-speed="Standard"]')).toBeInViewport();
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
test('the team\'s tempos leave Help and History to the field\'s header', async ({ page }) => {
  const h = await mount(page);
  for (const node of await page.locator('#planning-dialog .history-reference').all()) await expect(node).toBeHidden();
  await expect(page.locator('#help-open')).toBeVisible(); await expect(page.locator('#history-open')).toBeVisible();
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
test('at 320 px a reference spell wears its portrait at 24 px beside its name, sent from its own files', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Own viewport');
  // UX12 P7. Set before the page loads: a browser keeps a larger file it already holds when the screen shrinks.
  await page.setViewportSize({ width: 320, height: 568 }); const h = await mount(page, [1, 2, 3], { visual: { portrait: 'focus' } });
  const strike = page.locator('.tempo-reference [data-reference-spell="strike"]'), portrait = strike.locator('.spell-portrait');
  await expect.poll(() => portrait.evaluate(image => image.getBoundingClientRect().width)).toBe(24);
  await expect.poll(() => portrait.evaluate(image => image.currentSrc)).toMatch(/spell-focus-24\.[0-9a-f]+\.webp$/);
  await expect(portrait).toHaveAttribute('alt', ''); await expect(strike.locator('.spell-card-name')).toHaveText('Strike');
  const [image, name] = await Promise.all([portrait.boundingBox(), strike.locator('.spell-card-name').boundingBox()]);
  expect(image.x + image.width).toBeLessThanOrEqual(name.x);
  await fitsViewport(page, '#planning-confirm');
  await page.screenshot({ path: info.outputPath('ux12-p7-tempo-320.png') });
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
test('a reference spell whose portrait fails to load leaves no gap before its name', async ({ page }) => {
  const h = await mount(page, [1, 2, 3], { visual: { portrait: 'focus' }, art: false });
  const strike = page.locator('.tempo-reference [data-reference-spell="strike"]');
  await strike.scrollIntoViewIfNeeded();
  await expect(strike.locator('.spell-portrait')).toHaveClass(/missing/);
  await expect(strike.locator('.spell-portrait')).toBeHidden();
  const [card, name] = await Promise.all([strike.boundingBox(), strike.locator('.spell-card-name').boundingBox()]);
  expect(name.x - card.x).toBeLessThan(16);
  await expect(strike.locator('.spell-card-name')).toHaveText('Strike');
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
// #1035: the host's answer lands late, well after the tap; the field takes the room the sheet leaves at once, as it
// does when the spell choice closes, rather than drifting into it (the owner's call). Its captions follow their figures
// by a translation, so the move is a transform, not a layout shift.
test('when the tempos close on a late answer the field takes its room at once, its captions moving by a transform', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Own viewport');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shifts.push({ value: entry.value, sources: entry.sources.map(one => one.node?.className ?? '') }); })
      .observe({ type: 'layout-shift', buffered: true });
  });
  const h = await mount(page); await fill(page, 3);
  const caption = page.locator('#actor-layer [data-creature="1"] .caption'), bottom = async () => { const box = await caption.boundingBox(); return box.y + box.height; };
  const before = await bottom();
  // The caption's foot read every frame, from before the tap until the field has settled.
  await caption.evaluate(node => { window.shifts = []; window.feet = []; const read = () => { const box = node.getBoundingClientRect(); window.feet.push(box.bottom); requestAnimationFrame(read); }; read(); });
  h.hold = new Promise(resolve => setTimeout(resolve, 900));
  await page.locator('#planning-confirm').click(); await expect(page.locator('#planning-dialog')).toBeHidden();
  await expect.poll(bottom).toBeGreaterThan(before + 150);
  await page.waitForTimeout(300);
  // At once: the caption goes from the sheet's layout to the field's in one frame, through no place between them.
  const feet = await page.evaluate(() => window.feet), end = await bottom();
  expect(feet.filter(one => one > before + 20 && one < end - 20)).toEqual([]);
  const shifts = await page.evaluate(() => window.shifts);
  expect(shifts.flatMap(one => one.sources).filter(name => /\b(caption|creature-tag|creature)\b/.test(name))).toEqual([]);
  // #1112: the captions leave their compact form in the same frame, drawn afresh, so nothing inside them moves either.
  expect(shifts).toEqual([]);
  expect(h.errors).toEqual([]);
});
// #1034: under 660 px tall the pinned head folds, so the spell reference brought under it shows a card above the foot.
test('at 320 by 568 the pinned head folds and the spell reference shows its first card above the foot', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Own viewport');
  await page.setViewportSize({ width: 320, height: 568 }); const h = await mount(page);
  // As a thumb leaves it: the reference brought just under the pinned head.
  await page.locator('.tempo-reference').evaluate(node => {
    const pinned = document.querySelector('.tempo-pinned').getBoundingClientRect();
    document.getElementById('planning-choices').scrollTop += node.getBoundingClientRect().top - pinned.bottom;
  });
  const [pinned, name, foot] = await Promise.all(['.tempo-pinned', '.tempo-reference .spell-card-name', '.planning-footer'].map(one => page.locator(one).first().boundingBox()));
  expect(name.y).toBeGreaterThanOrEqual(pinned.y + pinned.height - 1);
  expect(name.y + name.height).toBeLessThanOrEqual(foot.y);
  // The tempos stay pinned and named, their lines kept for the ear.
  await expect(page.locator('[data-speed="Quick"]')).toBeInViewport(); await expect(page.locator('[data-speed="Standard"]')).toBeInViewport();
  await expect(page.locator('[data-speed="Quick"]')).toHaveAccessibleName(/Instinct.*Acts before Precision/);
  await page.screenshot({ path: info.outputPath('tempo-reference-320.png') });
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});

// F4 of docs/tabletop/first-playtest-plan.md: a reference card's (i) opens the card in full, with the crit note and
// where the creature in hand learned the spell, and drafts no tempo.
test('a reference spell\'s (i) opens its card in full with the reference\'s chips, and gives the focus back', async ({ page }) => {
  const h = await mount(page);
  const strike = page.locator('.tempo-reference [data-reference-spell="strike"]'), open = strike.locator('[data-spell-detail]');
  await expect(open).toHaveAccessibleName('Details of Strike');
  await open.scrollIntoViewIfNeeded();
  const [card, button] = await Promise.all([strike.boundingBox(), open.boundingBox()]);
  expect(button.width).toBe(44); expect(button.height).toBe(44);
  // In the card's top right corner, inside it, and over none of its words.
  const inset = card.x + card.width - (button.x + button.width); expect(inset).toBeGreaterThanOrEqual(0); expect(inset).toBeLessThan(8); expect(Math.abs(card.y - button.y)).toBeLessThan(8);
  for (const part of ['.spell-card-name', '.spell-card-chips']) { const box = await strike.locator(part).boundingBox(); expect(box.x + box.width, part).toBeLessThanOrEqual(button.x + 12); }
  // A row under the head that the (i) still reaches keeps clear of its drawing too (#1325).
  const beside = await rowsBesideDetail(strike);
  for (const row of beside.rows) expect(row.right, `${row.name} ends before the (i)'s drawing`).toBeLessThanOrEqual(beside.drawing + 0.5);
  await open.focus(); await page.keyboard.press('Enter');
  const detail = page.locator('#spell-detail-dialog');
  await expect(detail).toHaveJSProperty('open', true);
  await expect(detail.locator('.spell-card')).not.toHaveClass(/compact/);
  await expect(detail.locator('.spell-card-effect')).toHaveText(['Recorded spell effect']);
  await expect(detail.locator('.spell-card-note')).toHaveText('Recorded crit note.');
  await expect(detail.locator('.spell-chip-crit')).toContainText('40%'); await expect(detail.locator('.spell-chip-crit')).toContainText('Precision · current');
  await expect(detail.locator('.spell-card-source')).toHaveText('Learned from Brute');
  await page.keyboard.press('Escape');
  await expect(detail).toHaveJSProperty('open', false); await expect(open).toBeFocused();
  // Another creature's reference has no source to say: the line is left out.
  await page.locator('[data-tempo-tab="2"]').click();
  await page.locator('.tempo-reference [data-spell-detail]').click();
  await expect(detail).toHaveJSProperty('open', true); await expect(detail.locator('.spell-card-source')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(detail).toHaveJSProperty('open', false);
  await expect(page.locator('#planning-dialog')).toHaveJSProperty('open', true);
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});

// F5 of docs/tabletop/first-playtest-plan.md: the Tempo sheet has nothing under its choices but its foot, so on a
// wide, tall panel they take its height. Held to 48 % of the screen, the spell reference was cut over an empty half.
test('on a wide screen the tempo choices take the docked panel\'s height down to its foot', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The side panel is read on the desktop profile.');
  await page.setViewportSize({ width: 1280, height: 800 });
  await mount(page);
  await expect(page.locator('#planning-dialog')).toHaveAttribute('data-kind', 'Speed');
  await expect.poll(() => page.evaluate(() => {
    const choices = document.getElementById('planning-choices').getBoundingClientRect();
    const foot = document.querySelector('#planning-dialog .planning-footer').getBoundingClientRect();
    return { capped: choices.height <= innerHeight * 0.48 + 1, gap: Math.round(foot.top - choices.bottom) };
  })).toEqual({ capped: false, gap: 0 });
});
