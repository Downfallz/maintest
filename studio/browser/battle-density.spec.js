import { test, expect } from '@playwright/test';
import { fitsBattlefield, fitsViewport } from './fit.js';
import { placements, drawnPart } from '../../table/battle-layout.js';

test.use({ deviceScaleFactor: 3, reducedMotion: 'reduce' });

test('the dense framebuffer keeps the battlefield and touch targets in CSS coordinates after rotation', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'One explicit 3× phone profile covers both orientations.');
  await page.goto('/table/battle-lab.html');
  await expect(page.locator('#lab')).toHaveAttribute('data-ready', 'true');
  for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    const canvas = page.locator('#phaser-mount canvas');
    await expect.poll(() => canvas.evaluate(node => [node.width / node.clientWidth, node.height / node.clientHeight])).toEqual([3, 3]);
    await fitsBattlefield(page);
    await page.locator('#choose').click();
    await page.locator('[data-creature="b2"]').tap();
    await expect(page.locator('[data-creature="b2"]')).toHaveClass(/is-selected/);
    await page.locator('#cancel').click();
  }
});

// The match's frame (docs/art/ux-craft-plan.md, UX11; docs/art/journeys/match.md): every word around the canvas
// at the floor of 11 px, and no two of its controls on one spot, on a seat signed in, whose site menu, notices
// and account fold into the round's bar. Read at 320 and 390 px, upright, while a creature acts.
const fighter = (id, name) => ({ id, name, health: 21, maxHealth: 30, energy: 5, totalDefense: 2, currentInitiative: 7, isAlive: true,
  isStunned: false, isStunImmune: false, knownSpells: ['spell:host:v1'], conditions: [] });
const acting = { seat: 'player1', waitingFor: 'Action', waitingAsked: 11, feedNext: 83, feed: [{ sequence: 72 }], over: false,
  board: { slot: 'Player1', roundNumber: 4, phase: 'Combat', subPhase: 'Activation', activationCursor: 1,
    allies: [fighter(1, 'Ashen Brute'), fighter(2, 'Tide Warden'), fighter(3, 'Gloom Stalker')],
    enemies: [fighter(4, 'Ember Hound'), fighter(5, 'Rift Seer'), fighter(6, 'Bone Herald')],
    timeline: [1, 2, 3, 4, 5, 6].map(id => ({ creature: id, owner: id < 4 ? 'Player1' : 'Player2', speed: id < 4 ? 'Quick' : 'Standard' })) } };

async function signedInSeat(page, state = acting) {
  await page.addInitScript(() => {
    localStorage.setItem('downfall.table.seats', JSON.stringify({ player1: 'first' }));
    localStorage.setItem('downfall.arena.help.v1', JSON.stringify({ version: 1, muted: true, seen: [] }));
    localStorage.setItem('downfall.arena.game-settings.v1', JSON.stringify({ pace: 'auto', speed: 1, help: false, reducedMotion: true }));
  });
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/me') return route.fulfill({ json: { accounts: 'dev', account: { id: 'acct_one', username: 'Walker' } } });
    if (url.pathname === '/api/friends') return route.fulfill({ json: { friends: [], incoming: [], outgoing: [] } });
    if (url.pathname === '/api/lobby/resume') return route.fulfill({ json: { tables: [{ table: { id: 'one', format: '3v3',
      seats: [{ seat: 'player1', kind: 'person', name: 'Walker', account: 'acct_one' }, { seat: 'player2', kind: 'bot', name: 'Bot' }] }, seats: [{ seat: 'player1', token: 'first' }] }] } });
    if (url.pathname === '/api/lobby/invitations') return route.fulfill({ json: { invitations: [] } });
    if (url.pathname === '/api/catalogue') return route.fulfill({ json: { cards: [{ id: 'spell:host:v1', name: 'Strike' }], packages: [] } });
    if (url.pathname.endsWith('/events')) return route.fulfill({ status: 200, contentType: 'text/event-stream', body: 'event: ready\ndata: 0\n\n' });
    if (url.pathname === '/api/seat/player1') return route.fulfill({ json: state });
    return route.fulfill({ status: 204 });
  });
  await page.goto('/table/battle.html');
  await expect(page.locator('#battle')).toHaveAttribute('data-connection', 'live');
  await expect(page.locator('body')).toHaveAttribute('data-home', 'member');
  await expect(page.locator('#opponent-open')).toBeVisible();
}

