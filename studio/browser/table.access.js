import { test, expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { JOURNEYS } from '../../scripts/ux/journeys.mjs';
import { axeSource, walkJourney } from '../../scripts/ux/journey.mjs';
import { readFileSync } from 'node:fs';
import { findingLines, goneFindings, knownAt, unknownFindings, unsteadyMet } from '../../scripts/ux/access.mjs';
import { MOST_A_SECOND, flashesASecond, luminanceInPage } from '../../scripts/ux/flash.mjs';
import { buildShowcase, walkWidths } from '../../scripts/ux/set.mjs';

// The checks of accessibility the gate runs (docs/art/ux-craft-plan.md, UX13; ADR 0197), on the real engine: every
// screen and state of the journeys, at 320 by 568 and 390 by 844 (320 alone on a pull request), with nothing found by axe on the rules of WCAG 2.2
// AA, nothing under 7:1 when the system asks for more contrast, no ring, icon or state lost to forced colours, and
// nothing lost with the text spaced (WCAG 1.4.12) or doubled (1.4.4). The walk sets its own size, so the journeys
// are shared between the two projects, each walking its half at both widths.
test.describe.configure({ mode: 'default' });
// About eight minutes each in a session: the lessons alone take five, so the phone also films the flash guard and
// plays the keyboard's round.
const HALVES = { 'table-phone': ['doors', 'lessons'], 'table-desktop': ['lobby', 'pages', 'match', 'windows'] };
// Both phones on main and in the nightly; the narrowest alone on a pull request (UX_WALK_WIDTHS, #1269).
const WIDTHS = walkWidths();
// What UX13 found and left to a later stage, a journey's list each (docs/art/ux-craft-plan.md, UX13's note). A finding
// not in it fails, and so does one the list holds and the walk no longer finds: the list is cut in the change that
// fixed it, so a finding that comes back is new again. A line marked `~ ` is one some walks make and others do not:
// it is neither (scripts/ux/access.mjs, UNSTEADY). axe is never in it: ADR 0197 holds every screen to none.
const KNOWN = JSON.parse(readFileSync(new URL('../../scripts/ux/access-known.json', import.meta.url), 'utf8'));

let folder, showcase, axe;
test.beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'ux-access-spec-'));
  showcase = await buildShowcase(join(folder, 'dist'));
  axe = await axeSource();
});
test.afterAll(async () => { if (folder) await rm(folder, { recursive: true, force: true }); });

for (const journey of JOURNEYS) {
  test(`every screen of ${journey.id} holds the checks of accessibility at 320 and 390 px`, async ({ browser }, info) => {
    test.skip(!HALVES[info.project.name]?.includes(journey.id), `${journey.id} is walked by the other project.`);
    // The lessons take eight minutes on a runner once every screen's text is doubled element by element.
    test.setTimeout(900000);
    expect(axe, 'axe-core is installed with the browser suite').not.toBeNull();
    const found = [];
    for (const viewport of WIDTHS) {
      const screens = await walkJourney(browser, journey, viewport, { showcase, axe, access: true });
      // Every screen, in the order the walk reached it: a lesson's card can come before its first step.
      const byName = (a, b) => a.localeCompare(b);
      expect(screens.map(screen => screen.name).sort(byName)).toEqual([...journey.screens].sort(byName));
      for (const screen of screens) found.push(...findingLines(`${viewport.width} ${screen.name}`, screen.checks));
    }
    const known = knownAt(KNOWN[journey.id] ?? [], WIDTHS);
    expect(known.filter(line => / axe /.test(line)), 'axe is held to none').toEqual([]);
    // The unsteady lines this walk met, in the job's log: a line no nightly meets over a week is cut (#1325).
    const met = unsteadyMet(found, known);
    const unsteady = known.filter(line => line.startsWith('~ ')).length;
    console.log([`${journey.id}: ${met.length} of ${unsteady} unsteady lines met`, ...met.map(line => '  ~ ' + line)].join('\n'));
    // Both at once, so a failed run says every line to add and every line to cut.
    expect({ found: unknownFindings(found, known), fixed: goneFindings(found, known) },
      'found: add to scripts/ux/access-known.json, or fix; fixed: cut from it').toEqual({ found: [], fixed: [] });
  });
}

