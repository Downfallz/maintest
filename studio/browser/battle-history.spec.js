import { test, expect } from '@playwright/test';
import { openSpells, servePageArt } from './battle-spells-fixture.js';
import { returningBattlePlayer } from './battle-help-fixture.js';
import { fitsViewport, settled } from './fit.js';
import { WINDUP_MS, IMPACT_MS } from '../../table/battle-timing.js';
test.beforeEach(returningBattlePlayer);
const creature = (id, health = 20) => ({ id, name: `Creature ${id}`, health, maxHealth: 20, energy: 4,
  totalDefense: 2, isAlive: health > 0, knownSpells: ['strike'], conditions: [], acquiredTiers: [] });
const roster = [1, 2, 3, 4, 5, 6].map(id => creature(id));
const entry = sequence => ({ sequence, event: { kind: 'CombatActionResolved', roundId: 2,
  resolution: { action: { actor: 4, spell: 'strike', targets: [1] }, isCritical: true },
  appliedOutcomes: [{ kind: 'DamageOutcome', target: 1, amount: 7, critical: true }],
  frame: { before: roster, after: roster.map(one => creature(one.id, one.id === 1 ? 13 : 20)), timeline: [], rollOffs: [] } } });
async function mount(page, feed = [entry(10)]) {
  const state = { errors: [], writes: [], shown: [], reads: [], historyFeed: null, historyStatus: 200, historyGate: null, status: 200, view: {
    board: { slot: 'Player1', roundNumber: 2, phase: 'Planning', subPhase: 'Evolution', allies: roster.slice(0, 3), enemies: roster.slice(3), timeline: [] },
    waitingFor: 'Evolution', waitingAsked: 11, waitingCreature: 1,
    options: { evolution: { remainingPicks: 2, creatures: [{ creature: 1, availableTiers: ['root'] }] } },
    feed, feedNext: Math.max(0, ...feed.map(one => one.sequence + 1)) } };
  page.on('pageerror', error => state.errors.push(error.message));
  await page.clock.install();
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
  await servePageArt(page);
  await page.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() !== 'GET') state.writes.push(url.pathname);
    if (url.pathname === '/api/lobby/resume') return route.fulfill({ json: { tables: [{ table: { id: 'a', format: '3v3' }, seats: [{ seat: 'player1', token: 'seat' }] }] } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards: [{ id: 'strike', name: 'Strike', cost: 2, visual: { portrait: 'strike' } }], packages: [{ id: 'root', name: 'Warden', level: 1, spells: ['strike'] }] } });
    if (url.pathname === '/api/seat/player1') {
      state.reads.push(url.search);
      if (!url.search && state.historyFeed) {
        if (state.historyGate) await state.historyGate;
        return route.fulfill({ status: state.historyStatus, json: { ...state.view, board: { ...state.view.board, roundNumber: 1 }, feed: state.historyFeed, feedNext: 3 } });
      }
      if (url.searchParams.has('shown')) state.shown.push(url.searchParams.get('shown'));
      return route.fulfill({ status: state.status, json: state.view });
    }
    return route.fulfill({ status: 500 });
  });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10000));
  await page.goto('/table/battle.html'); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  // Freeze before connecting: advancing an active poll can leave a zero-delay owed refresh
  // suspended just as the fixture publishes its first notification.
  await expect(page.locator('#loading')).toBeHidden();
  // The mutation phase opens its tree by itself (ADR 0138). These journeys read the journal beside a covered
  // question, so the player closes the tree first, and acknowledgements are counted from there.
  await expect(page.locator('#planning-dialog')).toBeVisible(); await page.locator('#planning-close').click();
  await expect.poll(() => state.shown).toEqual(['11']); state.shown.length = 0;
  await expect(page.locator('#connection')).toHaveText(/^LIVE/);
  // Discovery POSTs the saved capabilities to resume; measure journal writes after this baseline.
  state.writes.length = 0;
  const publish = async (feed, extra = {}) => {
    state.view = { ...state.view, ...extra, feed, feedNext: Math.max(state.view.feedNext, ...feed.map(one => one.sequence + 1)) };
    await page.evaluate(() => window.notifyBattle());
  };
  return { state, publish };
}
const rows = page => page.locator('#history-list details');
test('initial history shows confirmed attacks with accessible details and no hidden choices or writes', async ({ page }, info) => {
  const h = await mount(page, [entry(10), { sequence: 11, event: { kind: 'IntentSubmitted', spell: 'PRIVATE_SENTINEL' } },
    { sequence: 12, event: { kind: 'UnknownEvent', secret: 'UNKNOWN_SENTINEL' } }]);
  await expect(page.locator('#playback-skip')).toBeHidden();
  await page.locator('#history-open').click(); await expect(rows(page)).toHaveCount(1);
  await rows(page).locator('summary').click(); await expect(rows(page)).toContainText('HP 20 → 13');
  await expect(rows(page)).toContainText('Creature 4 (Opponent)'); await expect(rows(page)).toContainText('Critical');
  await expect(rows(page)).toContainText('Damage 7!');
  await expect(page.locator('#history-dialog')).not.toContainText('SENTINEL');
  await fitsViewport(page, '#history-close');
  await page.screenshot({ path: info.outputPath('history.jpg'), type: 'jpeg', quality: 85 });
  await page.keyboard.press('Escape'); await expect(page.locator('#history-open')).toBeFocused();
  expect(h.state.shown).toEqual([]); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('History opens on a summary of each round, and All events holds the full record', async ({ page }, info) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('summary-test')) { sessionStorage.setItem('summary-test', '1'); localStorage.removeItem('downfall.battle.history-view.v1'); } });
  const h = await mount(page, [entry(10), { ...entry(11), event: { ...entry(11).event, resolution: { action: { actor: 1, spell: 'strike', targets: [4] }, isCritical: false },
    appliedOutcomes: [{ kind: 'DamageOutcome', target: 4, amount: 5 }] } }, { sequence: 12, event: { kind: 'RoundStarted', roundId: 2 } }]);
  await page.locator('#history-open').click();
  const dialog = page.locator('#history-dialog');
  await expect(dialog).toHaveAttribute('data-view', 'summary');
  await expect(page.locator('#history-mode-summary')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#history-list')).toBeHidden(); await expect(page.locator('#history-filters')).toBeHidden();
  const card = page.locator('.summary-round'); await expect(card).toHaveCount(1); await expect(card.locator('h3')).toHaveText('Round 2');
  const casts = card.locator('.summary-casts > li'); await expect(casts).toHaveCount(2);
  await expect(casts.first().locator('.spell-portrait')).toHaveAttribute('src', /\/page-art\/spell-[a-z-]+-40\.[0-9a-f]+\.webp$/);
  await expect.poll(() => casts.first().locator('.spell-portrait').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  // Drawn at 24 px from its own 24 or 48 px file, never scaled down from the card's 40 px file (UX12 P4).
  // The spell is the cast's one picture: the acting creature gets none.
  await expect(casts.first().locator('img')).toHaveCount(1);
  await expect.poll(() => casts.first().locator('.spell-portrait').evaluate(image => image.currentSrc)).toMatch(/spell-[a-z-]+-(24|48)\.[0-9a-f]+\.webp$/);
  expect(await casts.first().locator('.spell-portrait').evaluate(image => image.getBoundingClientRect().width)).toBe(24);
  await expect(casts.nth(0)).toHaveAttribute('data-side', 'Opponent'); await expect(casts.nth(0)).toContainText('Creature 4');
  await expect(casts.nth(0).locator('.summary-status')).toHaveText('Crit'); await expect(casts.nth(0)).toContainText('Damage 7');
  await expect(casts.nth(1)).toHaveAttribute('data-side', 'Your team'); await expect(casts.nth(1).locator('.summary-status')).toHaveCount(0);
  await fitsViewport(page, '#history-close');
  await page.screenshot({ path: info.outputPath('history-summary.png') });
  // A cast opens its own record, and Back returns to it in the summary.
  await casts.nth(0).locator('.summary-cast').click();
  await expect(dialog).toHaveAttribute('data-view', 'events'); await expect(page.locator('#history-detail')).toContainText('Applied effects');
  await page.locator('#history-back').click();
  await expect(dialog).toHaveAttribute('data-view', 'summary'); await expect(casts.nth(0).locator('.summary-cast')).toBeFocused();
  // All events of a round is the full journal filtered to it, and the reader's choice is kept.
  await card.getByRole('button', { name: 'All events of round 2' }).click();
  await expect(dialog).toHaveAttribute('data-view', 'events'); await expect(page.locator('#history-filter-round')).toHaveValue('2');
  await expect(rows(page)).toHaveCount(2); expect(h.state.writes).toEqual([]);
  await page.locator('#history-close').click(); await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#history-open')).toBeEnabled(); await page.locator('#history-open').click();
  await expect(page.locator('#history-dialog')).toHaveAttribute('data-view', 'events');
  // A filter in All events that excludes a cast does not stop the summary from opening it.
  await page.locator('#history-filters > summary').click(); await page.selectOption('#history-filter-kind', 'RoundStarted');
  await page.locator('#history-mode-summary').click(); await expect(page.locator('#history-dialog')).toHaveAttribute('data-view', 'summary');
  await page.locator('.summary-cast').first().click();
  await expect(page.locator('#history-detail')).toContainText('Applied effects'); await expect(page.locator('#history-filter-kind')).toHaveValue('');
  // A round's All events opens its whole journal, whatever kind was filtered before.
  await page.locator('#history-back').click(); await page.locator('#history-mode-events').click();
  await page.selectOption('#history-filter-kind', 'RoundStarted'); await page.locator('#history-mode-summary').click();
  await page.getByRole('button', { name: 'All events of round 2' }).click();
  await expect(page.locator('#history-filter-kind')).toHaveValue(''); await expect(rows(page)).toHaveCount(2);
  expect(h.state.errors).toEqual([]);
});
test('a journal row whose portrait fails to load keeps its name and its space, and writes nothing', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('downfall.battle.history-view.v1'));
  const h = await mount(page);
  // A window makes its portraits when it opens. From here on, every portrait request fails.
  await page.route('**/page-art/*', route => route.fulfill({ status: 404, body: '' }));
  await page.locator('#history-open').click(); await expect(page.locator('#history-dialog')).toHaveAttribute('data-view', 'summary');
  const cast = page.locator('.summary-cast').first(), portrait = cast.locator('.spell-portrait');
  await expect(portrait).toHaveClass(/missing/); await expect(portrait).toHaveAttribute('alt', '');
  await expect(cast).toHaveAccessibleName('Creature 4 cast Strike, critical. Inspect event');
  expect(await portrait.evaluate(image => image.getBoundingClientRect().width)).toBe(24);
  await page.locator('#history-mode-events').click(); await expect(rows(page)).toHaveCount(1);
  const title = rows(page).first().locator('summary strong');
  await expect(title.locator('.spell-portrait')).toHaveClass(/missing/); await expect(rows(page).first().locator('summary img')).toHaveCount(1);
  await expect(title).toHaveText('Creature 4 (Opponent) · Strike');
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('a new event keeps the keyboard focus on the summary cast being read', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('downfall.battle.history-view.v1'));
  const h = await mount(page, [entry(10)]);
  await page.locator('#history-open').click(); await expect(page.locator('#history-dialog')).toHaveAttribute('data-view', 'summary');
  const cast = page.locator('#history-summary [data-sequence="10"]'); await cast.focus();
  await h.publish([entry(10), entry(11)]); await expect(page.locator('.summary-casts > li')).toHaveCount(2);
  await expect(cast).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#history-detail')).toContainText('event 10');
  expect(h.state.errors).toEqual([]);
});
test('skip and duplicate polls keep every action without replaying it', async ({ page }) => {
  const h = await mount(page); await h.publish([entry(11), entry(12)]);
  // An opponent's actions offer no Skip (ADR 0139); opening History is the reader's own way past them.
  await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'true'); await page.locator('#history-open').click();
  await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'false'); await expect(rows(page)).toHaveCount(3);
  await h.publish([entry(12), entry(10)]); await expect(rows(page)).toHaveCount(3);
  await page.locator('#history-close').click(); await page.locator('#history-open').click(); await expect(rows(page)).toHaveCount(3);
  expect(h.state.errors).toEqual([]);
});
test('reading preserves an open draft and does not acknowledge a new question', async ({ page }) => {
  const h = await mount(page); await page.locator('#planning-open').click();
  await expect.poll(() => h.state.shown).toEqual(['11']); await page.locator('[data-mutation="root"]').click();
  await page.locator('#history-open').click();
  await expect(page.locator('#planning-confirm')).toBeDisabled();
  await h.publish([entry(10)]); await page.locator('#history-close').click();
  await expect(page.locator('#history-open')).toBeFocused();
  await expect(page.locator('#planning-selection')).toHaveText('Creature 1 · Warden');
  await expect(page.locator('#planning-confirm')).toBeEnabled();
  await page.locator('#history-open').click();
  await h.publish([entry(11)], { waitingAsked: 20 }); await expect(rows(page)).toHaveCount(2);
  await expect.poll(() => h.state.shown).toEqual(['11']); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('new events preserve expanded details, keyboard focus and reading position', async ({ page }) => {
  const h = await mount(page, Array.from({ length: 25 }, (_, i) => entry(i + 10)));
  await page.locator('#history-open').click(); const first = rows(page).first();
  await first.locator('summary').click(); await first.locator('summary').focus();
  const scroll = await page.locator('#history-list').evaluate(node => node.scrollTop);
  await h.publish([entry(35)]); await expect(rows(page)).toHaveCount(26);
  await expect(first).toHaveAttribute('open', ''); await expect(first.locator('summary')).toBeFocused();
  expect(await page.locator('#history-list').evaluate(node => node.scrollTop)).toBe(scroll);
  await expect(page.locator('#history-new')).toHaveText(/^1 new events? · Latest$/);
  await page.locator('#history-new').click(); await expect(page.locator('#history-new')).toBeHidden();
  await expect.poll(() => page.locator('#history-list').evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight)).toBeLessThan(2);
  expect(h.state.errors).toEqual([]);
});
for (const reason of ['hidden', 'revoked']) test(`${reason} erases all journal surfaces and pending updates`, async ({ page }) => {
  const h = await mount(page); await page.locator('#history-open').click();
  if (reason === 'hidden') await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  if (reason === 'revoked') { h.state.status = 403; await page.evaluate(() => window.notifyBattle()); }
  await expect(rows(page)).toHaveCount(0); await expect(page.locator('#history-dialog')).toBeHidden();
  await expect(page.locator('#history-open')).not.toHaveAttribute('title');
  await expect(page.locator('#history-open')).toBeDisabled();
  // One jump past every timer pending now, which fires each once: a callback that was not fenced would fill the journal (#784).
  await page.clock.fastForward(3000); await expect(rows(page)).toHaveCount(0); expect(h.state.errors).toEqual([]);
});
test('two-round retention is explicit and capped while viewport controls stay reachable', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Viewport sweep runs once.');
  const h = await mount(page, Array.from({ length: 205 }, (_, i) => entry(i + 1)));
  for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size); await page.clock.runFor(150); await fitsViewport(page, '#history-open, #help-open, #settings');
    await page.locator('#history-open').click(); await expect(rows(page)).toHaveCount(200);
    await expect(page.locator('#history-limit')).toContainText('Older entries are not included');
    await fitsViewport(page, '#history-close'); await page.locator('#history-close').click();
  }
  await h.publish([], { board: { ...h.state.view.board, roundNumber: 4 } });
  await page.locator('#history-open').click(); await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('#history-empty')).toBeVisible(); expect(h.state.errors).toEqual([]);
});

