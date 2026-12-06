import { test, expect } from '@playwright/test';
import { returningBattlePlayer } from './battle-help-fixture.js';
import { fitsViewport } from './fit.js';
import { WINDUP_MS, IMPACT_MS } from '../../table/battle-timing.js';
import { decided } from './decision.js';
import { servePageArt } from './battle-spells-fixture.js';
test.beforeEach(returningBattlePlayer);
const creature = id => ({ id, name: `Creature ${id}`, health: 20, maxHealth: 20, energy: 4, totalDefense: 2,
  isAlive: true, conditions: [], knownSpells: [], acquiredTiers: [] });
const roster = [1, 2, 3, 4, 5, 6].map(creature);
const slot = (id, speed = 'Quick', initiative = 5) => ({ creature: id, owner: id < 4 ? 'Player1' : 'Player2', speed, initiative });
const timeline = [slot(1), slot(4), slot(2), slot(5, 'Standard', 3), slot(3, 'Standard', 3), slot(6, 'Standard', 1)];
const rollOffs = [{ creature: 1, rolls: [11, 18] }, { creature: 4, rolls: [11, 8] }, { creature: 2, rolls: [2] }];
const board = { slot: 'Player1', roundNumber: 2, phase: 'Combat', subPhase: 'Activation', activationCursor: 1,
  allies: roster.slice(0, 3), enemies: roster.slice(3), timeline, rollOffs };