// What a player reads of the frame under 11 px, and the pairs of controls that share more than a hair of the screen.
const frameReading = page => page.evaluate(() => {
  const shown = node => node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && node.getBoundingClientRect().width > 1;
  const small = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || !/[\p{L}\p{N}]/u.test(node.textContent) || parent.closest('dialog, script, style, option') || !shown(parent)) continue;
    const size = Number.parseFloat(getComputedStyle(parent).fontSize);
    if (size >= 1 && size < 11) small.add(`${node.textContent.trim().slice(0, 24)} (${size} px)`);
  }
  const controls = [...document.querySelectorAll('a[href], button, select, [tabindex]:not([tabindex="-1"])')]
    .filter(node => !node.closest('dialog') && shown(node) && !node.disabled);
  // What of a control is on the screen: its box cut by every ancestor that scrolls or clips it (the order row
  // scrolls under its Order button).
  const seen = node => {
    const box = node.getBoundingClientRect(), cut = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflow === 'visible') continue;
      const clip = parent.getBoundingClientRect();
      cut.left = Math.max(cut.left, clip.left); cut.top = Math.max(cut.top, clip.top);
      cut.right = Math.min(cut.right, clip.right); cut.bottom = Math.min(cut.bottom, clip.bottom);
    }
    return cut;
  };
  const overlaps = [];
  for (const [index, one] of controls.entries()) for (const other of controls.slice(index + 1)) {
    if (one.contains(other) || other.contains(one) || one.matches('.creature') && other.matches('.creature')) continue;
    const a = seen(one), b = seen(other);
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
      overlaps.push([one, other].map(node => node.id || node.className || node.textContent.trim().slice(0, 16) || node.getAttribute('aria-label')).join(' over ') + JSON.stringify([a, b].map(r => [r.left, r.top, r.right, r.bottom].map(Math.round))));
  }
  return { small: [...small], overlaps };
});

test('the match frame is written at 11 px at least and no two of its controls share a spot', async ({ page }, info) => {
  test.skip(!['small-phone', 'phone'].includes(info.project.name), 'The frame is read at 320 and 390 px.');
  for (const height of [568, 844]) {
    await page.setViewportSize({ width: page.viewportSize().width, height });
    await signedInSeat(page);
    await expect.poll(() => frameReading(page), { timeout: 10000 }).toEqual({ small: [], overlaps: [] });
    // The creature acting opens its spell sheet docked under the field: a caption keeps its name, its health and its
    // defense, and no other creature's tag shows.
    await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'true');
    await expect(page.locator('#actor-layer .creature-name').first()).toBeVisible();
    await expect(page.locator('#actor-layer .stat-health').first()).toBeVisible();
    await expect(page.locator('#actor-layer .creature-defense').first()).toBeVisible();
    for (const hidden of ['.creature-init', '.stat-energy', '#ally-label']) await expect(page.locator(hidden).first()).toBeHidden();
    await expect(page.locator('#actor-layer .creature:not([data-sheet-focus="true"], [data-mutation-focus="true"]) .creature-tag:visible')).toHaveCount(0);
    // The opponent's label names the opponent at 568 px tall too (#1000), at the floor and over nothing.
    await expect(page.locator('#enemy-label')).toBeVisible();
    await fitsViewport(page, '#recap-open, #opponent-open, #order-open, #history-open, #help-open, #settings, .home-menu-toggle, .inbox-button, .account-chip');
  }
  // Under 360 px History is off the bar: its unread mark is a dot on Help, which opens it (#1000).
  const narrowBar = page.viewportSize().width < 360;
  // The count is written as history.ts writes it, again on each read: a redraw of the journal may clear it between two.
  const unread = count => page.locator('#help-open').evaluate((node, count) => {
    const mark = document.getElementById('history-unread'); mark.dataset.count = count; mark.textContent = count ? ` · ${count} new` : '';
    return getComputedStyle(node, '::after').content;
  }, count);
  await expect.poll(() => unread('2')).toBe(narrowBar ? '""' : 'none');
  // The dot is drawn; the words are spoken: Help is described by History's unread count (table/battle-frame.test.js).
  await expect.poll(() => unread('')).toBe('none');
  // Under 420 px the bell is in the menu, its count on the menu's button (home-navigation.md, "The bell"; #1276).
  const narrow = page.viewportSize().width < 420;
  await expect(page.locator('#inbox-open')).toBeVisible({ visible: !narrow });
  await page.locator('#home-menu-toggle').click();
  await expect(page.locator('#inbox-open-menu')).toBeVisible({ visible: narrow });
  if (narrow) { await page.locator('#inbox-open-menu').click(); await expect(page.locator('#inbox-dialog')).toBeVisible(); }
});