// The flash guard (WCAG 2.3.1): every window a strip films entering, filmed on the held clock for 1.2 s, flashes
// three times a second at most. The brightest of them is named, so a later window that outshines it is seen.
// friends-window is left out: it closes and opens the window again in one act, so no frame shows it closed.
const ENTERING = [['lobby', 'menu'], ['lobby', 'create-window'], ['match', 'settings-window']];
test('no window that enters flashes more than three times a second', async ({ browser }, info) => {
  test.skip(info.project.name !== 'table-phone', 'The strips set their own size: one project films them.');
  test.setTimeout(300000);
  const phone = { width: 390, height: 844 };
  const read = await browser.newPage();
  const brightness = [];
  try {
    for (const [id, strip] of ENTERING) {
      const journey = JOURNEYS.find(one => one.id === id);
      const shots = await walkJourney(browser, journey, phone, { showcase, strip, frames: 30, interval: 40 });
      const frames = await read.evaluate(luminanceInPage, { pictures: shots.map(shot => shot.png.toString('base64')) });
      const mean = frame => frame.reduce((sum, cell) => sum + cell, 0) / frame.length;
      // A film of nothing would pass: some frame differs from the first (friends-window closes and opens again).
      expect(Math.max(...frames.map(frame => Math.abs(mean(frame) - mean(frames[0])))), `${strip} was filmed moving`).toBeGreaterThan(0.001);
      brightness.push({ strip, mean: mean(frames.at(-1)) });
      expect(flashesASecond(frames, 40), `${strip} flashes`).toBeLessThanOrEqual(MOST_A_SECOND);
    }
  } finally { await read.close(); }
  const brightest = brightness.reduce((one, other) => (other.mean > one.mean ? other : one), brightness[0]);
  info.annotations.push({ type: 'brightest window', description: `${brightest.strip}, mean luminance ${brightest.mean.toFixed(3)}` });
});