test('a selected spell and field target survive reading the journal', async ({ page }) => {
  const h = await mount(page);
  await h.publish([], { board: { ...h.state.view.board, phase: 'Combat', subPhase: 'Activation' },
    waitingFor: 'Action', waitingAsked: 12, options: { action: { creature: 1,
      spells: [{ spell: 'strike', legalTargets: { candidates: [4, 5, 6], minTargets: 1, maxTargets: 1 } }] } } });
  await openSpells(page); await page.locator('[data-spell="strike"]').click();
  await page.locator('[data-creature="4"]').click(); await expect(page.locator('#combat-confirm')).toBeEnabled();
  await page.locator('#history-open').click(); await expect(page.locator('#combat-confirm')).toBeDisabled();
  await h.publish([entry(10)]); await page.locator('#history-close').click();
  await expect(page.locator('[data-creature="4"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#combat-confirm')).toBeEnabled();
  await expect(page.locator('#history-open')).toBeFocused();
  await expect.poll(() => h.state.shown).toEqual(['12']); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('an opponent\'s actions arriving while the journal is open are written there, and wait to play until it closes', async ({ page }) => {
  const h = await mount(page); await page.locator('#history-open').click();
  await h.publish([entry(11), entry(12)]); await expect(rows(page)).toHaveCount(3);
  // Nothing plays under the journal (ADR 0144): the actions wait, unplayed, for the field.
  await expect(page.locator('#battle')).toHaveAttribute('data-reading', 'true'); await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '');
  await page.locator('#history-close').click();
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '11');
  await expect(page.locator('#reading-kind')).toContainText("Opponent's action");
  expect(h.state.errors).toEqual([]);
});
// The count beside a reading card's eyebrow wraps whole (#1392): the dot stays with the words before it and the number
// with its noun, at 320 px `OPPONENT'S ACTION ·` over `1 MORE`, never `· 1` over `MORE`.
test('the reading card\'s count keeps its number with its noun', async ({ page }) => {
  const h = await mount(page); await h.publish([entry(11), entry(12)]);
  await expect(page.locator('#reading-kind')).toHaveText("Opponent's action\u00a0· 1\u00a0more");
  const lines = await page.locator('#reading-kind').evaluate(node => {
    const range = document.createRange(), text = node.firstChild, at = text.data.indexOf('1\u00a0more');
    range.setStart(text, at); range.setEnd(text, at + '1\u00a0more'.length);
    return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
  });
  expect(lines).toBe(1); expect(h.state.errors).toEqual([]);
});
test('the action result opens the journal over itself and takes the focus back', async ({ page }) => {
  const h = await mount(page); await h.publish([entry(11)]);
  // The opponent's action is read to its end and confirmed with OK (ADR 0139).
  await expect(page.locator('#battle')).toHaveAttribute('data-sequence', '11');
  // From the windup's timer to the impact's, rather than every software frame between them (#784).
  await page.clock.fastForward(WINDUP_MS); await page.clock.fastForward(IMPACT_MS);
  await page.locator('#playback-next').click(); await page.locator('#playback-result').click();
  await expect(page.locator('#result-dialog')).toBeVisible();
  // The last result is drawn as the journal draws a cast: whose, which spell, the crit, and the chips by target.
  const card = page.locator('#result-dialog .result-card');
  await expect(card).toHaveAttribute('data-kind', 'incoming'); await expect(card).toHaveAttribute('data-status', 'Critical');
  await expect(card.locator('.result-card-who')).toHaveText('Creature 4'); await expect(card.locator('.result-card-what')).toHaveText('Strike');
  await expect(card.locator('.result-card-status')).toHaveText('Crit'); await expect(card.locator('.result-card-target')).toHaveText('Creature 1');
  await expect(card.locator('.effect-chip')).toHaveCount(1);
  await fitsViewport(page, '#result-dialog [data-history-open], #result-dialog .close');
  await page.screenshot({ path: test.info().outputPath('last-result.png') });
  await page.locator('#result-dialog [data-history-open]').click(); await expect(rows(page)).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#result-dialog [data-history-open]')).toBeFocused();
  await expect(page.locator('#result-dialog')).toBeVisible(); await expect(page.locator('#history-dialog')).toBeHidden();
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('upkeep ticks, reveals and phase markers read beside the attacks', async ({ page }) => {
  const h = await mount(page, [
    { sequence: 8, event: { kind: 'RoundStarted', roundId: 2 } },
    { sequence: 9, event: { kind: 'OngoingEffectsApplied', roundId: 2, energyRegenerationTicks: [], regenerationTicks: [], bleedTicks: [{ creature: 1, damage: 2 }] } },
    { sequence: 10, event: { kind: 'ActionRevealed', roundId: 2, action: { actor: 4, spell: 'strike', targets: [1] } } },
    entry(11)]);
  await page.locator('#history-open').click();
  await expect(page.locator('#history-list [data-sequence]')).toHaveCount(4);
  await expect(page.locator('#history-list [data-sequence="8"]')).toHaveClass(/history-marker/);
  await expect(page.locator('#history-list [data-sequence="8"] summary')).toHaveCount(0);
  await expect(page.locator('#history-list [data-sequence="8"]')).toContainText('Round begins');
  const upkeep = page.locator('#history-list [data-sequence="9"]'); await upkeep.locator('summary').click();
  await expect(upkeep.locator('[data-tone="harm"]')).toHaveText('Creature 1 (Your team) · Ongoing damage −2 HP');
  await expect(page.locator('#history-list [data-sequence="10"] summary')).toContainText('Creature 4 (Opponent) · reveals Strike');
  await expect(page.locator('#history-range')).toHaveText('Loaded round 2 · 4 events');
  expect(h.state.errors).toEqual([]);
});

test('ordinary energy history keeps actual gains, zero gains and the order before ongoing ticks', async ({ page }) => {
  const energy = { sequence: 7, event: { kind: 'RoundEnergyGranted', roundId: 2, grants: [
    { creature: 1, baseRequested: 4, passiveRequested: 1, gained: 3, before: 7, after: 10 },
    { creature: 4, baseRequested: 0, passiveRequested: 0, gained: 0, before: 2, after: 2 },
  ] } };
  const h = await mount(page, [energy, { sequence: 8, event: { kind: 'OngoingEffectsApplied', roundId: 2,
    energyRegenerationTicks: [], regenerationTicks: [], bleedTicks: [{ creature: 1, damage: 7 }] } }]);
  await page.locator('#history-open').click(); await expect(rows(page)).toHaveCount(2);
  await rows(page).first().locator('summary').click();
  await expect(rows(page).first()).toContainText('Round start · energy');
  await expect(rows(page).first().locator('[data-tone="energy"]')).toHaveCount(2);
  await expect(rows(page).first()).toContainText('+3 energy · 7 → 10 (base 4, passive 1)');
  await expect(rows(page).first()).toContainText('+0 energy · 2 → 2 (base 0, passive 0)');
  await expect(rows(page).first()).toContainText('Creature 4 (Opponent)');
  await rows(page).nth(1).locator('summary').click();
  await expect(rows(page).nth(1)).toContainText('Round start · ongoing effects');
  await expect(rows(page).nth(1).locator('[data-tone="harm"]')).toHaveText('Creature 1 (Your team) · Ongoing damage −7 HP');
  await h.publish([energy]); await expect(rows(page)).toHaveCount(2);
  expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});

test('filters distinguish no match from no history and details use exact boundaries while the live round advances', async ({ page }, info) => {
  const h = await mount(page, [entry(10), entry(11)]); await page.locator('#history-open').click();
  await page.locator('#history-filters > summary').click();
  await page.locator('#history-filter-team').selectOption('Opponent'); await expect(rows(page)).toHaveCount(2);
  await page.locator('#history-filter-creature').selectOption('1'); await expect(rows(page)).toHaveCount(2);
  await page.locator('#history-filter-round').selectOption('2');
  await page.locator('#history-filter-kind').selectOption('CombatActionResolved');
  await rows(page).first().locator('summary').click(); await rows(page).first().getByRole('button', { name: 'Inspect event' }).click();
  await expect(page.locator('#history-detail')).toContainText('Caster and spell'); await expect(page.locator('#history-detail')).toContainText('Applied effects');
  await expect(page.locator('.history-creature').first()).toContainText('13/20 HP');
  await page.locator('#history-before').click(); await expect(page.locator('.history-creature').first()).toContainText('20/20 HP');
  await h.publish([{ sequence: 20, event: { kind: 'RoundStarted', roundId: 5 } }], { board: { ...h.state.view.board, roundNumber: 5, allies: [creature(1, 1), ...roster.slice(1, 3)] } });
  await expect(page.locator('#round-number')).toHaveText('05'); await expect(page.locator('.history-creature').first()).toContainText('20/20 HP');
  await expect(page.locator('#history-before')).toBeFocused();
  await page.locator('#history-next').click(); await expect(page.locator('#history-detail')).toContainText('event 11');
  await page.locator('#history-previous').click(); await expect(page.locator('#history-detail')).toContainText('event 10');
  await page.locator('#history-filters > summary').click();
  await fitsViewport(page, '#history-close, #history-latest');
  await page.screenshot({ path: info.outputPath('history-review.jpg'), type: 'jpeg', quality: 85 });
  await page.locator('#history-back').click(); await page.locator('#history-filters > summary').click();
  await page.locator('#history-filter-kind').selectOption('RoundStarted'); await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('#history-empty')).toContainText('No events match');
  await page.locator('#history-latest:visible, #history-new:visible').click(); await expect(page.locator('#history-review')).toBeHidden();
  await expect(page.locator('#history-list')).toContainText('Round begins');
  expect(h.state.shown).toEqual([]); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('older history can arrive after a live update without moving its cursor or the battlefield backwards', async ({ page }) => {
  const h = await mount(page); h.state.historyFeed = [{ ...entry(1), event: { ...entry(1).event, roundId: 1 } }];
  let release; h.state.historyGate = new Promise(resolve => { release = resolve; });
  await page.locator('#history-open').click(); await page.locator('#history-earlier').click(); await expect(page.locator('#history-earlier')).toBeDisabled();
  await h.publish([entry(30)], { board: { ...h.state.view.board, roundNumber: 3 } });
  await expect(page.locator('#round-number')).toHaveText('03'); release();
  await expect(page.locator('#history-list [data-sequence="1"]')).toHaveCount(1);
  await expect(page.locator('#round-number')).toHaveText('03'); await expect(page.locator('#history-latest')).toContainText('1 new');
  await h.publish([entry(31)]); await expect.poll(() => h.state.reads.includes('?since=31')).toBe(true);
  await expect(page.locator('#history-list [data-sequence="1"]')).toHaveCount(1);
  await page.locator('#history-latest').click(); await expect(page.locator('#history-list [data-sequence="31"]')).toHaveCount(1);
  expect(h.state.reads.filter(query => query === '').length).toBe(2); expect(h.state.shown).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('historical loading reports failure, supports retry, and a legacy event never shows current creature stats', async ({ page }) => {
  const h = await mount(page); h.state.historyFeed = [{ ...entry(1), event: { ...entry(1).event, frame: undefined, roundId: 1 } }]; h.state.historyStatus = 503;
  await page.locator('#history-open').click(); await page.locator('#history-earlier').click();
  await expect(page.locator('#history-load-error')).toContainText('History unavailable'); await expect(rows(page)).toHaveCount(1);
  h.state.historyStatus = 200; await page.locator('#history-earlier').click();
  await expect(page.locator('#history-load-error')).toBeEmpty(); await expect(page.locator('#history-earlier')).toHaveText('Beginning of available history');
  await rows(page).locator('summary').click(); await rows(page).getByRole('button', { name: 'Inspect event' }).click();
  await expect(page.locator('#history-detail')).toContainText('Historical battlefield unavailable'); await expect(page.locator('.history-creature')).toHaveCount(0);
  await expect(page.locator('#history-before')).toBeDisabled(); expect(h.state.errors).toEqual([]);
});
test('access loss erases historical filters, review and late history responses', async ({ page }) => {
  const h = await mount(page); h.state.historyFeed = [entry(1)]; let release;
  h.state.historyGate = new Promise(resolve => { release = resolve; });
  await page.locator('#history-open').click(); await rows(page).locator('summary').click(); await rows(page).getByRole('button', { name: 'Inspect event' }).click();
  await page.locator('#history-earlier').click(); h.state.status = 403; await h.publish([]);
  await expect(page.locator('#history-dialog')).toBeHidden(); release(); await page.clock.runFor(100);
  await expect(page.locator('#history-detail')).toBeEmpty(); await expect(page.locator('#history-filter-creature option')).toHaveCount(1);
  await expect(rows(page)).toHaveCount(0); expect(h.state.errors).toEqual([]);
});
test('reload makes earlier rounds available through an explicit seat history read', async ({ page }) => {
  const h = await mount(page); h.state.view.board.roundNumber = 6;
  const old = { ...entry(1), event: { ...entry(1).event, roundId: 1 } }, recent = { ...entry(50), event: { ...entry(50).event, roundId: 6 } };
  h.state.view.feed = [old, recent]; h.state.view.feedNext = 51;
  await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true'); await expect(page.locator('#loading')).toBeHidden(); await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live');
  await page.locator('#history-open').click(); await expect(page.locator('#history-list [data-sequence="1"]')).toHaveCount(0);
  h.state.historyFeed = [old, recent]; await page.locator('#history-earlier').click();
  // The reloaded page opened the mutation tree again (ADR 0138); the history reads acknowledged nothing.
  await expect(page.locator('#history-list [data-sequence="1"]')).toHaveCount(1); await expect.poll(() => h.state.shown).toEqual(['11']); expect(h.state.errors).toEqual([]);
});
test('unread counts stay reachable in the closed journal launcher and clear when it is opened', async ({ page }) => {
  const h = await mount(page);
  await h.publish(Array.from({ length: 1000 }, (_, index) => ({ sequence: 20 + index, event: { kind: 'RoundEnded', roundId: 2 } })));
  await expect(page.locator('#history-unread')).toContainText('1000');
  await expect(page.locator('#history-open')).toHaveAccessibleDescription(/1000 new/);
  const bounds = await page.locator('#history-open').evaluate(node => ({ button: node.getBoundingClientRect().toJSON(), header: node.closest('header').getBoundingClientRect().toJSON() }));
  expect(bounds.button.top).toBeGreaterThanOrEqual(bounds.header.top); expect(bounds.button.bottom).toBeLessThanOrEqual(bounds.header.bottom);
  await page.locator('#history-open').click(); await expect(page.locator('#history-unread')).toBeEmpty();
  expect(h.state.shown).toEqual([]); expect(h.state.errors).toEqual([]);
});
test('Back returns focus to the inspected row and the kind filter speaks player words', async ({ page }) => {
  const h = await mount(page, [entry(10), entry(11), { sequence: 12, event: { kind: 'RoundStarted', roundId: 2 } }]);
  await page.locator('#history-open').click();
  const second = page.locator('#history-list [data-sequence="11"]');
  await second.locator('summary').click(); await second.getByRole('button', { name: 'Inspect event' }).click();
  await page.locator('#history-back').click(); await expect(second.locator('summary')).toBeFocused();
  await page.locator('#history-filters > summary').click();
  await expect(page.locator('#history-filter-kind option')).toHaveText(['All event kinds', 'Spells cast', 'Rounds begun']);
  expect(h.state.errors).toEqual([]);
});
test('a covered question stays unacknowledged while an event is inspected and earlier rounds load', async ({ page }) => {
  const h = await mount(page); h.state.historyFeed = [{ ...entry(1), event: { ...entry(1).event, roundId: 1 } }];
  await page.locator('#planning-open').click(); await expect.poll(() => h.state.shown).toEqual(['11']);
  await page.locator('#history-open').click();
  await rows(page).first().locator('summary').click(); await rows(page).first().getByRole('button', { name: 'Inspect event' }).click();
  await page.locator('#history-earlier').click(); await expect(page.locator('#history-list [data-sequence="1"]')).toHaveCount(1);
  await h.publish([], { waitingAsked: 12 }); await page.clock.runFor(200);
  await expect.poll(() => h.state.shown).toEqual(['11']); expect(h.state.writes).toEqual([]); expect(h.state.errors).toEqual([]);
});

// Every control a player taps in the journal holds 44 px (.claude/rules/pages.md, #1029): Summary / All events, a
// round's All events, a cast line, and the controls of All events with a row opened. The footer stays in reach.
test('every control of the journal is at least 44 px, and its footer stays in reach', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('downfall.battle.history-view.v1'));
  const h = await mount(page, [{ sequence: 9, event: { kind: 'PurchasesRevealed', roundId: 2, choices: [{ creature: 1, tier: 'root' }, { creature: 4, tier: 'root' }] } },
    entry(10)]);
  // A loaded runner measures the window while it still rises (#1114): under a fractional translate a 44 px control
  // can read 43.99. The entrance is slowed here so that a run that does not wait for its end always fails.
  await page.addStyleTag({ content: ':root { --motion-normal: 1500ms; }' });
  await page.locator('#history-open').click();
  await expect(page.locator('#history-dialog')).toHaveAttribute('data-view', 'summary');
  await expect(page.locator('.summary-mutations li')).toHaveCount(2);
  // A measure taken while the window still moves is no measure: what moves is named with what is small.
  const small = () => page.evaluate(() => [
    ...document.getElementById('history-dialog').getAnimations({ subtree: true })
      .filter(one => one.playState === 'running' && Number.isFinite(one.effect?.getComputedTiming().endTime))
      .map(one => `moving ${one.transitionProperty ?? one.animationName}`),
    ...[...document.querySelectorAll('#history-dialog :is(button, a[href], select, input, summary)')]
      .filter(one => one.checkVisibility({ visibilityProperty: true }) && !one.closest('[hidden]'))
      .map(one => [one.getAttribute('aria-label') || one.textContent.trim() || one.id, one.getBoundingClientRect()])
      .filter(([, box]) => box.width > 1 && (box.height < 44 || box.width < 44)).map(([name, box]) => `${name} ${Math.round(box.width)}×${Math.round(box.height)}`)]);
  await settled(page.locator('#history-dialog'));
  expect(await small(), 'the summary').toEqual([]);
  await fitsViewport(page, '#history-close');
  await page.locator('#history-mode-events').click();
  await page.locator('#history-filters > summary').click();
  await page.locator('#history-list details summary').first().click();
  await settled(page.locator('#history-dialog'));
  expect(await small(), 'All events').toEqual([]);
  await fitsViewport(page, '#history-close');
  expect(h.state.errors).toEqual([]);
});