// Under 420 px a signed-in bar sets the round's word out of sight (#1276): at a round's end the button holds its
// number over END alone, which was 31 px wide at 320 (#1352). It keeps 44 px each way, whatever its words.
test('at a round\'s end the round\'s button keeps 44 px each way on a phone', async ({ page }, info) => {
  test.skip(!['small-phone', 'phone'].includes(info.project.name), 'The word steps out of sight under 420 px.');
  await signedInSeat(page, { ...acting, waitingFor: null, board: { ...acting.board, phase: 'EndOfRound', subPhase: null } });
  await expect(page.locator('#round-phase .round-short')).toHaveText(/^END/);
  await expect(page.locator('#battle .round-word')).toHaveCSS('position', 'absolute');
  const round = await page.locator('#recap-open').boundingBox();
  expect(Math.min(round.width, round.height)).toBeGreaterThanOrEqual(44);
  await fitsViewport(page, '#recap-open, #opponent-open, #order-open, #history-open, #help-open, #settings, .home-menu-toggle, .inbox-button, .account-chip');
});

// The match on a wide screen (F5 of docs/tabletop/first-playtest-plan.md). The round's bar is read from 620 to
// 1440 px, at rest and with the spell choice docked at the field's side, which docks under the bar: the bar and the
// site's header keep the whole width (#1363). At its longest word and against a person (the reactions in the bar),
// nothing lies on anything, the opponent's card keeps its words inside its box or folds to its medallion, every
// control holds 44 px and none is under the panel, the site's menu, the bell and the account included.
// One test a size: nineteen loads of the page in one test, at this file's density of 3, ended the browser in CI.
test.describe('the round\'s bar on a wide screen', () => {
  test.use({ deviceScaleFactor: 1 });
  // 1280 by 480 is a short landscape window, whose header is the landscape rule's and whose sheet docks under the bar (#1389); 620 and 700 px are read at rest,
  // where a sheet docks under the field and not beside it.
  for (const [width, height = 800] of [[1440], [1280], [1280, 480], [1200], [1024], [900], [800], [760], [700], [620]]) {
    test(`the round's bar holds at ${width} by ${height}, at rest and with the spell choice docked beside the field`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'The wide frame is read on the desktop profile.');
      for (const docked of width < 760 ? [false] : [false, true]) {
        await page.setViewportSize({ width, height });
        await signedInSeat(page, docked ? acting : { ...acting, waitingFor: null });
        await expect(page.locator('#combat-dialog')).toHaveJSProperty('open', docked);
        await page.locator('#reactions-open').evaluate(node => { node.hidden = false; });
        await sayInBar(page, ['COMMAND', 'COMMAND · MUTATION NEXT ROUND']);
        const bar = () => page.evaluate(docked => {
          const box = node => node.getBoundingClientRect();
          const shown = node => node.checkVisibility() && box(node).width > 1;
          const named = node => node.id || node.className;
          const site = [...document.querySelectorAll('.home-header :is(#home-menu-toggle, #inbox-open, .account-chip)')].filter(shown);
          const controls = [...document.querySelectorAll('#battle .hud-top :is(a[href], button)')].filter(shown);
          const chip = document.getElementById('opponent-open'), sheet = docked ? box(document.getElementById('combat-dialog')) : null;
          const edge = sheet ? sheet.left : innerWidth;
          // A control the sheet lies on: past its left edge and below its top. The sheet docks under the bar, which
          // keeps the whole width (#1389 held sideways, #1363 from 760 px): a control there stands over the sheet's column.
          const word = document.querySelector('#round-phase > :is(.round-short, .round-full):not(:empty)');
          return {
            // The site's menu, bell and account hold 44 px too, the short landscape header's included (#1324).
            small: [...controls, ...site].filter(node => box(node).width < 44 || box(node).height < 44).map(named),
            // A word of the card drawn past the card's own edge lies on its neighbour without the two boxes meeting.
            spilled: [...chip.querySelectorAll('*')].filter(node => shown(node) && box(node).right > box(chip).right + 1).map(named),
            covered: [...controls, ...(innerHeight > 500 ? site : [])].filter(node => box(node).right > edge + 1 && (!sheet || box(node).bottom > sheet.top + 1)).map(named),
            cut: [...document.querySelectorAll('#recap-open, #history-open')].filter(node => node.scrollWidth > node.clientWidth + 1).map(named),
            site: site.length,
            form: [...document.querySelectorAll('#round-phase > span')].filter(shown).map(named).join(),
          };
        }, docked);
        // A window 500 px tall at most takes the short landscape header: the bell joins the menu there, as on a phone
        // under 420 px, and the menu and the account keep the bar's 104 px (#1324, question 5).
        const short = height <= 500;
        const read = { small: [], spilled: [], covered: [], cut: [], site: short ? 2 : 3 };
        await expect.poll(bar, { message: `at ${width} px, ${docked ? 'docked' : 'at rest'}`, timeout: 10000 }).toMatchObject(read);
        // The long form is said wherever the bar has its room: from 760 px, at rest and beside a sheet, which no longer
        // takes the bar's width (#1363). The short landscape header keeps 104 px for the menu and the account.
        if (width >= 760 && (!docked || !short)) expect((await bar()).form, `at ${width} px`).toBe('round-full');
        if (width < 760) expect((await bar()).form, `at ${width} px`).toBe('round-short');
        await expect.poll(() => frameReading(page), { message: `at ${width} px, ${docked ? 'docked' : 'at rest'}`, timeout: 10000 }).toMatchObject({ overlaps: [] });
        if (short && !docked) {
          // The bell's count is drawn on the menu's button, inside its 44 px, and the menu holds the bell's entry.
          await expect(page.locator('#inbox-open')).toBeHidden();
          const badge = await page.evaluate(() => {
            const mark = document.getElementById('menu-inbox-badge'); mark.textContent = '2'; mark.hidden = false;
            const box = mark.getBoundingClientRect(), toggle = document.getElementById('home-menu-toggle').getBoundingClientRect();
            return mark.checkVisibility() && box.left >= toggle.left - 1 && box.right <= toggle.right + 1 && box.top >= toggle.top - 1 && box.bottom <= toggle.bottom + 1;
          });
          expect(badge, 'the count on the menu\'s button').toBe(true);
          // A tutorial has no notifications, in the bar or in the menu.
          await page.locator('#battle').evaluate(node => { node.dataset.tutorial = 'first'; });
          await expect(page.locator('#menu-inbox-badge')).toBeHidden();
          await page.locator('#home-menu-toggle').click();
          await expect(page.locator('#inbox-open-menu')).toBeHidden();
          await page.locator('#home-menu-toggle').click();
          await page.locator('#battle').evaluate(node => { delete node.dataset.tutorial; });
          await page.locator('#home-menu-toggle').click();
          await expect(page.locator('#inbox-open-menu')).toBeVisible();
          // Its entry is the menu's first, in view without scrolling the menu, however short the window (#1371).
          expect(await page.locator('#home-navigation').evaluate(menu => {
            const shown = [...menu.children].filter(one => one.checkVisibility()).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
            const entry = document.getElementById('inbox-open-menu').getBoundingClientRect(), box = menu.getBoundingClientRect();
            return shown[0]?.id === 'inbox-open-menu' && entry.bottom <= box.bottom + 1;
          })).toBe(true);
          // First for the keyboard and a screen reader too: the markup's order, not a reordering drawn over it.
          expect(await page.locator('#home-navigation').evaluate(menu => [...menu.children].find(one => one.checkVisibility())?.id)).toBe('inbox-open-menu');
          await page.locator('#inbox-open-menu').click();
          await expect(page.locator('#inbox-dialog')).toBeVisible();
        }
      }
    });
  }
});