const reveal = (sequence, kind = 'TimelineBuilt', slots = timeline) => ({ sequence, event: { kind, roundId: 2, timeline: { slots, rollOffs } } });
async function mount(page, overrides = {}, { cards = [], art = true } = {}) {
  const state = { errors: [], writes: [], shown: [], status: 200,
    view: { board, feed: [reveal(10)], feedNext: 11, options: {}, ...overrides } };
  page.on('pageerror', error => state.errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem('downfall.table.seats', JSON.stringify({ player1: 'seat' }));
    const original = window.fetch;
    window.fetch = (url, options) => String(url).endsWith('/events') ? Promise.resolve(new Response(new ReadableStream({ start(controller) {
      window.notifyOrder = () => controller.enqueue(new TextEncoder().encode('event: changed\ndata: 1\n\n'));
    } }), { headers: { 'Content-Type': 'text/event-stream' } })) : original(url, options);
  });
  if (art) await servePageArt(page); else await page.route('**/page-art/*', route => route.fulfill({ status: 404, body: '' }));
  await page.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname === '/api/lobby/resume') return route.fulfill({ json: { tables: [{ table: { id: 'order', format: '3v3' }, seats: [{ seat: 'player1', token: 'seat' }] }] } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards, packages: [], rules: { combatDeclaration: 'AtActivation' } } });
    if (url.pathname.endsWith('/decision')) { state.writes.push(decided(request)); return route.fulfill({ status: 204 }); }
    if (url.pathname === '/api/seat/player1') {
      if (url.searchParams.has('shown')) state.shown.push(Number(url.searchParams.get('shown')));
      // An acknowledgement reaches no board, so it never says a change arrived.
      const view = state.view; await route.fulfill({ status: state.status, json: view }); if (!url.searchParams.has('shown')) state.answered = view; return;
    }
    return route.fulfill({ status: 500 });
  });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10000));
  await page.goto('/table/battle.html'); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  // Freeze before the first connection so a started poll cannot owe a paused zero-delay refresh.
  await expect(page.locator('#loading')).toBeHidden(); await expect(page.locator('#connection')).toHaveText(/^LIVE/);
  const publish = async extra => {
    state.view = { ...state.view, ...extra }; const published = state.view;
    await page.evaluate(() => window.notifyOrder());
    // A change told while a read is in flight is owed one more read, which the page schedules at no delay: a paused
    // clock runs it only when it is moved. Only a seat read that is no acknowledgement, answered with the published view
    // (a refusal too), says the change reached the page (#768, #785).
    await expect.poll(async () => { if (state.answered === published) { return true; } await page.clock.runFor(0); return false; }).toBe(true);
  };
  return { state, publish };
}
test('exact order shows bands, initiative, a tie settled at random and creature inspection with no command', async ({ page }, info) => {
  const h = await mount(page); await expect(page.locator('#order-dialog')).toBeHidden();
  await page.locator('#order-open').click();
  await expect(page.locator('#order-list [data-order-creature]')).toHaveText([1, 4, 2, 5, 3, 6].map(id => `Creature ${id}`));
  await expect(page.locator('#order-list .order-band')).toHaveText(['Instinct', 'Precision']);
  await expect(page.locator('#order-list li').first()).toContainText('Initiative 5');
  await expect(page.locator('#order-list li').first().locator('.order-tie')).toHaveText('Tie settled at random');
  // The app speaks of no die (ADR 0208): no face, no reroll, and a creature no tie placed says nothing of one.
  await expect(page.locator('#order-dialog')).not.toContainText(/d20|11 → 18|roll/i); await expect(page.locator('#order-list .order-tie')).toHaveCount(3);
  await expect(page.locator('#order-list [aria-current="step"]')).toContainText('Creature 4');
  await fitsViewport(page, '#order-close');
  await page.screenshot({ path: info.outputPath('turn-order.jpg'), type: 'jpeg', quality: 85 });
  await page.locator('#order-list [data-order-creature="4"]').click();
  await expect(page.locator('#inspect-name')).toHaveText('Creature 4');
  await page.keyboard.press('Escape'); await expect(page.locator('#order-list [data-order-creature="4"]')).toBeFocused();
  await page.keyboard.press('Escape'); await expect(page.locator('#order-open')).toBeFocused();
  expect(h.state.writes).toEqual([]); expect(h.state.shown).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('unrevealed opponent tempos are absent and a same-team tie claims no random draw', async ({ page }) => {
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [], speedChoices: [{ creature: 4, speed: 'Quick' }] }, feed: [] });
  await page.locator('#order-open').click(); await expect(page.locator('#order-list li')).toHaveCount(0);
  await expect(page.locator('#order-summary')).toHaveText('Tempos stay private until the turn order is revealed.');
  await page.keyboard.press('Escape');
  await h.publish({ board: { ...board, subPhase: 'TieOrder', timeline: [slot(1), slot(2)], rollOffs: [] },
    waitingFor: 'TieOrder', waitingAsked: 20, options: { tieOrder: { ties: [[1, 2]] } }, feed: [reveal(11)] });
  await page.locator('#planning-open').click();
  await expect(page.locator('.tie-group')).toContainText('Only your team is tied here: the order is yours.');
  await expect(page.locator('.tie-group .tie-kind')).toHaveText('Same team');
  await expect(page.locator('.tie-group')).toContainText('Your fixed places: 1, 2');
  await expect(page.locator('#order-dialog')).toBeHidden(); expect(h.state.writes).toEqual([]);
});
test('a tie draft keeps its interleaved places through an order reference, and reading Order consumes the reveal', async ({ page }) => {
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [] }, feed: [] });
  await h.publish({ board: { ...board, subPhase: 'TieOrder' }, waitingFor: 'TieOrder', waitingAsked: 20,
    options: { tieOrder: { ties: [[1, 2]] } }, feed: [reveal(11)] });
  await page.locator('#planning-open').click(); await page.locator('[data-tie="2"]').click();
  await expect(page.locator('.tie-group').first()).toContainText('#1 → Creature 2 · #3 → Creature 1');
  await expect(page.locator('.tie-group').first()).toContainText('Opponent places stay fixed: #2 Creature 4');
  await expect(page.locator('.tie-group').first()).toContainText('Settled at random: your team got the earlier place. Your choice changes only who takes your places.');
  await expect(page.locator('.tie-group').first().locator('.tie-kind')).toHaveText('Settled at random');
  await expect(page.locator('#order-dialog')).toBeHidden();
  // Read-only reference above the draft; no additional acknowledgement or decision.
  await page.locator('#planning-order').click();
  await expect(page.locator('#order-explanation')).toContainText('Provisional');
  await page.keyboard.press('Escape'); await expect(page.locator('#planning-order')).toBeFocused();
  await expect(page.locator('.tie-group').first()).toContainText('#1 → Creature 2');
  await page.locator('#planning-confirm').click();
  await expect.poll(() => h.state.writes).toEqual([{ kind: 'TieOrder', order: [2, 1], asked: 20 }]);
  await h.publish({ board: { ...board, subPhase: 'IntentSelection', timeline: [slot(2), slot(4), slot(1), ...timeline.slice(3)] },
    waitingFor: null, waitingAsked: null, options: {}, feed: [reveal(12, 'TiesOrdered', [slot(2), slot(4), slot(1), ...timeline.slice(3)])] });
  // The manual reference already consumed this reveal; it must not interrupt the next question again.
  await expect(page.locator('#order-dialog')).toBeHidden(); await expect(page.locator('#order-continue')).toBeHidden();
  await page.locator('#history-open').click();
  await page.locator('#history-list details').last().locator('summary').click();
  await expect(page.locator('#history-list')).toContainText('Initiative 5 · Tie settled at random'); await expect(page.locator('#history-list')).not.toContainText(/d20|11 → 18/);
  await page.keyboard.press('Escape');
  // Read by hand, the order lets the seen mark pass it: coming back does not reveal it again.
  await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true'); await expect(page.locator('#loading')).toBeHidden(); await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live');
  await page.clock.runFor(500); await expect(page.locator('#order-continue')).toBeHidden();
  await expect.poll(() => h.state.shown).toEqual([20]); expect(h.state.errors).toEqual([]);
});
// #1416 and #1430 (the owner, 2026-12-05): held sideways at 568 by 320 the field is 144 px tall and each side stands in
// three columns. An order's place, its number and its tempo's word, was about 92 px wide: the back row's lay 12 px on
// the front's, and over the back row's head it left 3 px of that figure seen above its name. On a short field the place
// is its number alone, the tempo in its colour, and the back row's stands beside its head (docs/art/storyboards/
// movement.md, "The formation on a short field").
test('on a short field the order\'s places stand apart and leave the back row\'s figure seen', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The size is set here: one project reads it.');
  await page.setViewportSize({ width: 568, height: 320 });
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [] }, feed: [] });
  await h.publish({ board: { ...board, subPhase: 'IntentSelection' }, waitingFor: 'Intent', waitingAsked: 21, options: {}, feed: [reveal(11)] });
  const places = page.locator('#actor-layer .effect-chip[data-kind="order"]');
  await expect(places).toHaveCount(6); await page.clock.runFor(400);
  // Its tempo's word is said, not drawn: a reader hears the place whole.
  await expect(page.locator('#actor-layer [data-creature="3"] .effect-chip[data-kind="order"] .unseen')).toHaveText('Turn 5 · Precision');
  await expect(page.locator('#actor-layer [data-creature="3"] .effect-chip[data-kind="order"] .chip-label')).toBeHidden();
  const creatures = await page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => {
    const box = value => ({ left: value.left, top: value.top, right: value.right, bottom: value.bottom });
    const own = node.getBoundingClientRect(), head = Number.parseFloat(node.style.getPropertyValue('--head')) || 0;
    const parts = [...node.querySelectorAll('.caption > :not(.unseen)')].map(part => {
      if (part.matches('.health-track')) return box(part.getBoundingClientRect());
      const range = document.createRange(); range.selectNodeContents(part); const words = range.getBoundingClientRect(), block = part.getBoundingClientRect();
      const cuts = getComputedStyle(part).overflowX !== 'visible';
      return { left: cuts ? Math.max(words.left, block.left) : words.left, top: words.top, right: cuts ? Math.min(words.right, block.right) : words.right, bottom: words.bottom };
    }).filter(part => part.right > part.left && part.bottom > part.top);
    return { id: node.dataset.creature, x: (own.left + own.right) / 2, place: box(node.querySelector('.effect-chip[data-kind="order"]').getBoundingClientRect()),
      figure: { left: own.left, right: own.right, top: own.top + head, bottom: Math.min(...parts.map(part => part.top)) }, parts };
  }));
  const near = (a, b, margin) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -margin && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -margin;
  const crossing = creatures.flatMap(one => creatures.filter(other => other.id > one.id && near(one.place, other.place, 1.5)).map(other => `${one.id} and ${other.id}`));
  expect(crossing, 'places 2 px apart').toEqual([]);
  for (const one of creatures) {
    expect(creatures.flatMap(other => other.parts.filter(part => near(one.place, part, 1.5)).map(() => other.id)), `creature ${one.id}'s place off every caption`).toEqual([]);
    const middle = (one.place.left + one.place.right) / 2;
    const nearest = creatures.reduce((best, other) => Math.abs(other.x - middle) < Math.abs(best.x - middle) ? other : best);
    expect(nearest.id, `creature ${one.id}'s place nearer it than any other`).toBe(one.id);
  }
  const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
  for (const one of creatures) expect(Math.max(one.place.right - one.place.left, one.place.bottom - one.place.top), `creature ${one.id}'s place a disc`).toBeLessThanOrEqual(28);
  // Beside its head on the side it faces, 2 px past its own hit box, its middle at the head's height (field px, ± 2).
  const discs = Object.fromEntries(['3', '6'].map(id => { const { place } = creatures.find(one => one.id === id);
    return [id, [place.left - field.left, place.top - field.top].map(Math.round)]; }));
  expect(Math.abs(discs['3'][0] - 175), `creature 3's disc at x ${discs['3'][0]}`).toBeLessThanOrEqual(2);
  expect(Math.abs(discs['6'][0] - 367), `creature 6's disc at x ${discs['6'][0]}`).toBeLessThanOrEqual(2);
  for (const id of ['3', '6']) expect(Math.abs(discs[id][1] - 3), `creature ${id}'s disc at y ${discs[id][1]}`).toBeLessThanOrEqual(2);
  // The back row's figure is seen whole between its head and its name: its place stands beside it, not on it.
  for (const id of ['3', '6']) {
    const one = creatures.find(other => other.id === id);
    expect(one.figure.bottom - one.figure.top, `creature ${id}'s figure seen over its name`).toBeGreaterThan(8);
    expect(creatures.filter(other => near(other.place, one.figure, 1.5)).map(other => other.id), `creature ${id}'s figure under no place`).toEqual([]);
  }
  await page.screenshot({ path: info.outputPath('order-places-568x320.png') });
  expect(h.state.errors).toEqual([]);
});
// #1435: a back row's long name is cut to its room with an ellipsis, but its words' range spans the whole text. Reckoned
// at that width it reached over the front's disc, which then moved off words that are not drawn. Read from the page: the
// front's places keep where they stand (no `--inside`, no `--clear`), and the back row's name is cut.
test('on a short field a back row\'s cut name moves no place off the words it does not draw', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The size is set here: one project reads it.');
  await page.setViewportSize({ width: 568, height: 320 });
  const long = id => ({ ...creature(id), name: 'Gloom Stalker of the Deep Rift beyond the Ashen Sea' });
  const named = { ...board, allies: [creature(1), creature(2), long(3)], enemies: [creature(4), creature(5), long(6)] };
  const h = await mount(page, { board: { ...named, subPhase: 'Speed', timeline: [] }, feed: [] });
  await h.publish({ board: { ...named, subPhase: 'IntentSelection' }, waitingFor: 'Intent', waitingAsked: 21, options: {}, feed: [reveal(11)] });
  await expect(page.locator('#actor-layer .effect-chip[data-kind="order"]')).toHaveCount(6); await page.clock.runFor(400);
  for (const id of ['3', '6']) expect(await page.locator(`[data-creature="${id}"] .creature-name`).evaluate(node => node.scrollWidth > node.clientWidth), `creature ${id}'s name cut`).toBe(true);
  for (const id of ['1', '4']) {
    const moved = await page.locator(`[data-creature="${id}"] > .creature-effect`).evaluate(node => [node.style.getPropertyValue('--inside'), node.style.getPropertyValue('--clear')].join(''));
    expect(moved, `creature ${id}'s place not moved`).toBe('');
  }
  await page.screenshot({ path: info.outputPath('order-places-long-names-568x320.png') });
  expect(h.state.errors).toEqual([]);
});
test('a fresh reveal waits until tie ordering ends, opens once and never acknowledges the next question', async ({ page }, info) => {
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [] }, feed: [] });
  await h.publish({ board: { ...board, subPhase: 'TurnOrderResolution' }, feed: [reveal(11)] });
  await expect(page.locator('#timeline li')).toHaveCount(6); await expect(page.locator('#order-dialog')).toBeHidden();
  await h.publish({ board: { ...board, subPhase: 'TieOrder' }, waitingFor: 'TieOrder', waitingAsked: 20, options: { tieOrder: { ties: [[1, 2]] } }, feed: [reveal(11)] });
  await expect(page.locator('#planning-open')).toBeVisible(); await expect(page.locator('#order-dialog')).toBeHidden();
  await h.publish({ board: { ...board, subPhase: 'IntentSelection' }, waitingFor: 'Intent', waitingAsked: 21, options: {}, feed: [reveal(12, 'TiesOrdered')] });
  // The order reads on the field, a numbered badge per creature, and in the card (ADR 0144); no dialog covers it.
  await expect(page.locator('#order-continue')).toBeVisible(); await expect(page.locator('#order-dialog')).toBeHidden();
  await expect(page.locator('#reading-detail')).toContainText('Your team: 2 Instinct');
  await expect(page.locator('#actor-layer [data-creature="4"] .effect-chip[data-kind="order"]')).toContainText('2');
  // A tie between the teams is settled at random (ADR 0208): the card says so, each tied creature's badge too, and
  // the field draws no die.
  await expect(page.locator('#reading-detail')).toContainText('Tie settled at random'); await expect(page.locator('#reading-detail')).not.toContainText(/d20/i);
  // The tie is said first and shown whole at every width (#1305): the counts after it may be clamped, the tie never.
  await expect(page.locator('#reading-detail')).toHaveText(/^Tie settled at random · Your team: /);
  expect(await page.locator('#reading-detail').evaluate(node => {
    const words = 'Tie settled at random', walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    while (text && !text.textContent.includes(words)) text = walker.nextNode();
    if (!text) return 'no tie in the card';
    const range = document.createRange(), start = text.textContent.indexOf(words);
    range.setStart(text, start); range.setEnd(text, start + words.length);
    const card = node.getBoundingClientRect();
    return [...range.getClientRects()].every(box => box.top >= card.top - 1 && box.bottom <= card.bottom + 1 && box.left >= card.left - 1 && box.right <= card.right + 1) ? 'whole' : 'clamped';
  })).toBe('whole');
  await expect(page.locator('#actor-layer [data-creature="4"] .effect-chip[data-kind="order"] .unseen')).toHaveText('Turn 2 · Instinct · Tie settled at random');
  await expect(page.locator('#battle')).not.toHaveAttribute('data-crit', /./);
  await page.clock.runFor(800); await page.screenshot({ path: info.outputPath('random-tie-order.png') });
  expect(h.state.shown).toEqual([]); await page.locator('#order-continue').click();
  await expect(page.locator('#actor-layer .effect-chip[data-kind="order"]')).toHaveCount(0);
  await h.publish({ feed: [reveal(11), reveal(12, 'TiesOrdered')] });
  await expect(page.locator('#order-continue')).toBeHidden(); expect(h.state.errors).toEqual([]);
});
test('an opponent\'s action arriving while the order is read waits for Continue, then plays for its OK', async ({ page }) => {
  // Full frames rendered across a paced action outlast 30 s on a busy runner, as in the pacing spec.
  test.setTimeout(60000);
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [] }, feed: [] });
  await h.publish({ board: { ...board, subPhase: 'IntentSelection', activationCursor: -1 }, feed: [reveal(11)] });
  await expect(page.locator('#order-continue')).toBeVisible();
  const action = { sequence: 12, event: { kind: 'CombatActionResolved', roundId: 2, resolution: { action: { actor: 4, spell: 'strike', targets: [1] } },
    appliedOutcomes: [{ kind: 'DamageOutcome', target: 1, amount: 5 }],
    frame: { before: roster, after: roster.map(one => one.id === 1 ? { ...one, health: 15 } : one), timeline, rollOffs } } };

  await h.publish({ board: { ...board, activationCursor: 2 }, feed: [reveal(11), action] });
  await expect.poll(() => h.state.view.feed.length).toBe(2); await page.clock.runFor(1500);

  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', ''); await expect(page.locator('#order-continue')).toBeVisible();
  await page.locator('#order-continue').click();
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '12');
  // From the windup's timer to the impact's, rather than every software frame between them (#784).
  await page.clock.fastForward(WINDUP_MS); await page.clock.fastForward(IMPACT_MS); await expect(page.locator('#playback-next')).toBeVisible(); await expect(page.locator('#reading-kind')).toContainText("Opponent's action");
  expect(h.state.errors).toEqual([]);
});
test('polls preserve focus and scrolling while progress marks completed, current, stunned and defeated slots', async ({ page }) => {
  const h = await mount(page); await page.locator('#order-open').click();
  await page.locator('#order-list [data-order-creature="6"]').focus();
  const scroll = await page.locator('#order-body').evaluate(node => node.scrollTop);
  await h.publish({ feed: [] }); await expect(page.locator('#order-list [data-order-creature="6"]')).toBeFocused();
  expect(await page.locator('#order-body').evaluate(node => node.scrollTop)).toBe(scroll);
  await h.publish({ board: { ...board, activationCursor: 3, allies: [{ ...roster[0], isAlive: false }, roster[1], { ...roster[2], isStunned: true }] } });
  await expect(page.locator('#order-list [data-state="Completed"]')).toHaveCount(3);
  await expect(page.locator('#order-list')).toContainText('Defeated'); await expect(page.locator('#order-list')).toContainText('Stunned');
  await expect(page.locator('#order-list [data-order-creature="6"]')).toBeFocused();
  await h.publish({ board: { ...board, subPhase: 'Cleanup' } }); await expect(page.locator('#order-list [data-state="Completed"]')).toHaveCount(6);
  expect(h.state.writes).toEqual([]);
});
for (const reason of ['access', 'hidden']) test(`${reason} clears the order and all creature details`, async ({ page }) => {
  const h = await mount(page); await page.locator('#order-open').click();
  if (reason === 'access') { h.state.status = 403; await h.publish({}); }
  else await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#order-dialog')).toBeHidden(); await expect(page.locator('#order-list')).toBeEmpty();
  await expect(page.locator('#order-open')).toBeDisabled(); expect(h.state.errors).toEqual([]);
});
test('order controls fit short landscape, small portrait and enlarged text without horizontal page overflow', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'One viewport sweep.');
  await mount(page);
  for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size); await page.clock.runFor(150);
    await fitsViewport(page, '#order-open, #help-open'); await page.locator('#order-open').click();
    await fitsViewport(page, '#order-close');
    await page.addStyleTag({ content: '#order-dialog p, #order-dialog button { font-size: 200% !important; }' });
    await fitsViewport(page, '#order-close');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
  }
});
test('the creature acting first waits for its turn order to be read before its spell choice opens', async ({ page }) => {
  // The tempos are drafted and the seat waits; then the order is built and the first question is this seat's.
  const waiting = { ...board, phase: 'Planning', subPhase: 'Speed', timeline: [], rollOffs: [], activationCursor: 0 };
  const h = await mount(page, { board: waiting, feed: [], feedNext: 10, waitingFor: null });
  await page.clock.runFor(100);
  await h.publish({ board: { ...board, activationCursor: 0 }, feed: [reveal(10)], feedNext: 11, waitingFor: 'Action', waitingCreature: 1, waitingAsked: 12,
    options: { action: { creature: 1, spells: [{ spell: 'strike', legalTargets: { candidates: [4, 5, 6], minTargets: 1, maxTargets: 1 } }] } } });
  await expect(page.locator('#order-continue')).toBeVisible(); await expect(page.locator('#combat-dialog')).toBeHidden();
  // One jump past every timer pending now, which fires each once: none may open the spell choice before the order is read (#784).
  await page.clock.fastForward(2000);
  await expect(page.locator('#order-continue')).toBeVisible(); await expect(page.locator('#combat-dialog')).toBeHidden();
  await page.locator('#order-continue').click();
  await expect(page.locator('#combat-dialog')).toBeVisible(); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
for (const away of ['hidden', 'reload']) test(`a seat ${away === 'hidden' ? 'that hid its tab' : 'that reloaded'} while its order was built reads it before its spell choice`, async ({ page }) => {
  // The tempos are drafted and the seat waits; it leaves, the order is built and its creature acts first.
  const waiting = { ...board, phase: 'Planning', subPhase: 'Speed', timeline: [], rollOffs: [], activationCursor: 0 };
  const h = await mount(page, { board: waiting, feed: [], feedNext: 10, waitingFor: null });
  await page.clock.runFor(100);
  const visibility = hidden => page.evaluate(value => { Object.defineProperty(document, 'hidden', { configurable: true, value }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  if (away === 'hidden') await visibility(true);
  h.state.view = { ...h.state.view, board: { ...board, activationCursor: 0 }, feed: [reveal(10)], feedNext: 11, waitingFor: 'Action', waitingCreature: 1, waitingAsked: 12,
    options: { action: { creature: 1, spells: [{ spell: 'strike', legalTargets: { candidates: [4, 5, 6], minTargets: 1, maxTargets: 1 } }] } } };
  if (away === 'hidden') await visibility(false);
  else { await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true'); }
  await expect(page.locator('#order-continue')).toBeVisible(); await expect(page.locator('#combat-dialog')).toBeHidden();
  await page.locator('#order-continue').click();
  await expect(page.locator('#combat-dialog')).toBeVisible(); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});

test('a strip entry lights its creature in blue and says why it holds its place, and a second tap puts it out', async ({ page }, info) => {
  // The layout poll below runs the fake clock frame by frame, which is slow under load (#844).
  test.setTimeout(60000);
  const h = await mount(page);
  const entry = page.locator('#timeline [data-order-creature="4"]');
  // Each place says its initiative, and a mark on those a random tie placed.
  await expect(entry.locator('.timeline-init')).toHaveText('5'); await expect(entry.locator('.timeline-tie')).toHaveText('tie');
  await expect(page.locator('#timeline [data-order-creature="6"] .timeline-tie')).toHaveCount(0);

  await entry.click();

  await expect(entry).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#battle')).toHaveAttribute('data-focus-lit', '4');
  await expect(page.locator('#actor-layer [data-creature="4"]')).toHaveAttribute('data-focus', 'focus');
  const why = page.locator('#order-why');
  await expect(why).toBeVisible();
  await expect(page.locator('#order-why-meta')).toHaveText('Opponent · 2 of 6');
  await expect(page.locator('#order-why-lines li')).toHaveText(['Instinct: acts before every Precision creature.', 'Initiative 5, tied with Creature 1 and Creature 2.',
    'Settled at random: your team got the earlier place.']);
  await expect(why).not.toContainText(/d20|roll|11|18/i);
  await fitsViewport(page, '#order-why-close, #order-why-inspect');
  // The card stands away from the creature it lights, so the creature stays in view. The field lays its creatures
  // out on the scene's own frames, so a loaded runner is given until it settles rather than one measure. Each pass
  // draws a quarter second of frames. On a loaded runner one pass took 11 s, so a 5 s poll never finished its first (#844).
  await expect.poll(async () => {
    await page.clock.runFor(250);
    const [card, lit] = await Promise.all([why.boundingBox(), page.locator('#actor-layer [data-creature="4"] .caption').boundingBox()]);
    return card.y > lit.y + lit.height || card.y + card.height < lit.y || card.x > lit.x + lit.width || card.x + card.width < lit.x;
  }, { timeout: 30000 }).toBe(true);
  await page.screenshot({ path: info.outputPath('order-why.jpg'), type: 'jpeg', quality: 85, animations: 'disabled' });

  await entry.click();

  await expect(entry).toHaveAttribute('aria-pressed', 'false');
  await expect(why).toBeHidden();
  await expect(page.locator('#battle')).not.toHaveAttribute('data-focus-lit', /./);
  await expect(page.locator('#actor-layer [data-creature="4"]')).not.toHaveAttribute('data-focus', /./);
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});

test('the why card opens the creature\'s sheet, and Escape or its close puts the light out', async ({ page }) => {
  const h = await mount(page);
  await page.locator('#timeline [data-order-creature="5"]').click();
  await expect(page.locator('#order-why-lines li').nth(1)).toHaveText('Initiative 3, tied with Creature 3.');

  await page.locator('#order-why-inspect').click();
  await expect(page.locator('#inspect-name')).toHaveText('Creature 5');
  await page.keyboard.press('Escape');
  await expect(page.locator('#order-why')).toBeVisible('closing the sheet keeps the light');
  await page.keyboard.press('Escape');
  await expect(page.locator('#order-why')).toBeHidden();

  await page.locator('#timeline [data-order-creature="6"]').click();
  await expect(page.locator('#order-why-lines li').nth(1)).toHaveText('Initiative 1: after Creature 3 (3).');
  await page.locator('#order-why-close').click();
  await expect(page.locator('#order-why')).toBeHidden(); await expect(page.locator('#timeline [data-order-creature="6"]')).toBeFocused();
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});

test('ordering ties lights the tied creatures on the field with their places, and a tap on the field places one', async ({ page }, info) => {
  // The field lays its rows out over drawn frames, so the clock runs frame by frame: past 30 s on a loaded runner (#784).
  test.setTimeout(60000);
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [] }, feed: [] });
  await h.publish({ board: { ...board, subPhase: 'TieOrder' }, waitingFor: 'TieOrder', waitingAsked: 20,
    options: { tieOrder: { ties: [[1, 2]] } }, feed: [reveal(11)] });
  await page.locator('#planning-open').click();
  // The docked sheet shortens the field: let it lay both rows out above the sheet.
  await page.clock.runFor(1000);
  const field = id => page.locator(`#actor-layer [data-creature="${id}"]`);
  await expect(field(1)).toHaveAttribute('data-focus', 'pending'); await expect(field(1).locator('.focus-badge')).toHaveText('?');
  await expect(field(2)).toHaveAttribute('data-focus', 'pending');
  await expect(field(4)).toHaveAttribute('data-focus', 'opponent'); await expect(field(4).locator('.focus-badge')).toHaveText('2');
  await expect(field(1).locator('.creature-tag')).toHaveText('TAP TO PLACE');
  await expect(page.locator('#battle')).toHaveAttribute('data-focus-lit', '1 2');
  await page.screenshot({ path: info.outputPath('ties-on-field.jpg'), type: 'jpeg', quality: 85 });

  await field(2).click();

  await expect(field(2)).toHaveAttribute('data-focus', 'placed'); await expect(field(2).locator('.focus-badge')).toHaveText('1');
  await expect(field(1).locator('.focus-badge')).toHaveText('3', 'the last one left takes the last place');
  await expect(page.locator('.tie-group').first()).toContainText('#1 → Creature 2 · #3 → Creature 1');
  await page.locator('#planning-confirm').click();
  await expect.poll(() => h.state.writes).toEqual([{ kind: 'TieOrder', order: [2, 1], asked: 20 }]);
  expect(h.state.errors).toEqual([]);
});
// UX12 P7: the spell each creature has turned face up this round, beside it in the strip, for both teams.
const spells = [{ id: 'spell:focus:v1', name: 'Focus', visual: { portrait: 'focus' } }, { id: 'spell:strike:v1', name: 'Strike', visual: { portrait: 'strike' } }];
const played = { ...board, activationCursor: 2, revealedActions: [{ actor: 1, spell: 'spell:focus:v1', targets: [] }, { actor: 4, spell: 'spell:strike:v1', targets: [1] }] };
const entry = (page, id) => page.locator(`#timeline [data-order-creature="${id}"]`);
test('at 320 px a revealed spell wears its portrait at 24 px beside its creature, the player\'s own and the opponent\'s', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Own viewport');
  await page.setViewportSize({ width: 320, height: 568 });
  const h = await mount(page, { board: played, feed: [] }, { cards: spells });
  for (const [id, name, file] of [[1, 'Focus', 'focus'], [4, 'Strike', 'strike']]) {
    const portrait = entry(page, id).locator('.spell-portrait');
    await expect.poll(() => portrait.evaluate(image => image.getBoundingClientRect().width)).toBe(24);
    await expect.poll(() => portrait.evaluate(image => image.currentSrc)).toMatch(new RegExp(`spell-${file}-24\\.[0-9a-f]+\\.webp$`));
    await expect(portrait).toHaveAttribute('alt', '');
    await expect(entry(page, id).locator('.timeline-name')).toHaveText(`Creature ${id}`);
    await expect(entry(page, id)).toHaveAccessibleName(new RegExp(`^Creature ${id}.*revealed ${name}, highlight on the field$`));
  }
  // A creature yet to act has turned nothing face up.
  await expect(entry(page, 2).locator('.spell-portrait')).toHaveCount(0);
  await page.locator('#order-open').click();
  await expect(page.locator('#order-list .order-row').first()).toContainText('Revealed · Focus');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: info.outputPath('ux12-p7-order-320.png') });
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('a revealed spell whose portrait fails to load leaves no gap beside its creature', async ({ page }) => {
  const h = await mount(page, { board: played, feed: [] }, { cards: spells, art: false });
  const portrait = entry(page, 1).locator('.spell-portrait');
  await expect(portrait).toHaveClass(/missing/); await expect(portrait).toBeHidden();
  const [rank, words] = await Promise.all([entry(page, 1).locator('.timeline-rank').boundingBox(), entry(page, 1).locator('.timeline-words').boundingBox()]);
  expect(words.x - (rank.x + rank.width)).toBeLessThan(12);
  await expect(entry(page, 1).locator('.timeline-name')).toHaveText('Creature 1');
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
// A mouse with no sideways wheel reaches every card of the order (#1319): arrows at the row's ends step it, and a
// vertical wheel over it turns sideways. At 1280 px, beside the docked spell choice, the sixth card starts out of view.
test('at 1280 px beside the docked spell choice, a mouse reaches the sixth card by the arrows and by the wheel', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'A mouse, on a wide screen.');
  await page.setViewportSize({ width: 1280, height: 800 });
  const named = roster.map(one => ({ ...one, name: `${one.name} of the long ashen marches` }));
  await mount(page, { board: { ...board, activationCursor: 0, allies: named.slice(0, 3), enemies: named.slice(3) }, feed: [], feedNext: 11,
    waitingFor: 'Action', waitingCreature: 1, waitingAsked: 12,
    options: { action: { creature: 1, spells: [{ spell: 'strike', legalTargets: { candidates: [4, 5, 6], minTargets: 1, maxTargets: 1 } }] } } });
  await expect(page.locator('#combat-dialog')).toBeVisible();
  const strip = page.locator('#timeline'), sixth = page.locator('#timeline li').nth(5);
  const inView = () => page.evaluate(() => {
    const row = document.getElementById('timeline').getBoundingClientRect(), card = document.querySelectorAll('#timeline li')[5].getBoundingClientRect();
    return card.left >= row.left - 1 && card.right <= row.right + 1;
  });
  expect(await strip.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
  expect(await inView()).toBe(false);
  const back = page.locator('#timeline-back'), forward = page.locator('#timeline-forward');
  await expect(forward).toBeVisible(); await expect(back).toBeDisabled();
  for (const arrow of [back, forward]) {
    const box = await arrow.boundingBox(); expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
  }
  // The arrows: each press steps the row; at its end the forward arrow is spent and the back one offered.
  for (let press = 0; press < 8 && await forward.isEnabled(); press++) { await forward.click(); await page.clock.runFor(400); }
  await expect.poll(inView).toBe(true);
  await expect(forward).toBeDisabled(); await expect(back).toBeEnabled();
  await sixth.locator('button').click(); await expect(sixth).toHaveAttribute('data-focused', 'true');
  // The wheel: back to the start, then a vertical wheel over the row carries it sideways, a notch of 100 px and one
  // of 53 each moving it past the row's snap points (#1319).
  await strip.evaluate(node => { node.scrollLeft = 0; node.dispatchEvent(new Event('scroll')); });
  await expect(back).toBeDisabled();
  const { x, y, width, height } = await strip.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  for (const notch of [53, 100]) {
    const before = await strip.evaluate(node => node.scrollLeft);
    await page.mouse.wheel(0, notch); await page.clock.runFor(400);
    await expect.poll(() => strip.evaluate(node => node.scrollLeft)).toBeGreaterThan(before);
  }
  for (let turn = 0; turn < 20 && !await inView(); turn++) { await page.mouse.wheel(0, 100); await page.clock.runFor(400); }
  expect(await inView()).toBe(true);
  // At the row's end the wheel is the page's again: the row no longer holds it.
  await strip.evaluate(node => { node.scrollLeft = node.scrollWidth; });
  const held = delta => strip.evaluate((node, deltaY) => !node.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })), delta);
  expect(await held(100)).toBe(false); expect(await held(-100)).toBe(true);
});
test('at 1280 px the arrows keep the keyboard\'s focus at the row\'s end, and the acting creature stays whole as the row narrows', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'A mouse, on a wide screen.');
  await page.setViewportSize({ width: 1280, height: 800 });
  const named = roster.map(one => ({ ...one, name: `${one.name} of the long ashen marches` }));
  // The fourth creature acts: centred when its turn comes, and again once the docked sheet and the arrows narrow the row.
  await mount(page, { board: { ...board, activationCursor: 3, allies: named.slice(0, 3), enemies: named.slice(3) }, feed: [], feedNext: 11,
    waitingFor: 'Action', waitingCreature: 5, waitingAsked: 12,
    options: { action: { creature: 5, spells: [{ spell: 'strike', legalTargets: { candidates: [1, 2, 3], minTargets: 1, maxTargets: 1 } }] } } });
  await expect(page.locator('#combat-dialog')).toBeVisible();
  const whole = () => page.evaluate(() => {
    const row = document.getElementById('timeline').getBoundingClientRect(), card = document.querySelector('#timeline [aria-current="step"]').getBoundingClientRect();
    return card.left >= row.left - 1 && card.right <= row.right + 1;
  });
  await expect(page.locator('#timeline-forward')).toBeVisible();
  await expect.poll(whole).toBe(true);
  // A keyboard presses an arrow to the row's end: the spent arrow hands its focus to the other one.
  for (const [arrow, other] of [['#timeline-forward', 'timeline-back'], ['#timeline-back', 'timeline-forward']]) {
    await page.locator(arrow).focus();
    for (let press = 0; press < 8 && await page.locator(arrow).isEnabled(); press++) { await page.keyboard.press('Enter'); await page.clock.runFor(600); }
    await expect(page.locator(arrow)).toBeDisabled();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe(other);
  }
});
test('on a phone the acting creature stays whole as the row narrows, without arrows (#1380)', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'A touch screen.');
  await mount(page, { board: { ...board, activationCursor: 3, allies: roster.slice(0, 3), enemies: roster.slice(3) }, feed: [], feedNext: 11,
    waitingFor: 'Action', waitingCreature: 5, waitingAsked: 12,
    options: { action: { creature: 5, spells: [{ spell: 'strike', legalTargets: { candidates: [1, 2, 3], minTargets: 1, maxTargets: 1 } }] } } });
  const whole = () => page.evaluate(() => {
    const row = document.getElementById('timeline').getBoundingClientRect(), card = document.querySelector('#timeline [aria-current="step"]').getBoundingClientRect();
    return card.left >= row.left - 1 && card.right <= row.right + 1;
  });
  await expect(page.locator('#timeline-forward')).toBeHidden();
  await expect.poll(whole).toBe(true);
  // The player swipes the actor out of view, then the window narrows (a phone turned, a split screen): it comes back.
  await page.locator('#timeline').evaluate(node => { node.scrollLeft = 0; });
  expect(await whole()).toBe(false);
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: width - 20, height });
  await expect.poll(whole).toBe(true);
});
test('on a phone the order row keeps no arrows: a swipe moves it', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'A touch screen.');
  await mount(page);
  await expect(page.locator('#timeline li').first()).toBeVisible();
  await expect(page.locator('#timeline-back')).toBeHidden(); await expect(page.locator('#timeline-forward')).toBeHidden();
});
test('under 620 px a mouse gets no arrows, as two would leave the row one card: its wheel still turns the row', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'A mouse, in a narrow window.');
  await page.setViewportSize({ width: 480, height: 800 });
  await mount(page);
  const strip = page.locator('#timeline');
  await expect.poll(() => strip.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(true);
  await expect(page.locator('#timeline-back')).toBeHidden(); await expect(page.locator('#timeline-forward')).toBeHidden();
  await strip.evaluate(node => { node.scrollLeft = 0; });
  const { x, y, width, height } = await strip.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2); await page.mouse.wheel(0, 100); await page.clock.runFor(400);
  await expect.poll(() => strip.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
});
// #1416: at 568 by 320 an order's place (`1 Instinct`, about 90 px) is wider than its column: the front's lay 12 px over
// the back row's, and at 844 by 390 the flank's touched the back row's. The places of the field are laid out together:
// every two at least 2 px apart, each within a quarter of its width of its own creature, every one inside the field and
// on no caption. Where the row does not fit (the runner's DejaVu Sans at 568), each place shows its disc alone.
async function readPlaces(page) {
  return page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => {
    const box = node.querySelector(':scope > .creature-effect .effect-chip').getBoundingClientRect(), hit = node.getBoundingClientRect();
    const range = document.createRange();
    // What each part of a caption draws, not its block, as keepPlaquesInside reads it.
    const parts = [...node.querySelectorAll('.caption > :not(.unseen)')].map(part => {
      if (part.matches('.health-track')) return part.getBoundingClientRect().toJSON();
      range.selectNodeContents(part); return range.getBoundingClientRect().toJSON(); }).filter(one => one.width && one.height);
    return { id: node.dataset.creature, left: box.left, top: box.top, right: box.right, bottom: box.bottom, x: hit.left + hit.width / 2, parts };
  }));
}
async function readOrder(page, width, height, style) {
  await page.setViewportSize({ width, height });
  const h = await mount(page, { board: { ...board, subPhase: 'Speed', timeline: [] }, feed: [] });
  // Measured in CI's font (#1423): the runner's DejaVu Sans is about 13% wider than a session's Inter.
  await page.addStyleTag({ content: '#actor-layer, #actor-layer * { font-family: "DejaVu Sans", sans-serif !important; }' });
  if (style) await page.addStyleTag({ content: style });
  await h.publish({ board: { ...board, subPhase: 'IntentSelection' }, waitingFor: null, options: {}, feed: [reveal(11)] });
  await expect(page.locator('#order-continue')).toBeVisible();
  await expect(page.locator('#actor-layer .effect-chip[data-kind="order"]')).toHaveCount(6); await page.clock.runFor(400);
  const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
  return { h, field, places: await readPlaces(page) };
}
// Two boxes nearer than `margin` px across and down; half a pixel is left to rounding.
const near = (a, b, margin = 1.5) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -margin && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -margin;
// On a short field the back row's disc stands beside its head (#1430), not over it: it is held nearer its own creature
// than any other instead.
function placesApart({ field, places }, beside = []) {
  const touching = places.flatMap(one => places.filter(other => other.id > one.id).filter(other => near(one, other)).map(other => `${one.id} and ${other.id}`));
  expect(touching, 'places apart').toEqual([]);
  for (const one of places) {
    expect(one.left, `creature ${one.id}'s place inside the field`).toBeGreaterThanOrEqual(field.left + 4 - .5);
    expect(one.right, `creature ${one.id}'s place inside the field`).toBeLessThanOrEqual(field.right - 4 + .5);
    const middle = (one.left + one.right) / 2;
    if (beside.includes(one.id)) expect(places.reduce((best, other) => Math.abs(other.x - middle) < Math.abs(best.x - middle) ? other : best).id, `creature ${one.id}'s place nearer it`).toBe(one.id);
    else expect(Math.abs(middle - one.x), `creature ${one.id}'s place over it`).toBeLessThanOrEqual((one.right - one.left) / 4 + 1);
    // A move apart never brings a place onto a caption, its own or another's.
    const covered = places.filter(other => other.parts.some(part => near(one, part))).map(other => other.id);
    expect(covered, `creature ${one.id}'s place on no caption`).toEqual([]);
  }
}
for (const [width, height] of [[568, 320], [844, 390], [320, 568], [390, 520]]) test(`an order's places stand apart from each other at ${width} by ${height}`, async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the sizes are set one by one');
  const read = await readOrder(page, width, height);
  placesApart(read, width === 568 ? ['3', '6'] : []);
  // Only where the row cannot fit does a place lose its word: at 568 in DejaVu Sans six places do not, elsewhere every
  // place says its tempo.
  if (width === 568) await expect(page.locator('#actor-layer')).toHaveAttribute('data-places', 'disc');
  else {
    await expect(page.locator('#actor-layer')).not.toHaveAttribute('data-places', /./);
    await expect(page.locator('#actor-layer .effect-chip[data-kind="order"] .chip-label')).toHaveText(['Instinct', 'Instinct', 'Precision', 'Instinct', 'Precision', 'Precision']);
  }
  await page.screenshot({ path: info.outputPath(`order-places-${width}x${height}.jpg`), type: 'jpeg', quality: 85 });
  expect(read.h.state.errors).toEqual([]);
});
// The owner's choice (#1416): a row too wide for the field, whatever the font, shows each place's disc alone, apart; its
// tempo stays in the card and in the order strip (the plaques are hidden from a screen reader). Widened here by a
// style, so the test does not hang on the runner's font.
test('an order\'s places too wide for the row show their disc alone at 568 by 320', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one size');
  const read = await readOrder(page, 568, 320, '#actor-layer .effect-chip[data-kind="order"] .chip-label { letter-spacing: 3px; }');
  await expect(page.locator('#actor-layer')).toHaveAttribute('data-places', 'disc');
  await expect(page.locator('#actor-layer .effect-chip[data-kind="order"] .chip-label')).toHaveCount(6);
  for (const label of await page.locator('#actor-layer .effect-chip[data-kind="order"] .chip-label').all()) await expect(label).toBeHidden();
  await expect(page.locator('[data-creature="3"] .effect-chip[data-kind="order"] .order-number')).toHaveText('5');
  await expect(page.locator('#reading-detail')).toContainText('Precision');
  placesApart({ ...read, places: await readPlaces(page) }, ['3', '6']);
  await page.screenshot({ path: info.outputPath('order-places-disc.jpg'), type: 'jpeg', quality: 85 });
  // Read, the places leave, and the field forgets it narrowed them.
  await page.locator('#order-continue').click();
  await expect(page.locator('#actor-layer .effect-chip[data-kind="order"]')).toHaveCount(0);
  await expect(page.locator('#actor-layer')).not.toHaveAttribute('data-places', /./);
  expect(read.h.state.errors).toEqual([]);
});
