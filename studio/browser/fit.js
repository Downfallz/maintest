import { expect } from '@playwright/test';

// Every control the selector names inside the viewport and at least 44px, the document no larger than the
// viewport, read until the layout has settled: hit targets follow the scene's own resize, a frame or two after
// the viewport. One in-page read a poll: separate round trips to a page rendering a 1440x1000 canvas in
// software outlast the poll on their own. Controls hidden from the page (display none, or visibility hidden)
// are not controls a finger could miss.
export async function fitsViewport(page, selector) {
  await expect.poll(() => page.evaluate(({ width, height, selector }) => {
    const wrong = [];
    const root = document.documentElement;
    if (root.scrollWidth > width || root.scrollHeight > height) wrong.push(`document ${root.scrollWidth}x${root.scrollHeight}`);
    for (const node of document.querySelectorAll(selector)) {
      const box = node.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || ['hidden', 'collapse'].includes(getComputedStyle(node).visibility)) continue;
      if (box.width < 44 || box.height < 44 || box.left < -1 || box.top < -1 || box.right > width + 1 || box.bottom > height + 1) {
        wrong.push(`${node.id || node.dataset.creature} ${Math.round(box.left)},${Math.round(box.top)} ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
    }
    return wrong;
  }, { ...page.viewportSize(), selector }), { timeout: 15000 }).toEqual([]);
}


// Opening a replay resizes the battlefield without resizing the window. Its canvas and hit targets must
// follow the mount, rather than cover the historical result controls with the previous canvas dimensions.
export async function fitsBattlefield(page) {
  await expect.poll(() => page.evaluate(() => {
    const stage = document.getElementById('battle-zone').getBoundingClientRect();
    const canvas = document.querySelector('#phaser-mount canvas').getBoundingClientRect();
    const wrong = [];
    if (Math.abs(canvas.height - stage.height) > 1 || Math.abs(canvas.width - stage.width) > 1) wrong.push('canvas');
    for (const node of document.querySelectorAll('.creature')) {
      const box = node.getBoundingClientRect();
      if (box.top < stage.top - 1 || box.bottom > stage.bottom + 1 || box.left < stage.left - 1 || box.right > stage.right + 1) wrong.push(node.dataset.creature);
    }
    return wrong;
  }), { timeout: 10000 }).toEqual([]);
}

// A window measured while it enters (the motion kit's rise, ADR 0197) can read a fraction of a pixel short of 44
// (#1114). This waits until every animation of the node and of what it holds has ended, an endless one aside. The
// animations run on real time, a held page clock or not, so the bound is kept here, not in the page: one that has
// not ended within `timeout` (a paused one never does) fails the wait by its name.
export async function settled(locator, { timeout = 5000 } = {}) {
  let timer;
  const ended = await Promise.race([
    locator.evaluate(node => Promise.all(node.getAnimations({ subtree: true })
      .filter(one => Number.isFinite(one.effect?.getComputedTiming().endTime)).map(one => one.finished.catch(() => {}))).then(() => true)),
    new Promise(done => { timer = setTimeout(() => done(false), timeout); }),
  ]).finally(() => clearTimeout(timer));
  if (ended) return;
  const running = await locator.evaluate(node => node.getAnimations({ subtree: true })
    .filter(one => Number.isFinite(one.effect?.getComputedTiming().endTime) && one.playState !== 'finished')
    .map(one => one.transitionProperty ?? one.animationName ?? one.id));
  expect(running, 'animations still running').toEqual([]);
}

// What the plaques over the creatures (`.creature-effect`) cover on the field, as a player reads it (#1410,
// docs/art/storyboards/movement.md, "A turnover's plaques"): a chip on another creature's caption (each part the box
// of its words, a health track its bar, its tag) or within 2 px of another creature's chip, a chip out of the field,
// a name its own plaque covers that is still drawn, and a name no plaque covers that is not. Half a pixel to rounding.
export function plaquesRead(page) {
  return page.evaluate(() => {
    const field = document.querySelector('#phaser-mount canvas').getBoundingClientRect(), range = document.createRange();
    const box = node => { range.selectNodeContents(node); return range.getBoundingClientRect(); };
    const near = (a, b, margin) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -margin && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -margin;
    const creatures = [...document.querySelectorAll('#actor-layer .creature')].map(node => {
      const tag = node.querySelector(':scope > .creature-tag'), name = node.querySelector('.caption > .creature-name');
      const parts = [...node.querySelectorAll('.caption > :not(.unseen)')].map(part => part.matches('.health-track') ? part.getBoundingClientRect() : box(part));
      if (tag?.textContent && tag.checkVisibility()) parts.push(tag.getBoundingClientRect());
      return { id: node.dataset.creature, parts: parts.filter(one => one.width && one.height), name: box(name), drawn: getComputedStyle(name).opacity !== '0',
        chips: [...node.querySelectorAll(':scope > .creature-effect:not([hidden]) .effect-chip')].map(chip => chip.getBoundingClientRect()) };
    });
    const found = { chips: 0, onCaption: [], crossing: [], outside: [], drawnUnder: [], hidden: [] };
    const outside = chip => chip.left < field.left + 3.5 || chip.right > field.right - 3.5 || chip.top < field.top - .5 || chip.bottom > field.bottom + .5;
    const readChip = (one, chip) => {
      if (outside(chip)) found.outside.push(one.id);
      for (const other of creatures.filter(other => other !== one)) {
        if (other.parts.some(part => near(chip, part, -.5))) found.onCaption.push(`${one.id} on ${other.id}`);
        if (other.chips.some(theirs => near(chip, theirs, 1.5))) found.crossing.push(`${one.id} by ${other.id}`);
      }
    };
    for (const one of creatures) {
      found.chips += one.chips.length;
      for (const chip of one.chips) readChip(one, chip);
      const under = one.chips.some(chip => near(chip, one.name, -.5));
      if (under && one.drawn) found.drawnUnder.push(one.id);
      if (!under && !one.drawn) found.hidden.push(one.id);
    }
    return found;
  });
}