// Every word the round's bar can say under 760 px (docs/art/journeys/match.md, `second-round`): a phase, plain, or
// the short form of a round's start or end with the plan's words a wide screen shows in its place.
const BAR_WORDS = [['COMMAND'], ['COMBAT'], ['WAITING'], ['START', 'ROUND START'], ['END', 'ROUND END']];

// The word written as the page writes it (roundWord in battle/src/live.ts): a phase as plain text; a start or an end
// as its two forms, each followed by what a screen reader hears. Round 12:
// the number at its widest. Returns the cell's width, and the room left between the bar's tools and the site menu.
const sayInBar = (page, [short, full]) => page.evaluate(([short, full]) => {
  const word = document.getElementById('round-phase');
  if (full) {
    const form = (name, text) => `<span class="${name}">${text}<span class="unseen">, said after it</span></span>`;
    word.innerHTML = form('round-short', short) + form('round-full', full);
  } else word.textContent = short;
  document.getElementById('round-number').textContent = '12';
  document.getElementById('recap-open').disabled = false;
  const right = ['#recap-open', '#opponent-open', '#history-open', '#help-open', '#settings']
    .map(one => document.querySelector(one)).filter(one => one.checkVisibility())
    .reduce((most, one) => Math.max(most, one.getBoundingClientRect().right), 0);
  const header = [...document.querySelectorAll('.home-header > :is(button, a, details, .account-chip), .home-header #home-menu-toggle')]
    .filter(one => one.checkVisibility()).reduce((least, one) => Math.min(least, one.getBoundingClientRect().left), Infinity);
  return { gap: header - right, cell: document.getElementById('recap-open').getBoundingClientRect().width };
}, [short, full]);

