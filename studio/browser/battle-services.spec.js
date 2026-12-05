import { test, expect } from '@playwright/test';
import { returningBattlePlayer, matchResult, withoutCanvas } from './battle-help-fixture.js';
import { fitsViewport, settled } from './fit.js';
import { servePageArt } from './battle-spells-fixture.js';
test.beforeEach(returningBattlePlayer);
const creature = (id, health) => ({ id, name: `Creature ${id}`, health, maxHealth: 30, energy: 2, totalDefense: 1,
  currentInitiative: 5, isAlive: health > 0, conditions: [], knownSpells: [], acquiredTiers: [] });
async function mount(page, { over = true, recording = true, outcome = { winner: 'player1', reason: 'Elimination' }, both = false, account = null, permission = 'default', unsupported = false,
  opponent = undefined, friends = [], rematch = { status: 201, json: { seats: [{ seat: 'player1', token: 'next' }] } }, feed = [] } = {}) {
  const state = { status: 200, writes: [], reads: [], errors: [], view: { over, recording, outcome,
    waitingFor: null, feed, feedNext: feed.length, board: { slot: 'Player1', roundNumber: 7, phase: 'Combat', subPhase: 'Activation',
      allies: [creature(1, 17), creature(2, 4), creature(3, 0)], enemies: [creature(4, 0), creature(5, 0), creature(6, 0)], timeline: [] } } };
  page.on('pageerror', error => state.errors.push(error.message));
  if (over) await withoutCanvas({ context: page.context() });
  await page.addInitScript(({ both, permission, unsupported }) => {
    localStorage.setItem('downfall.table.seats', JSON.stringify(both ? { player1: 'first', player2: 'second' } : { player1: 'first' }));
    window.serviceCalls = []; let subscription = null;
    const registration = { pushManager: { getSubscription: async () => subscription, subscribe: async () => {
      window.serviceCalls.push('subscribe'); return subscription = { options: { applicationServerKey: new Uint8Array([1, 2, 3]) }, toJSON: () => ({ endpoint: 'fixture' }), unsubscribe: async () => { subscription = null; } };
    } }, showNotification: async () => window.serviceCalls.push('page-test'), getNotifications: async () => [{ tag: 'test:page' }] };
    Object.defineProperty(window, 'Notification', { configurable: true, value: { permission, requestPermission: async () => {
      window.serviceCalls.push('permission'); Notification.permission = 'granted'; return 'granted';
    } } });
    if (unsupported) delete window.PushManager;
    else {
      window.PushManager = function () {};
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register: async () => registration, ready: Promise.resolve(registration), addEventListener() {} } });
    }
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: () => window.serviceCalls.push('vibrate') });
    const original = fetch;
    window.fetch = (url, options) => String(url).endsWith('/events') ? Promise.resolve(new Response(new ReadableStream({ start(controller) {
      // A host says it is still there every twenty seconds (ADR 0119): without it the page takes a quiet stream for a
      // dropped one after 45 seconds (ADR 0164) and opens another, and a long test would notify the closed one.
      const alive = setInterval(() => { try { controller.enqueue(new TextEncoder().encode(': keep-alive\n\n')); } catch { clearInterval(alive); } }, 20000);
      window.notifyBattle = () => controller.enqueue(new TextEncoder().encode('event: changed\ndata: 1\n\n'));
    } }), { headers: { 'Content-Type': 'text/event-stream' } })) : original(url, options);
  }, { both, permission, unsupported });
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()); state.reads.push({ path: url.pathname, query: url.search, token: req.headers()['x-seat-token'] });
    // The seat's seen mark (ADR 0194) is its own word, not a decision, and is answered as the host answers it.
    if (url.pathname.endsWith('/seen')) return route.fulfill({ json: { seen: { sequence: 0, at: new Date().toISOString() } } });
    if (req.method() !== 'GET' && !url.pathname.endsWith('/resume')) state.writes.push({ path: url.pathname, method: req.method(), body: req.postDataJSON(), token: req.headers()['x-seat-token'] });
    if (url.pathname === '/api/me') return route.fulfill({ json: { accounts: 'dev', account } });
    if (url.pathname === '/api/friends') return route.fulfill({ json: { friends, incoming: [], outgoing: [] } });
    if (url.pathname === '/api/lobby/tables') return route.fulfill(rematch);
    // The table as the lobby names its seats, when the test names an opponent (`null`: a shared device).
    const named = opponent === undefined ? {} : { seats: [{ seat: 'player1', kind: 'person', name: 'Mark', account: 'acct_markmarkmarkmarkm' }, ...(opponent ? [opponent] : [{ seat: 'player2', kind: 'person', name: 'Mark' }])] };
    if (url.pathname.endsWith('/resume')) return route.fulfill({ json: { tables: [{ table: { id: 'one', format: '3v3', ...named }, seats: [{ seat: 'player1', token: 'first' }, ...(both ? [{ seat: 'player2', token: 'second' }] : [])] }] } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards: [], packages: [] } });
    if (url.pathname === '/api/lobby/push') return route.fulfill({ json: { publicKey: 'AQID' } });
    if (url.pathname === '/api/lobby/push/test') return route.fulfill({ json: { message: 'Sent.' } });
    if (url.pathname === '/api/notes') return route.fulfill({ status: 204 });
    if (url.pathname === '/api/seat/player1') return route.fulfill({ status: state.status, json: state.view });
    return route.fulfill({ status: 500 });
  });
  await page.goto('/table/battle.html'); await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  if (!both) { await expect(page.locator('#loading')).toBeHidden(); await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live'); if (over) await closeResult(page); }
  return state;
}
// A finished match opens its result by itself once (ADR 0145); a test that wants the field closes it first.
async function closeResult(page) {
  await expect(page.locator('#match-dialog')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(page.locator('#match-dialog')).toBeHidden();
}
for (const [winner, reason, title] of [['player1', 'Elimination', 'Victory'], ['player2', 'Concession', 'Defeat'], [null, 'RoundCap', 'Draw']]) {
  test(`final ${title} uses the host reason and public survivors`, async ({ page }, info) => {
    const h = await mount(page, { outcome: { winner, reason } }); await matchResult(page);
    await expect(page.locator('#match-title')).toHaveText(title); await expect(page.locator('#match-eyebrow')).toHaveText('MATCH COMPLETE · ROUND 7');
    // Each team is a card of who stands and the health it kept; its whole line is the card's accessible name.
    await expect(page.locator('#match-stats .match-team[data-side="ally"]')).toHaveAttribute('aria-label', 'Your team: 2/3 standing · 21 HP');
    await expect(page.locator('#match-stats .match-team[data-side="enemy"]')).toHaveAttribute('aria-label', 'Opponent: 0/3 standing · 0 HP');
    await expect(page.locator('#match-stats .match-team[data-side="ally"] .match-team-hp')).toHaveText('21 / 90 HP');
    // History is the field's header's; the card ends on replay and the lobby, by that one name.
    await expect(page.locator('#match-dialog [data-history-open]')).toHaveCount(0);
    await expect(page.locator('#match-lobby')).toHaveText('Lobby'); await expect(page.locator('#match-lobby')).toHaveAttribute('href', '/');
    await expect(page.locator('#match-rematch')).toBeHidden();
    // A tutorial's Play again and Leave the tutorial are no part of a game's result (tutorial-follow-ups-plan.md T1).
    await expect(page.locator('#match-again')).toBeHidden(); await expect(page.locator('#match-leave')).toBeHidden();
    await fitsViewport(page, '#match-replay, #match-lobby, #match-dialog [aria-label="Close match result"]');
    await page.screenshot({ path: info.outputPath('final-result-fixture.jpg'), type: 'jpeg', quality: 85 });
    expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
  });
}
test('the result opens on the ground the last blow left, the verdict on its dark side and the close on its own fill', async ({ page }, info) => {
  await servePageArt(page);
  const h = await mount(page); await matchResult(page);
  // docs/art/scene-paintings-plan.md, S11: a head above the verdict, its words on the end side, the crest gone.
  const header = page.locator('#match-dialog > .match-header');
  await expect(header).toHaveClass(/scene-head/); await expect(header).toHaveAttribute('data-side', 'end');
  const picture = header.locator('img[data-scene]');
  await expect(picture).toHaveAttribute('src', /page-art\/crushing-stomp-aftermath-/); await expect(picture).toHaveAttribute('alt', '');
  await expect(picture).toHaveAttribute('loading', 'lazy');
  await expect.poll(() => picture.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  // Its sizes are the window's real width (a dialog is held 2em and 6 px inside the screen): a phone takes the file the
  // budget counts, never the wide screen's.
  const drawn = await picture.evaluate(image => [image.getBoundingClientRect().width, Number(/-(\d+)\.[0-9a-f]+\.webp$/.exec(image.currentSrc)[1]), devicePixelRatio]);
  expect(drawn[1]).toBeGreaterThanOrEqual(Math.round(drawn[0] * drawn[2] * 0.9));
  expect(drawn[1]).toBeLessThanOrEqual(Math.max(drawn[0] * drawn[2] * 1.25, 620));
  await expect(page.locator('.match-crest')).toHaveCount(0); await expect(page.locator('#match-title')).toHaveText('Victory');
  const [close, title] = await Promise.all([page.locator('#match-dialog .match-close').boundingBox(), page.locator('#match-title').boundingBox()]);
  expect(close.x + close.width).toBeLessThanOrEqual(title.x);
  expect(await page.locator('#match-dialog .match-close').evaluate(one => { const box = one.getBoundingClientRect(); return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === one; })).toBe(true);
  // The words keep inside the band at every width: they wrap rather than run off its edge.
  const [words, band] = await Promise.all([header.locator('.scene-words').boundingBox(), header.boundingBox()]);
  expect(words.x + words.width).toBeLessThanOrEqual(band.x + band.width + 1);
  await fitsViewport(page, '#match-replay, #match-lobby, #match-dialog [aria-label="Close match result"]');
  await page.screenshot({ path: info.outputPath('result-head.png') });
  expect(h.writes).toEqual([]); expect(h.errors).toEqual([]);
});
// A match's public feed as the host serves it: three casts, one fully blocked, and an upkeep whose bleed finishes a creature.
const hit = (sequence, actor, target, amount, { blocked = 0, dies = false, bleed = false } = {}) => ({ sequence, round: 2, event: { kind: 'CombatActionResolved',
  resolution: { action: { actor, spell: 'spell:strike:v1', targets: [target] }, fizzled: false, isCritical: amount > 8,
    outcomes: [{ kind: 'DamageOutcome', target, amount, blocked, onCaster: false }, ...(bleed ? [{ kind: 'ConditionOutcome', target, effect: { kind: 'Bleed' } }] : [])] },
  appliedOutcomes: amount ? [{ kind: 'DamageOutcome', target, amount, onCaster: false }] : [],
  frame: { before: [creature(target, 30)], after: [creature(target, dies ? 0 : 10)], timeline: [], rollOffs: [] } } });
const reported = [hit(1, 1, 4, 12, { dies: true }), hit(2, 2, 5, 0, { blocked: 3 }), hit(3, 1, 5, 9, { blocked: 1, bleed: true }), hit(4, 5, 3, 8, { dies: true }),
  { sequence: 5, round: 3, event: { kind: 'OngoingEffectsApplied', regenerationTicks: [{ creature: 2, healed: 2, shares: [{ source: { caster: 2, spell: 'spell:mend:v1' }, amount: 2 }] }],
    bleedTicks: [{ creature: 5, damage: 4, shares: [{ source: { caster: 1, spell: 'spell:strike:v1' }, amount: 4 }] }], energyRegenerationTicks: [] } },
  hit(6, 2, 6, 14, { dies: true })];
test('the result reports what each creature did, its creature of the match first', async ({ page }, info) => {
  const h = await mount(page, { feed: reported }); await matchResult(page);
  const report = page.locator('#match-report');
  await expect(report).toBeVisible();
  await expect(page.locator('#match-mvp')).toContainText('Creature 1'); await expect(page.locator('#match-mvp')).toContainText('25 damage · 2 KO');
  // Drawn as it ended the match, with the illustration its mutations gave it (the base one here, none bought).
  await expect(page.locator('#match-mvp img')).toHaveAttribute('src', 'battle-art/evolutions/base-creature.webp');
  const first = page.locator('.match-report-table[data-side="ally"] tr[data-report-creature="1"]');
  await expect(first.locator('td').nth(0)).toContainText('25'); await expect(first.locator('td').nth(0)).toContainText('4 bleed');
  await expect(first).toHaveAttribute('data-mvp', 'true');
  // The Ghoul's own defense blocked one hit whole and a point of the next; the second creature regenerated itself.
  const struck = page.locator('.match-report-table[data-side="enemy"] tr[data-report-creature="5"]');
  await expect(struck.locator('td').nth(3)).toHaveText('4'); await expect(struck.locator('td').nth(2)).toHaveText('13');
  // Finished at the upkeep by the first creature's bleed, which the first creature is credited with.
  await expect(first.locator('td').nth(4)).toHaveText('2');
  await expect(page.locator('.match-report-table[data-side="ally"] tr[data-report-creature="2"] td').nth(1)).toContainText('2 regen');
  await expect(page.locator('.match-report-table[data-side="ally"] tr[data-report-creature="3"]')).toHaveAttribute('data-fallen', 'true');
  await expect(page.locator('.match-report-table[data-side="ally"] tfoot td').nth(4)).toHaveText('3');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await fitsViewport(page, '#match-replay, #match-lobby');
  await page.screenshot({ path: info.outputPath('battle-report.png') });
  expect(h.errors).toEqual([]);
});
test('an illustration that does not load leaves the creature\'s figure in the zoom, not an empty picture', async ({ page }) => {
  await page.route('**/battle-art/evolutions/**', route => route.fulfill({ status: 404, body: '' }));
  await mount(page, { feed: reported }); await matchResult(page);

  await page.locator('.match-report-table[data-side="ally"] tr[data-report-creature="3"] .match-zoom-open').click();

  const picture = page.locator('#match-zoom-close');
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate(one => one.style.backgroundImage)).toContain('battle-art/base-creature.webp');
  await expect.poll(() => page.locator('#match-mvp img').evaluate(one => one.getAttribute('src'))).toBe('battle-art/base-creature.webp');
});
test('a creature of the report shows its illustration large, as the inspection does, and Escape gives the report back', async ({ page }, info) => {
  await mount(page, { feed: reported }); await matchResult(page);
  const zoom = page.locator('#match-zoom'), picture = page.locator('#match-zoom-close');
  // On a phone the row hides its portrait: its name is the way in.
  const fallen = page.locator('.match-report-table[data-side="ally"] tr[data-report-creature="3"] .match-zoom-open');
  await expect(fallen).toHaveAccessibleName('Creature 3 fallen show large');
  // Each creature's button is a target of 44 px, whatever its row would give it: on a phone it is the name alone (#1271).
  // Measured once the window has risen: mid-rise it reads a fraction of a pixel short (#1114).
  await settled(page.locator('#match-dialog'));
  const heights = await page.locator('#match-report-sides .match-zoom-open').evaluateAll(all => all.map(one => one.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(0);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  await fallen.click();
  await expect(zoom).toBeVisible(); await expect(picture).toBeFocused();
  await expect(picture).toHaveAccessibleName('Back to the battle report from Creature 3');
  await expect(picture).toHaveAttribute('data-defeated', 'true');
  // The illustration its mutations gave it, once loaded (the base one here, none bought).
  await expect.poll(() => picture.evaluate(one => one.style.backgroundImage)).toContain('battle-art/evolutions/base-creature.webp');
  await page.screenshot({ path: info.outputPath('report-zoom.png') });
  await page.keyboard.press('Escape');
  await expect(zoom).toBeHidden(); await expect(page.locator('#match-dialog')).toBeVisible(); await expect(fallen).toBeFocused();
  // The creature of the match zooms from its portrait; a tap on the picture gives the report back.
  await page.locator('#match-mvp .match-zoom-open').click();
  await expect(picture).toHaveAttribute('data-side', 'ally'); await expect(picture).toHaveAttribute('data-defeated', 'false');
  await expect(picture).toHaveAccessibleName(/^Back to the battle report from \S/);
  await picture.click();
  await expect(zoom).toBeHidden(); await expect(page.locator('#match-dialog')).toBeVisible();
});
test('empty replay keeps an explicit message on the result and a legacy outcome stays unknown', async ({ page }) => {
  await mount(page, { outcome: null }); await matchResult(page); await expect(page.locator('#match-title')).toHaveText('Match complete');
  await page.locator('#match-replay').click(); await expect(page.locator('#match-replay-error')).toContainText('Nothing was recorded');
  await expect(page.locator('#match-dialog')).toBeVisible(); await expect(page.locator('#replay-controls')).toBeHidden();
});
test('one accepted seat resumes without selection or a shown acknowledgement; switching clears it first', async ({ page }) => {
  // Record the initial HTML and every title change, including the asynchronous seat lookup. The card shows from the
  // first paint while the battle opens (G3), and says nothing else: no seat to choose, no button.
  await page.addInitScript(() => {
    window.accessPanelSaid = new Set();
    new MutationObserver(() => {
      const panel = document.querySelector('#loading');
      if (panel && !panel.hidden) window.accessPanelSaid.add(`${document.querySelector('#load-title')?.textContent}|${document.querySelectorAll('#seat-choices button').length}`);
    }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  });
  const h = await mount(page); await expect(page.locator('#seat-choices')).toBeEmpty();
  for (const said of await page.evaluate(() => [...window.accessPanelSaid])) expect(said).toMatch(/^Opening your battle[^|]*\|0$/);
  expect(h.reads.filter(one => one.path.startsWith('/api/seat/')).every(one => one.token === 'first' && !one.query.includes('shown='))).toBe(true);
});
test('two accepted seats stay behind explicit selection and suppress notification controls', async ({ page }) => {
  const h = await mount(page, { both: true }); await expect(page.locator('#seat-choices button')).toHaveCount(2);
  expect(h.reads.some(one => one.path.startsWith('/api/seat/'))).toBe(false);
  await page.locator('#seat-choices button').first().click(); await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live'); await closeResult(page); await page.locator('#settings').click();
  await expect(page.locator('#notices-toggle')).toHaveText('No notices with both seats here'); await expect(page.locator('#notices-toggle')).toBeDisabled();
  expect(h.writes).toEqual([]);
});
test('the battle view offers no playtest notes, misplay marks or end comment', async ({ page }) => {
  await mount(page); await page.locator('#settings').click();
  await expect(page.getByRole('button', { name: /Playtest notes|misplay/i })).toHaveCount(0);
  await page.keyboard.press('Escape'); await matchResult(page);
  await expect(page.getByRole('button', { name: /End comment/i })).toHaveCount(0); await expect(page.locator('#notes-dialog')).toHaveCount(0);
});
for (const options of [{ permission: 'denied' }, { unsupported: true }]) test(`notifications explain ${JSON.stringify(options)}`, async ({ page }) => {
  const h = await mount(page, options); await page.locator('#settings').click(); await expect(page.locator('#notices-toggle')).toBeDisabled();
  await expect(page.locator('#notices-toggle')).toHaveText(options.unsupported ? 'This browser cannot notify you' : 'Notifications are blocked');
  expect(await page.evaluate(() => window.serviceCalls)).toEqual([]); expect(h.writes).toEqual([]);
});
test('notification opt-in, diagnostic and selection haptic are explicit user actions', async ({ page }) => {
  const h = await mount(page); await page.locator('#settings').click();
  expect(await page.evaluate(() => window.serviceCalls)).toEqual([]); expect(h.writes).toEqual([]);
  await page.locator('#notices-toggle').click(); await expect(page.locator('#notices-toggle')).toHaveText('Stop notifying me');
  await page.locator('#notices-test').click(); await expect(page.locator('#notices-problem')).toContainText('Two notices');
  expect(h.writes.map(one => one.path)).toEqual(['/api/lobby/push', '/api/lobby/push/test']);
  await page.locator('#haptics').check(); await page.keyboard.press('Escape'); await page.locator('#settings').click();
  expect(await page.evaluate(() => window.serviceCalls)).toContain('vibrate');
  await expect(page.locator('#sound')).not.toBeChecked(); expect(h.errors).toEqual([]);
});
test('revoked access clears the entire result', async ({ page }) => {
  const h = await mount(page); await matchResult(page);
  h.status = 403; await page.evaluate(() => window.notifyBattle()); await expect(page.locator('#match-dialog')).toBeHidden();
  await expect(page.locator('#match-stats')).toBeEmpty();
});
test('final actions fit short landscape and portrait with readable stats', async ({ page }) => {
  await mount(page); await matchResult(page);
  for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport); await fitsViewport(page, '#match-replay, #match-dialog [aria-label="Close match result"]');
  }
});

test('a signed-in player can read a menu panel and return to the same live match in short landscape', async ({ page }, info) => {
  await page.setViewportSize({ width: 740, height: 320 });
  await mount(page, { over: false, account: { id: 'acct_one', username: 'Marc' } });
  const board = page.locator('#battle-zone');
  const before = await board.boundingBox();
  // The signed-in navigation uses the match toolbar's row, preserving the full field height.
  const withoutHeader = await page.locator('.home-header').evaluate(header => {
    header.hidden = true;
    const height = document.getElementById('battle-zone').getBoundingClientRect().height;
    header.hidden = false;
    return height;
  });
  expect(before.height).toBe(withoutHeader);
  // Signed in, Settings opens from the account menu, not the main navigation.
  await page.locator('#account-menu summary').click();
  await page.locator('#account-settings').click();
  await page.getByRole('dialog', { name: 'Settings', exact: true }).getByRole('tab', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'What we keep' })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await board.boundingBox()).toEqual(before);
  await expect(page.locator('#connection')).toHaveText(/^LIVE/);
  await fitsViewport(page, '#home-menu-toggle, #settings, #order-open');
  await page.screenshot({ path: info.outputPath('signed-in-battle-landscape.jpg'), type: 'jpeg' });
});
test('in a match the site\'s menu holds Learn to play at the widths either side of the lobby\'s fold', async ({ page }) => {
  test.skip(page.viewportSize().width < 620, 'a wide screen');
  await mount(page, { over: false, account: { id: 'acct_one', username: 'WWWWWWWWWWWWWWWWWWWW' } });
  for (const [width, height] of [[1240, 800], [1306, 800], [1307, 800], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await fitsViewport(page, '#home-menu-toggle, .home-header .account-chip, #settings');
    await page.locator('#home-menu-toggle').click();
    const learn = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Learn to play' });
    await expect(learn).toBeInViewport({ ratio: 1 });
    await expect(learn).toHaveAttribute('href', '/#learn-to-play');
    await page.locator('#home-menu-toggle').click();
  }
});
test('on a phone held upright the round\'s header is the only one: the menu and the player fold into it, History is a clock', async ({ page }, info) => {
  test.skip(page.viewportSize().width >= 620, 'a phone held upright');
  await mount(page, { over: false, account: { id: 'acct_one', username: 'Marc' } });
  const [site, round] = await Promise.all(['.home-header', '#battle .hud-top'].map(one => page.locator(one).boundingBox()));
  // One row: the site's header stands inside the round's, at its left end.
  expect(site.y).toBeGreaterThanOrEqual(round.y - 1); expect(site.y + site.height).toBeLessThanOrEqual(round.y + round.height + 1);
  await expect(page.locator('.home-header .brand')).toBeHidden();
  await fitsViewport(page, '#home-menu-toggle, .home-header .account-chip, #history-open, #help-open, #settings');
  await expect(page.locator('#history-preview')).toBeHidden();
  await page.screenshot({ path: info.outputPath('one-header.png') });
  await page.locator('#home-menu-toggle').click(); await expect(page.locator('#home-navigation')).toBeInViewport();
  await page.locator('#home-menu-toggle').click();
  await page.locator('.home-header .account-chip').click(); await expect(page.locator('.home-header .account-menu')).toBeInViewport();
});

// These tests check where a rematch goes, not the page there, which this server does not serve. A stand-in page
// answers the request, because an empty 404 loads in the headless shell but fails the navigation in a full Chrome (#741).
async function standIn(page) {
  await page.route(url => ['/battle', '/lobby'].includes(url.pathname), route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Next</title>' }));
}
test('Rematch against the bot opens the same game at once, on a new table', async ({ page }, info) => {
  const h = await mount(page, { opponent: { seat: 'player2', kind: 'bot', name: 'Lookahead' } }); await matchResult(page);
  await expect(page.locator('#match-rematch')).toHaveText('Rematch');
  await expect(page.locator('#match-lobby')).toBeVisible(); await expect(page.locator('#match-again')).toBeHidden(); await expect(page.locator('#match-leave')).toBeHidden();
  await fitsViewport(page, '#match-rematch, #match-replay, #match-lobby');
  await page.screenshot({ path: info.outputPath('final-result-rematch.jpg'), type: 'jpeg', quality: 85 });
  await standIn(page); await page.locator('#match-rematch').click();
  await page.waitForURL(/\/battle\?player1=next$/);
  expect(h.writes).toEqual([{ path: '/api/lobby/tables', method: 'POST', body: { opponent: 'bot', format: '3v3' }, token: undefined }]);
});
test('a rematch the host refuses stays on the card in its own words', async ({ page }) => {
  const h = await mount(page, { opponent: { seat: 'player2', kind: 'bot', name: 'Lookahead' },
    rematch: { status: 409, json: { message: 'You already have five games against bots in progress.' } } });
  await matchResult(page); await page.locator('#match-rematch').click();
  await expect(page.locator('#match-replay-error')).toHaveText('You already have five games against bots in progress.');
  await expect(page.locator('#match-rematch')).toBeEnabled(); await expect(page.locator('#match-dialog')).toBeVisible(); expect(h.errors).toEqual([]);
});
test('a friend is invited to the rematch at once; anyone else opens the lobby on them', async ({ page }) => {
  const friend = { seat: 'player2', kind: 'person', name: 'Bastien', account: 'acct_bastienbastienba' };
  let h = await mount(page, { opponent: friend, friends: [{ id: friend.account, username: 'Bastien' }] }); await matchResult(page);
  await expect(page.locator('#match-rematch')).toHaveText('Invite to rematch');
  await standIn(page); await page.locator('#match-rematch').click();
  await page.waitForURL(/\/battle\?player1=next$/);
  expect(h.writes).toEqual([{ path: '/api/lobby/tables', method: 'POST', body: { opponent: 'friend', friend: friend.account, format: '3v3' }, token: undefined }]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  h = await mount(page, { opponent: friend }); await matchResult(page);
  await expect(page.locator('#match-rematch')).toHaveText('Invite to rematch');
  await standIn(page); await page.locator('#match-rematch').click();
  await page.waitForURL(/\/lobby\?rematch=acct_bastienbastienba&format=3v3$/); expect(h.writes).toEqual([]);
});

// A match scenario's practice (ADR 0179): /battle?scenario=<id> resumes the account's practice or starts one from the
// cut, says so in a band over the field, and Restart the round starts it again from the cut.
async function practise(page, { signedIn = true, resumed = false, asked = false } = {}) {
  const state = { asked: [], errors: [] };
  page.on('pageerror', error => state.errors.push(error.message));
  const view = { over: false, recording: false, waitingFor: null, feed: [], feedNext: 0, practice: { scenario: 'sc-1', title: 'Bleed after a stun', goal: 'Keep Creature 5 alive', round: 4 },
    board: { slot: 'Player2', roundNumber: 4, phase: 'Planning', subPhase: 'Speed', allies: [creature(4, 20), creature(5, 9)], enemies: [creature(1, 18), creature(2, 12)], timeline: [], speedChoices: [] } };
  if (asked) Object.assign(view, { waitingFor: 'Speed', waitingAsked: 3, waitingCreature: 4, options: { speed: { missing: [4, 5] } } });
  let opened = resumed ? 1 : 0;
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.pathname === '/api/scenarios/sc-1/practice') {
      state.asked.push(req.method());
      if (!signedIn) return route.fulfill({ status: 401, json: { error: 'Account.SignInRequired', message: 'Sign in to practise a scenario.' } });
      if (req.method() === 'GET' && opened === 0) return route.fulfill({ status: 404, json: { error: 'Scenario.NoPractice', message: 'None.' } });
      if (req.method() === 'POST') opened++;
      return route.fulfill({ json: { seat: 'player2', token: `practice-${opened}`, table: { id: 'practice-sc-1', format: '2v2', seats: [{ seat: 'player2', name: 'Learner', kind: 'person' }, { seat: 'player1', name: 'Recorded opponent', kind: 'bot' }] }, practice: view.practice } });
    }
    if (url.pathname === '/api/me') return route.fulfill({ json: { accounts: 'dev', account: signedIn ? { id: 'acct_learnerlearnerlea', username: 'Learner' } : null } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards: [], packages: [] } });
    if (url.pathname === '/api/seat/player2') { state.asked.push(`seat:${req.headers()['x-seat-token']}`); return route.fulfill({ json: view }); }
    if (url.pathname.endsWith('/events')) return route.fulfill({ status: 204 });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto('/table/battle.html?scenario=sc-1');
  return state;
}
test('a scenario opens as practice from its cut, says so over the field, and restarts from the cut', async ({ page }, info) => {
  const state = await practise(page);
  const band = page.locator('#practice-band');
  await expect(band).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#practice-title')).toHaveText('Bleed after a stun');
  await expect(page.locator('#practice-detail')).toHaveText('From the top of round 4 · the recorded match is unchanged');
  await expect(page.locator('#round-number')).toHaveText('04');
  // Started from its cut, it opens on its briefing (S6): what it is, what it asks, the seat, and that nothing counts.
  const brief = page.locator('#practice-brief');
  await expect(brief).toBeVisible();
  await expect(page.locator('#practice-brief-title')).toHaveText('Bleed after a stun');
  await expect(page.locator('#practice-brief-goal')).toHaveText('Keep Creature 5 alive');
  await expect(page.locator('#practice-brief-start')).toHaveText('You play player 2 from the top of round 4, against a bot.');
  await page.screenshot({ path: info.outputPath('practice-brief.png') });
  await page.locator('#practice-brief-begin').click();
  await expect(brief).toBeHidden();
  // No practice yet: asked for the account's, then one started from the cut, and its seat read with its own token.
  expect(state.asked.slice(0, 2)).toEqual(['GET', 'POST']);
  expect(state.asked).toContain('seat:practice-1');
  await page.screenshot({ path: info.outputPath('practice-band.png') });
  await page.locator('#practice-restart').click();
  await expect.poll(() => state.asked.filter(one => one === 'POST').length).toBe(2);
  await expect.poll(() => state.asked.includes('seat:practice-2')).toBe(true);
  await expect(band).toBeVisible();
  await expect(brief).toBeVisible();
  await page.locator('#practice-brief-begin').click();
  // The band's Briefing shows the card again.
  await page.locator('#practice-brief-open').click();
  await expect(brief).toBeVisible();
  await page.locator('#practice-brief-begin').click();
  await expect(brief).toBeHidden();
  await expect(page.locator('#practice-leave')).toHaveAttribute('href', '/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(state.errors).toEqual([]);
});
// Escape closes the briefing as Begin does, and what the field held back behind it (here the tempos the person is
// asked) comes forward without anything else happening.
test('a briefing closed with Escape lets the field go on to the question it held back', async ({ page }) => {
  const state = await practise(page, { asked: true });
  const brief = page.locator('#practice-brief');
  await expect(brief).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#battle')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#planning-dialog')).toBeHidden();

  await page.keyboard.press('Escape');

  await expect(brief).toBeHidden();
  await expect(page.locator('#planning-dialog')).toBeVisible();
  expect(state.errors).toEqual([]);
});
test('a practice resumed after a reload goes on where it was, without its briefing', async ({ page }) => {
  const state = await practise(page, { resumed: true });
  await expect(page.locator('#practice-band')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#round-number')).toHaveText('04');
  expect(state.asked.slice(0, 1)).toEqual(['GET']);
  expect(state.asked).not.toContain('POST');
  await expect(page.locator('#practice-brief')).toBeHidden();
  expect(state.errors).toEqual([]);
});
test('a scenario asks a player who is not signed in to sign in, and shows no practice', async ({ page }) => {
  const state = await practise(page, { signedIn: false });
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'signin', { timeout: 10000 });
  await expect(page.locator('#practice-band')).toBeHidden();
  expect(state.errors).toEqual([]);
});

// The offer of pop-ups (notifications plan, N4): a game against a person that waits on the other player makes the
// page's own card, at the top, where it hides neither the dock nor a lesson's end card; never the browser's prompt first.
test('the other player\'s move offers pop-ups by the page\'s card, and Turn on is the match settings\' switch', async ({ page }) => {
  const person = { seat: 'player2', kind: 'person', name: 'Rook', account: 'acct_rookrookrookrookr' };
  const h = await mount(page, { over: false, opponent: person });
  await expect(page.locator('#push-offer')).toBeHidden();
  expect(await page.evaluate(() => window.serviceCalls)).toEqual([]);
  h.view = { ...h.view, board: { ...h.view.board, phase: 'Planning', subPhase: 'Evolution' } };
  await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('#push-offer')).toBeVisible();
  await expect(page.locator('#push-offer-title')).toHaveText('Away from the game?');
  expect(await page.evaluate(() => window.serviceCalls)).toEqual([]);
  const card = await page.locator('#push-offer').boundingBox(), dock = await page.locator('#playback-pacing').boundingBox();
  expect(dock).not.toBeNull();
  expect(card.y + card.height).toBeLessThanOrEqual(dock.y + 1);
  await page.locator('#push-offer-on').click();
  await expect(page.locator('#push-offer-said')).toHaveText('Done: pop-ups are on for this device.');
  expect(await page.evaluate(() => window.serviceCalls)).toEqual(['permission', 'subscribe']);
  await expect.poll(() => h.writes.map(one => one.path)).toEqual(['/api/lobby/push']);
  await page.locator('#push-offer-close').click(); await expect(page.locator('#push-offer')).toBeHidden();
  await page.locator('#settings').click(); await expect(page.locator('#notices-toggle')).toHaveText('Stop notifying me');
});
// Refused in the prompt, the card points to the switch its Turn on turns on, this page's own (#1160).
test('a Turn on refused in the browser\'s prompt points to Match settings', async ({ page }) => {
  const h = await mount(page, { over: false, opponent: { seat: 'player2', kind: 'person', name: 'Rook' } });
  await page.evaluate(() => { Notification.requestPermission = async () => { window.serviceCalls.push('permission'); Notification.permission = 'denied'; return 'denied'; }; });
  h.view = { ...h.view, board: { ...h.view.board, phase: 'Planning', subPhase: 'Evolution' } };
  await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('#push-offer')).toBeVisible();
  await page.locator('#push-offer-on').click();
  await expect(page.locator('#push-offer-said')).toHaveText('Pop-ups stay off. You can turn them on in Match settings.');
  expect(h.writes).toEqual([]);
});
test('the player\'s own turn takes an unanswered card away', async ({ page }) => {
  const h = await mount(page, { over: false, opponent: { seat: 'player2', kind: 'person', name: 'Rook' } });
  const board = h.view.board;
  h.view = { ...h.view, board: { ...board, phase: 'Planning', subPhase: 'Evolution' } };
  await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('#push-offer')).toBeVisible();
  h.view = { ...h.view, board };
  await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('#push-offer')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('downfall.push-offer'))).toBeNull();
});
// A tutorial's practice seat answers no lobby route: its end is offered through the account's switch, and the
// seat's own push routes are never written.
test('the end of the first tutorial offers pop-ups through the account\'s switch, not the practice seat', async ({ page }) => {
  const h = await mount(page, { over: false, account: { id: 'acct_one', username: 'Marc' } });
  h.view = { ...h.view, practice: { tutorial: { order: 1, of: 4, done: true, title: 'Your first combat', steps: [{ id: 'one', title: 'One' }], shown: 1 } } };
  // Signed in, the header's own stream is the last one opened: the seat is read again by opening the page again.
  await page.reload(); await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live');
  await expect(page.locator('#push-offer')).toBeVisible();
  // The end card's filled action takes its outline form while the card stands, so the screen shows one gold (#1128):
  // the kit's graded gold is gone, and only the edge along its cut corners is drawn.
  await expect(page.locator('#coach-again')).toBeVisible();
  await expect.poll(() => page.locator('#coach-again').evaluate(again => getComputedStyle(again).backgroundImage)).not.toMatch(/linear-gradient\(rgb/);
  await page.locator('#push-offer-on').click();
  await expect(page.locator('#push-offer-said')).not.toBeEmpty();
  await page.locator('#push-offer-close').click(); await expect(page.locator('#push-offer')).toBeHidden();
  await expect.poll(() => page.locator('#coach-again').evaluate(again => getComputedStyle(again).backgroundImage)).toMatch(/linear-gradient\(rgb/);
  expect(h.writes.filter(one => one.path.startsWith('/api/lobby/push'))).toEqual([]);
  await expect.poll(() => h.writes.map(one => `${one.method} ${one.path}`)).toContain('PUT /api/account/push');
});
// Each answer of the card keeps its words on one line: at 390 Turn on broke onto two inside its button. When the row
// wraps, Don't ask again takes the second row first (#1206).
test('the pop-ups offer keeps each answer on one line on a phone', async ({ page }) => {
  const h = await mount(page, { over: false, account: { id: 'acct_one', username: 'Marc' } });
  h.view = { ...h.view, practice: { tutorial: { order: 1, of: 4, done: true, title: 'Your first combat', steps: [{ id: 'one', title: 'One' }], shown: 1 } } };
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport); await page.reload();
    await expect(page.locator('#push-offer')).toBeVisible();
    const lines = await page.locator('#push-offer .push-offer-actions button:not([hidden])').evaluateAll(buttons => buttons.map(button => {
      const range = document.createRange(); range.selectNodeContents(button);
      return { name: button.textContent.trim(), lines: new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size, top: Math.round(button.getBoundingClientRect().top) };
    }));
    expect(lines.filter(one => one.lines !== 1), `${viewport.width}: ${JSON.stringify(lines)}`).toEqual([]);
    const row = name => { const one = lines.find(each => each.name === name); if (!one) throw new Error(`${viewport.width}: no ${name} in ${JSON.stringify(lines)}`); return one.top; };
    const tops = lines.map(one => one.top);
    expect(row('Turn on'), `${viewport.width}: Turn on stays on the first row`).toBe(Math.min(...tops));
    expect(row('Don\'t ask again'), `${viewport.width}: Don't ask again is the one that wraps`).toBe(Math.max(...tops));
  }
});
// At 320 by 568 the card at the top covers the opponent's creatures, each a button: while it stands, those it covers
// take no tap and no focus (a focus hidden under the card, WCAG 2.4.11), those it leaves free stay, and its answer
// gives them back (#1206, the owner's answer).
test('the pop-ups offer makes the creatures it covers inert until it is answered', async ({ page }) => {
  const h = await mount(page, { over: false, account: { id: 'acct_one', username: 'Marc' } });
  h.view = { ...h.view, practice: { tutorial: { order: 1, of: 4, done: true, title: 'Your first combat', steps: [{ id: 'one', title: 'One' }], shown: 1 } } };
  // Every creature ever made inert, recorded from the page's first script: one the card leaves free once the field is
  // placed was never made inert, even before the scene placed the creatures (#1206, review).
  await page.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'inert');
    window.madeInert = new Set();
    Object.defineProperty(HTMLElement.prototype, 'inert', { configurable: true, get() { return own.get.call(this); },
      set(value) { if (value && this.classList.contains('creature')) window.madeInert.add(this); own.set.call(this, value); } });
  });
  await page.setViewportSize({ width: 320, height: 568 }); await page.reload();
  await expect(page.locator('#push-offer')).toBeVisible();
  const read = () => page.evaluate(() => {
    const card = document.getElementById('push-offer').getBoundingClientRect();
    return [...document.querySelectorAll('#actor-layer .creature')].map(one => {
      const box = one.getBoundingClientRect();
      const covered = !document.getElementById('push-offer').hidden
        && Math.min(box.right, card.right) - Math.max(box.left, card.left) > 2 && Math.min(box.bottom, card.bottom) - Math.max(box.top, card.top) > 2;
      return { covered, inert: one.inert };
    });
  });
  await expect.poll(async () => (await read()).filter(one => one.covered).length).toBeGreaterThan(0);
  await expect.poll(async () => (await read()).filter(one => one.covered !== one.inert)).toEqual([]);
  await expect.poll(async () => (await read()).filter(one => !one.covered && !one.inert).length, 'the creatures the card leaves free stay buttons').toBeGreaterThan(0);
  const free = (await read()).flatMap((one, index) => (one.covered ? [] : [index]));
  expect(await page.evaluate(free => free.filter(index => window.madeInert.has(document.querySelectorAll('#actor-layer .creature')[index])), free), 'a creature the card leaves free was never made inert').toEqual([]);
  expect(await page.evaluate(() => window.madeInert.size), 'the hook saw the covered ones made inert').toBeGreaterThan(0);
  await page.locator('#push-offer-later').click(); await expect(page.locator('#push-offer')).toBeHidden();
  await expect.poll(async () => (await read()).filter(one => one.inert)).toEqual([]);
});
// A creature that holds the focus when the card arrives keeps it, and is made inert once the focus goes elsewhere; the
// card that changes size after Turn on covers again what it now covers (#1206, review).
test('the pop-ups offer reads what it covers again when the focus moves and when its answer changes its size', async ({ page }) => {
  const h = await mount(page, { over: false, account: { id: 'acct_one', username: 'Marc' } });
  h.view = { ...h.view, practice: { tutorial: { order: 1, of: 4, done: true, title: 'Your first combat', steps: [{ id: 'one', title: 'One' }], shown: 1 } } };
  await page.setViewportSize({ width: 320, height: 568 }); await page.reload();
  await expect(page.locator('#push-offer')).toBeVisible();
  const covered = () => page.evaluate(() => {
    const card = document.getElementById('push-offer').getBoundingClientRect();
    return [...document.querySelectorAll('#actor-layer .creature')].map(one => {
      const box = one.getBoundingClientRect();
      return { covered: Math.min(box.right, card.right) - Math.max(box.left, card.left) > 2 && Math.min(box.bottom, card.bottom) - Math.max(box.top, card.top) > 2, inert: one.inert };
    });
  });
  await expect.poll(async () => (await covered()).filter(one => one.covered !== one.inert)).toEqual([]);
  // The card stepped aside a moment while a covered creature takes the focus, then stands again over it.
  const index = (await covered()).findIndex(one => one.covered);
  await page.evaluate(at => {
    const card = document.getElementById('push-offer'); card.hidden = true; window.dispatchEvent(new Event('resize'));
    document.querySelectorAll('#actor-layer .creature')[at].focus(); card.hidden = false; window.dispatchEvent(new Event('resize'));
  }, index);
  expect(await page.evaluate(at => { const one = document.querySelectorAll('#actor-layer .creature')[at]; return { focused: document.activeElement === one, inert: one.inert }; }, index)).toEqual({ focused: true, inert: false });
  // Read in the same turn as the focus moves: no later redraw of the page may be what makes it inert.
  expect(await page.evaluate(at => { document.getElementById('push-offer-on').focus(); return document.querySelectorAll('#actor-layer .creature')[at].inert; }, index)).toBe(true);
  await page.locator('#push-offer-on').click();
  await expect(page.locator('#push-offer-said')).not.toBeEmpty();
  await expect.poll(async () => (await covered()).filter(one => one.covered !== one.inert)).toEqual([]);
});
test('a bot\'s move makes no offer of pop-ups', async ({ page }) => {
  const h = await mount(page, { over: false, opponent: { seat: 'player2', kind: 'bot', name: 'Greedy' } });
  h.view = { ...h.view, board: { ...h.view.board, phase: 'Planning', subPhase: 'Evolution' } };
  await page.evaluate(() => window.notifyBattle());
  await expect(page.locator('#round-phase')).not.toHaveText('');
  await expect(page.locator('#push-offer')).toBeHidden();
});
