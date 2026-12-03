// The screen's measures (scripts/ux/measures.mjs) as the journey's walk reads them, on a page made here: a count
// says how many, and the controls it counts are named, so a reading can say which one is under (#1352).
import { test, expect } from '@playwright/test';

const page320 = `<!doctype html><meta name="viewport" content="width=device-width">
<style>body { margin: 0; font: 16px/1.2 sans-serif; } button, a { display: block; margin: 8px; }</style>
<button style="width: 120px; height: 48px">Play</button>
<button style="width: 120px; height: 30px">Next round</button>
<button aria-label="Close the window" style="width: 32px; height: 32px">×</button>
<a href="#rules" id="rules-link" style="width: 120px; height: 20px"></a>`;

test('the targets under 44 px are named with their size, and a screen with none names nothing', async ({ page }) => {
  const { TARGET, TARGET_MINIMUM, TEXT_FLOOR, measureInPage } = await import('../../scripts/ux/measures.mjs');
  const read = () => page.evaluate(measureInPage, { floor: TEXT_FLOOR, target: TARGET, minimum: TARGET_MINIMUM });
  await page.setContent(page320);

  const { targets } = await read();
  expect(targets.all).toBe(4);
  expect(targets.under).toBe(3);
  expect(targets.named).toEqual(['button "Next round" 120x30', 'button "Close the window" 32x32', 'a#rules-link 120x20']);

  // A size a hair under is written as it was read, not rounded up to the floor it misses.
  await page.evaluate(() => { document.querySelector('button').style.height = '43.75px'; });
  expect((await read()).targets.named[0]).toBe('button "Play" 120x43.75');

  await page.setContent('<button style="width: 48px; height: 48px">Go</button>');
  expect((await read()).targets).toEqual({ all: 1, under: 0, tiny: 0 });
});