// The checks see what they are for: a fixture page with one fault of each kind, and its fixed twin with none.
test('the checks find a ring, an icon, a state, a contrast and a clipped word that are lost', async ({ browser }, info) => {
  test.skip(info.project.name !== 'table-phone', 'A fixture page: one project reads it.');
  const { checkScreen } = await import('../../scripts/ux/access.mjs');
  const { AXE_TAGS } = await import('../../scripts/ux/measures.mjs');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    const fixture = (fixed, lostOne = false) => `<!doctype html><html lang="en"><head><title>Fixture</title><style>
      body { background: #111; color: #eee; font: 16px sans-serif; }
      button { border: 0; background: #333; color: #eee; min-width: 44px; min-height: 44px; }
      button:focus-visible { outline: none; box-shadow: 0 0 0 3px gold; }
      button[aria-pressed="true"] { background: #640; }
      .muted { color: #8a8a8a; }
      .cut { width: 120px; height: 1.2em; overflow: hidden; }
      .small { font-size: 12px; } .small span { font-size: 0.5rem; }
      ${fixed ? `@media (forced-colors: active) { :focus-visible { outline: 2px solid Highlight !important; }
        [aria-pressed="true"] { text-decoration-line: underline !important; } }
      @media (prefers-contrast: more) { .muted { color: #e0e0e0; } } .cut { height: auto; }
      svg path { fill: currentColor; }` : 'svg path { fill: #c90; }'}
      ${lostOne ? '#lost:focus-visible { outline: none !important; }' : ''}
      </style></head><body><main><h1>Fixture</h1>
      <button type="button" aria-pressed="true">One</button><button type="button" aria-pressed="false">Two</button>
      <button type="button" id="lost">Three</button><button type="button" aria-label="Close"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4z"/></svg></button>
      <p class="muted">Some quiet words.</p><p class="small">Small <span>smaller</span></p><p class="cut">Words that are cut when they are spaced</p></main></body></html>`;
    const found = async (fixed, lostOne) => {
      await page.setContent(fixture(fixed, lostOne));
      await page.evaluate(await axeSource());
      return findingLines('fixture', await checkScreen(page, AXE_TAGS));
    };
    const faults = (await found(false)).join('\n');
    for (const kind of ['forced focus', 'forced icons', 'forced state', 'contrast color-contrast-enhanced', 'spacing clipped', 'doubled clipped']) {
      expect(faults, kind).toContain(kind);
    }
    expect(await found(true)).toEqual([]);
    // The page keeps its ring rule, and one control's own rule takes it away: the control is named (#1268).
    expect(await found(true, true)).toEqual(['fixture: forced focus #lost']);
    // The probe never moved the focus: a walk's page answers it.
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    // Text at 200% doubles a size in pixels as it does one in rem, and gives each back.
    const sizes = () => page.evaluate(() => [...document.querySelectorAll('.small, .small span, h1')].map(node => getComputedStyle(node).fontSize));
    const { doubleTextInPage } = await import('../../scripts/ux/access.mjs');
    const before = await sizes();
    expect(before).toEqual(['32px', '12px', '8px']);
    await page.evaluate(doubleTextInPage);
    expect(await sizes()).toEqual(['64px', '24px', '16px']);
    await page.evaluate(doubleTextInPage, { undo: true });
    expect(await sizes()).toEqual(before);
  } finally { await page.close(); }
});

// What covers what (#1325, the owner's question 7): a control clipped by a scrolling row, or scrolled under a pinned
// head, cannot be pressed there and is not an overlap; two controls drawn on top of each other still are.
test('the overlaps read what is drawn and what a pinned head covers, not the rectangles alone', async ({ browser }, info) => {
  test.skip(info.project.name !== 'table-phone', 'A fixture page: one project reads it.');
  const { accessKitInPage, lossInPage } = await import('../../scripts/ux/access.mjs');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.setContent(`<!doctype html><html lang="en"><head><title>Fixture</title><style>
      body { margin: 0; font: 16px sans-serif; } button { width: 100px; height: 44px; margin: 0; }
      #row { display: flex; width: 200px; overflow-x: auto; } #row button { flex: none; }
      #beside { position: absolute; left: 210px; top: 0; }
      #sheet { position: absolute; top: 100px; left: 0; width: 300px; height: 200px; overflow-y: auto; }
      #head { position: sticky; top: 0; z-index: 3; height: 60px; background: #222; }
      #under { position: relative; display: block; margin-top: 4px; } #tall { height: 600px; }
      #one { position: absolute; left: 0; top: 400px; } #two { position: absolute; left: 50px; top: 410px; }
      </style></head><body>
      <div id="row"><button id="a">A</button><button id="b">B</button><button id="c">C</button></div><button id="beside">Beside</button>
      <div id="sheet"><div id="head"><button id="tab">Tab</button></div><button id="under">Under</button><div id="tall"></div></div>
      <button id="one">One</button><button id="two">Two</button>
      <div id="list" style="position: absolute; top: 500px; left: 0; width: 300px; height: 100px; overflow-y: auto">
        <div style="height: 200px"></div><button id="low">Low</button><button id="lower" style="margin-left: -50px">Lower</button></div>
      <div id="rest" style="position: absolute; top: 620px; left: 0; width: 300px">
        <div style="position: sticky; top: 0; z-index: 2; height: 30px; background: #222"><button id="badge" style="position: absolute; top: 20px; height: 60px">Badge</button></div>
        <button id="next">Next</button></div>
      <div id="feed" style="position: absolute; top: 760px; left: 0; width: 300px; height: 120px; overflow-y: auto">
        <div id="bar" style="position: sticky; top: 0; z-index: 2; height: 80px; background: #222"></div>
        <button id="b1">B1</button><button id="b2" style="margin-left: -50px">B2</button><div style="height: 400px"></div></div></body></html>`);
    // The third card runs 100 px past the row's end, under Beside; the sheet scrolls Under beneath its head.
    await page.evaluate(() => { document.querySelector('#sheet').scrollTop = 60; document.querySelector('#feed').scrollTop = 40; });
    await page.evaluate(accessKitInPage);
    // Two controls scrolled out of view in one list still meet: scrolled into view, they do. So do a control of a
    // sticky head at rest and the one under it, and two controls under a stuck bar that holds neither.
    expect((await page.evaluate(lossInPage)).overlaps).toEqual(['#one | #two', '#low | #lower', '#badge | #next', '#b1 | #b2']);
    // Without the clip and the pin, the same rectangles meet: the check is what tells them apart.
    await page.addStyleTag({ content: '#row { overflow: visible; } #head { position: static; } #sheet { overflow: visible; }' });
    await page.evaluate(() => { document.querySelector('#under').style.top = '-48px'; });
    const bare = (await page.evaluate(lossInPage)).overlaps;
    expect(bare).toContain('#c | #beside');
    expect(bare).toContain('#tab | #under');
  } finally { await page.close(); }
});