// The round's bar holds its longest phase, the recap's mark and the opponent beside History, Help and Settings, with
// the site menu and the account at its right end, on every phone from 320 to 430 px (#1276): at 390 the menu covered
// 15 px of Settings while the round read COMMAND. Under 360 px History is off the bar and under 420 px the bell is in
// the menu: the tools counted are the ones shown (#1308 adds 320 and 344, where the short forms were only reckoned).
// A phone held sideways, signed in (#1389): the round's bar keeps the whole width and the spell choice docks under it,
// so the site menu and the account, in the bar's right end, lie on none of the sheet. They lay on its head, and the
// account hid its close. Under 620 px wide the frame is the short landscape one, not a phone's upright rows (#1391),
// and a creature's name keeps one line.
test('held sideways the docked sheet starts under the round\'s bar, clear of the site menu and the account', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The sizes are set here: one project reads them.');
  await signedInSeat(page);
  for (const [width, height] of [[844, 390], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#combat-dialog')).toHaveJSProperty('open', true);
    await expect.poll(() => page.evaluate(() => {
      const box = node => node.getBoundingClientRect();
      const sheet = box(document.getElementById('combat-dialog')), bar = box(document.querySelector('#battle .hud-top'));
      const site = [...document.querySelectorAll('.home-header :is(#home-menu-toggle, .account-chip)')].filter(node => node.checkVisibility());
      return { under: Math.round(sheet.top) === Math.round(bar.bottom), clear: site.filter(node => box(node).bottom > sheet.top && box(node).right > sheet.left).length, site: site.length };
    }), `at ${width} by ${height}`).toEqual({ under: true, clear: 0, site: 2 });
    await page.locator('#combat-dialog-close').click({ trial: true });
  }
  expect(await page.locator('#battle').evaluate(node => getComputedStyle(node).gridTemplateRows.split(' ').at(-1))).toBe('86px');
  // The lines a name's words take: the distinct tops of their boxes.
  const lines = await page.locator('#actor-layer .creature-name').evaluateAll(nodes => nodes.map(node => {
    const range = document.createRange(); range.selectNodeContents(node);
    return `${node.textContent}: ${new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size}`;
  }));
  expect(lines).toEqual(['Ashen Brute', 'Tide Warden', 'Gloom Stalker', 'Ember Hound', 'Rift Seer', 'Bone Herald'].map(name => `${name}: 1`));
});
// From 760 px the site's header and the round's bar keep the whole width over a sheet docked at the field's side, as
// held sideways (#1363): the sheet docks under the bar. Each time the Team tempos sheet docked or left by itself at
// 1280 px, the bar's tools, the site's menu and the opponent's card moved with the column, about 0.023 of shift a dock.
// One test a size, as the wide bar's above: twelve loads of the page in one test passed its minute in CI (#1417).
// 510 px tall: the bar's row is 46 px there, and the member's header beside it is 60 or 74 px tall: the sheet docks
// under the lower of the two, never over the site's menu, the bell and the account (the code-reviewer's probe).
for (const [width, height] of [[1440, 800], [1280, 800], [1024, 800], [760, 800], [1280, 510], [900, 510]]) {
  test(`at ${width} by ${height} a side sheet docks under the round's bar, and the bar and the site's header do not move`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'The wide frame is read on the desktop profile.');
    const places = () => page.evaluate(() => {
      const shown = node => node.checkVisibility() && node.getBoundingClientRect().width > 1;
      const controls = [...document.querySelectorAll('#battle .hud-top :is(a[href], button), .home-header :is(a[href], button, .account-chip)')].filter(shown);
      return Object.fromEntries(controls.map(node => { const box = node.getBoundingClientRect(); return [node.id || node.className, [Math.round(box.left), Math.round(box.top), Math.round(box.width)]]; }));
    });
    await page.setViewportSize({ width, height });
    await signedInSeat(page, { ...acting, waitingFor: null });
    await expect(page.locator('#combat-dialog')).toHaveJSProperty('open', false);
    const rest = await places();
    await signedInSeat(page);
    await expect(page.locator('#combat-dialog')).toHaveJSProperty('open', true);
    await expect.poll(places).toEqual(rest);
    const [sheet, bar, header] = await Promise.all(['#combat-dialog', '#battle .hud-top', '.home-header'].map(one => page.locator(one).boundingBox()));
    expect(Math.round(sheet.y)).toBe(Math.round(Math.max(bar.y + bar.height, header.y + header.height)));
  });
}
// #1400: a tablet held upright docks the spell choice under a field about 700 by 300 (#1376), where the formation keeps
// its figures to the size that clears a back row's name across. A name longer than about 70 px lay on the flank figure
// in front of it: the back row's name is cut at the room the flank figures leave it, on one line, with an ellipsis.
test('on the short field a tablet\'s docked sheet leaves, a back row\'s long name stays off the flank figure in front of it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The size is set here: one project reads it.');
  const long = 'Gloom Stalker of the Deep Rift';
  await page.setViewportSize({ width: 700, height: 900 });
  await signedInSeat(page, { ...acting, board: { ...acting.board, allies: [fighter(1, 'Ashen Brute'), fighter(2, 'Tide Warden'), fighter(3, long)],
    enemies: [fighter(4, 'Ember Hound'), fighter(5, 'Rift Seer'), fighter(6, long)] } });
  await expect(page.locator('#battle')).toHaveAttribute('data-docked', 'true');
  const field = await page.locator('#phaser-mount canvas').evaluate(node => node.getBoundingClientRect().toJSON());
  expect(field.height, 'a field about 300 px tall').toBeLessThan(340);
  // Each figure in front as the scene draws it: across, its button (as wide as its drawn figure); down, from the head the
  // scene read from its picture (`--head`, from the button's top) to its feet. And each back row's name's words.
  const drawn = Object.fromEntries(await page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => {
    const box = node.getBoundingClientRect(), head = Number.parseFloat(node.style.getPropertyValue('--head')) || 0;
    return [node.dataset.creature, { left: box.left, right: box.right, top: box.top + head }];
  })));
  const homes = placements(field.width, field.height);
  const figure = (one, id) => ({ ...drawn[id], bottom: field.top + one.y });
  await expect.poll(() => page.locator('#actor-layer .creature').evaluateAll(nodes => nodes.map(node => {
    const name = node.querySelector('.caption > .creature-name'), range = document.createRange(); range.selectNodeContents(name);
    const words = range.getBoundingClientRect(), box = name.getBoundingClientRect();
    return { id: node.dataset.creature, cut: name.scrollWidth > name.clientWidth, left: Math.max(words.left, box.left), right: Math.min(words.right, box.right), top: words.top, bottom: words.bottom };
  })), { timeout: 10000 }).toEqual(expect.arrayContaining([expect.objectContaining({ id: '3', cut: true }), expect.objectContaining({ id: '6', cut: true })]));
  const names = await page.locator('#actor-layer .creature').evaluateAll(nodes => Object.fromEntries(nodes.map(node => {
    const name = node.querySelector('.caption > .creature-name'), range = document.createRange(); range.selectNodeContents(name);
    const words = range.getBoundingClientRect(), box = name.getBoundingClientRect();
    return [node.dataset.creature, { left: Math.max(words.left, box.left), right: Math.min(words.right, box.right), top: words.top, bottom: words.bottom }];
  })));
  const apart = (a, b) => a.right <= b.left + .5 || b.right <= a.left + .5 || a.bottom <= b.top + .5 || b.bottom <= a.top + .5;
  for (const [back, flanks] of [['3', [[homes[1], '2'], [homes[0], '1']]], ['6', [[homes[4], '5'], [homes[3], '4']]]]) {
    for (const [flank, id] of flanks) expect(apart(names[back], figure(flank, id)), `creature ${back}'s name off the figure in front of it`).toBe(true);
  }
  // #1435: what the plaques and crests clear is the name as drawn, as the page reckons it (`captionParts`): the cut name's
  // words inside its own box, never the whole text's width, which ran past the name onto the figures either side.
  const reckoned = await page.locator('#actor-layer .creature').evaluateAll(nodes => Object.fromEntries(nodes.map(node => {
    const name = node.querySelector('.caption > .creature-name'), range = document.createRange(); range.selectNodeContents(name);
    const box = value => ({ left: value.left, top: value.top, right: value.right, bottom: value.bottom });
    return [node.dataset.creature, { words: box(range.getBoundingClientRect()), block: box(name.getBoundingClientRect()), cuts: getComputedStyle(name).overflowX !== 'visible' }];
  })));
  for (const id of ['3', '6']) {
    const { words, block, cuts } = reckoned[id], drawn = drawnPart(words, block, cuts);
    expect(words.right - words.left, `creature ${id}'s whole text is wider than its name's box`).toBeGreaterThan(block.right - block.left + 1);
    expect(drawn, `creature ${id}'s name reckoned as drawn`).toEqual({ ...names[id] });
    expect(drawn.left >= block.left - .5 && drawn.right <= block.right + .5, `creature ${id}'s reckoned name inside its box`).toBe(true);
  }
  // Cut on the screen, whole for a screen reader: the name's words are the creature's (two of one name carry their number).
  for (const id of ['3', '6']) await expect(page.locator(`[data-creature="${id}"] .creature-name`)).toHaveText(`${long} · ${id}`);
  await page.screenshot({ path: info.outputPath('long-name-700.png') });
});
// A desktop with the spell choice docked beside the field (768 by 670 at 1280): the layout's figure box reached a back
// row's name and `Gloom Stalker` was cut, while the flank's drawn head stood far under it. No name is cut there.
test('on a desktop with the spell choice docked beside the field, no creature\'s name is cut', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The sizes are set here: one project reads them.');
  for (const [width, height] of [[1280, 800], [1440, 900], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await signedInSeat(page);
    await expect(page.locator('#combat-dialog')).toHaveJSProperty('open', true);
    await expect.poll(() => page.locator('#actor-layer .creature-name').evaluateAll(nodes => nodes.filter(node => node.scrollWidth > node.clientWidth + 1)
      .map(node => node.textContent)), { message: `at ${width} by ${height}`, timeout: 10000 }).toEqual([]);
  }
});
test('the round\'s bar keeps Settings clear of the site menu on every phone width, whatever the phase', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The widths are set here: one project reads them.');
  // Ten widths, each one a new layout of the field, and every word of the bar at each: on a loaded runner the
  // whole reading passed 30 s with nothing wrong on the page (the run of 8bc4575 on #1312).
  test.setTimeout(120000);
  await signedInSeat(page);
  for (const width of [320, 344, 360, 375, 390, 393, 412, 419, 420, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const word of BAR_WORDS) {
      const { gap } = await sayInBar(page, word);
      expect(gap, `${width} px, ${word[0]}`).toBeGreaterThanOrEqual(0);
    }
  }
});

// The brief's room rule (docs/art/journeys/match.md, `second-round`): under 760 px the round's cell neither widens
// nor wraps at a round's start or end, so the opponent and the tools beside it do not move (#999). Every short form
// is held to the width the cell has at COMMAND, the phase a round is read in most.
test('under 760 px the round\'s cell is no wider at a round\'s start or end than at COMMAND', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The widths are set here: one project reads them.');
  await signedInSeat(page);
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const { cell: command } = await sayInBar(page, ['COMMAND']);
    const wider = [];
    for (const word of BAR_WORDS.filter(([, full]) => full)) {
      const { cell } = await sayInBar(page, word);
      if (cell > command + 0.01) wider.push(`${word[0]} ${cell} px`);
    }
    expect(wider, `${width} px, COMMAND ${command} px`).toEqual([]);
  }
});
