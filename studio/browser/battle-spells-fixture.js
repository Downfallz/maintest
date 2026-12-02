import { expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// The picture kit's files are asked for at /page-art/, which the static server serves under /table/ only: each is
// answered from the folder, as lobby-home.spec.js does, so a spell's portrait loads beside the battle's mocked host.
export async function servePageArt(page) {
  await page.route('**/page-art/*', route => route.fulfill({
    path: fileURLToPath(new URL(`../../table/page-art/${new URL(route.request().url()).pathname.split('/').pop()}`, import.meta.url)),
    contentType: 'image/webp' }));
}

// The player's spell choice opens by itself on their turn, docked beside the field (ADR 0149): its targets for a
// Target question, its spells otherwise. A test that needs it waits for that, and opens it from the dock only when
// it was closed (by the test, or because something else held the field when the question came). The command can
// be shown a moment before the choice opens by itself and hides it, so a click is tried, never waited on. A try
// is given five seconds: on a loaded runner the scene keeps the main thread busy, and Playwright took more than one
// second to find a shown, enabled, uncovered Choose spell clickable, every try timing out until the poll gave up.
export async function openSpells(page, timeout = 15000) {
  const battle = page.locator('#battle'), command = page.locator('#combat-open'), dialog = page.locator('#combat-dialog');
  // Shown, not merely open: a docked choice steps aside while results are read (ADR 0139).
  const shown = async () => await dialog.isVisible() || (await battle.getAttribute('data-combat')) === 'targets';
  await expect.poll(async () => {
    if (await shown()) return true;
    if (await command.isVisible()) await command.click({ timeout: 5000 }).catch(() => {});
    return shown();
  }, { timeout }).toBe(true);
}

// The rows of a compact card under its head that its (i) still reaches, each with where its words end (its content
// box's right edge), and where the (i)'s drawing starts: no row runs under the drawing (#1325).
export async function rowsBesideDetail(card) {
  return card.evaluate(node => {
    const open = node.querySelector('.spell-card-head > .spell-detail-open'), box = open.getBoundingClientRect();
    const drawing = open.querySelector('svg').getBoundingClientRect().left;
    const rows = [...node.children].filter(row => !row.classList.contains('spell-card-head') && row.getBoundingClientRect().top < box.bottom).map(row => {
      const style = getComputedStyle(row);
      return { name: row.className, right: row.getBoundingClientRect().right - Number.parseFloat(style.paddingRight) - Number.parseFloat(style.borderRightWidth) };
    });
    return { drawing, rows };
  });
}
