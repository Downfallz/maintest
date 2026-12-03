// The pages' picture kit as a browser shows it (ADR 0198, table/picture.js and the form it wraps, table/picture-form.js,
// table/icons.js, table/identity.css):
// a picture holds its room and takes the file its width asks for, a strip steps its frames once while it is the
// screen's ambience and is its first frame under less motion, and an icon takes the colour of its text. The
// page is read as the host serves it, with no script but the kit's own modules.
import { test, expect } from '@playwright/test';

const KIT = ['/motion.js', '/picture.js', '/picture-form.js', '/picture-focus.js', '/page-art.js', '/battle-page-art.js', '/icons.js'];

async function open(page) {
  await page.route('**/*.js', route => (KIT.some(name => new URL(route.request().url()).pathname.endsWith(name)) ? route.continue() : route.abort()));
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { message: 'Not here.' } }));
  await page.goto('/table/rules.html');
  // The rulebook's own head (S10) is a scene: taken off, so the kit is tried on a page that holds none.
  await page.evaluate(() => document.querySelector('.page-head')?.remove());
}

/** A strip of four frames, 80 px each, made in the page: no strip is committed until a journey films one. */
const addStrip = page => page.evaluate(async () => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 40 });
  const pen = canvas.getContext('2d');
  ['#111', '#555', '#999', '#ddd'].forEach((shade, frame) => { pen.fillStyle = shade; pen.fillRect(frame * 80, 0, 80, 40); });
  const { stripElement } = await import('./picture.js');
  const art = { cast: { frames: 4, drawn: [80], pages: { here: 'lazy' }, sizes: [{ file: 'cast.webp', width: 320, height: 40, bytes: 1 }] } };
  const strip = stripElement(document, 'cast', { page: 'here', art, alt: 'A creature casts, and the blow lands.' });
  const image = strip.querySelector('img');
  image.removeAttribute('srcset');
  image.removeAttribute('loading');
  image.src = canvas.toDataURL();
  strip.id = 'kit-strip';
  strip.style.cssText = 'position: absolute; top: 10px; left: 0; width: 80px;';
  document.body.append(strip);
  await image.decode();
  (await import('./motion.js')).mountMotion().watch();
});

/** How far the strip's picture has stepped, in frames, and whether anything still plays. */
const stripAt = page => page.evaluate(() => {
  const strip = document.getElementById('kit-strip'), image = strip.querySelector('img');
  const frame = Math.round((strip.getBoundingClientRect().left - image.getBoundingClientRect().left) / strip.getBoundingClientRect().width);
  return { frame, playing: image.getAnimations().some(animation => animation.playState === 'running'), box: [strip.offsetWidth, strip.offsetHeight] };
});

test('a strip holds one frame of room, steps to its last frame once and rests there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  await addStrip(page);
  await expect.poll(() => stripAt(page)).toEqual({ frame: 3, playing: false, box: [80, 40] });
  await expect(page.locator('#kit-strip')).toHaveAttribute('data-ambient', 'playing');
  await expect(page.getByRole('img', { name: 'A creature casts, and the blow lands.' })).toHaveCount(1);
  // Only a transform moved it.
  const moved = await page.evaluate(() => document.querySelector('#kit-strip img').getAnimations().flatMap(animation => animation.effect.getKeyframes().flatMap(frame => Object.keys(frame)))
    .filter(name => !['offset', 'easing', 'composite', 'computedOffset'].includes(name)));
  expect([...new Set(moved)]).toEqual(['translate']);
});

test('a strip out of view goes back to its first frame, and plays again when it returns', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  await addStrip(page);
  await expect.poll(async () => (await stripAt(page)).frame).toBe(3);
  await page.evaluate(() => { document.getElementById('kit-strip').style.top = '400vh'; });
  await expect.poll(async () => (await stripAt(page)).frame).toBe(0);
  await page.evaluate(() => { document.getElementById('kit-strip').style.top = '10px'; });
  await expect.poll(async () => (await stripAt(page)).frame).toBe(3);
});

for (const [name, less] of [['the system', { media: 'reduce' }], ['the account', { media: 'no-preference', saved: true }]]) {
  test(`under less motion asked by ${name}, a strip is its first frame, still`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: less.media });
    if (less.saved) await page.addInitScript(() => localStorage.setItem('downfall.arena.game-settings.v1', JSON.stringify({ reducedMotion: true })));
    await open(page);
    await addStrip(page);
    await expect(page.locator('#kit-strip')).toHaveAttribute('data-ambient', 'playing');
    expect(await stripAt(page)).toEqual({ frame: 0, playing: false, box: [80, 40] });
  });
}

test('a picture of the kit holds its room before it loads and takes the file its width asks for', async ({ page }) => {
  await open(page);
  const taken = await page.evaluate(async () => {
    const { pictureElement } = await import('./picture.js');
    const image = pictureElement(document, 'colossus', { page: 'showcase/home', base: 'page-art/' });
    image.style.cssText = 'position: fixed; top: 0; left: 0; display: block; width: 308px;';
    const room = (document.body.append(image), [image.offsetWidth, image.offsetHeight]);
    await image.decode();
    return { room, file: new URL(image.currentSrc).pathname, natural: image.naturalWidth, priority: image.getAttribute('fetchpriority') };
  });
  expect(taken.room).toEqual([308, 205]);
  const density = await page.evaluate(() => devicePixelRatio);
  // Without sizes it is drawn at its declaration's first width, the phone's: 243 px, the Colossus shown whole (#1179).
  expect(taken.natural).toBe(density >= 2 ? 486 : 243);
  expect(taken.file).toMatch(/^\/table\/page-art\/colossus-\d+\.[0-9a-f]{8}\.webp$/);
  expect(taken.priority).toBe('high');
});

test('a picture wider than the screen is held to it, and the page does not scroll sideways', async ({ page }) => {
  await open(page);
  const held = await page.evaluate(async () => {
    const { pictureElement } = await import('./picture.js');
    const image = pictureElement(document, 'eclipse-ground', { page: 'table/sign-in', base: 'page-art/', sizes: '100vw' });
    image.style.display = 'block';
    const room = Object.assign(document.createElement('div'), { id: 'kit-room' });
    room.append(image);
    document.body.prepend(room);
    return { fits: image.offsetWidth <= room.clientWidth, ratio: image.offsetWidth / image.offsetHeight, sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
  expect(held.fits).toBe(true);
  expect(held.ratio).toBeCloseTo(1672 / 941, 1);
  expect(held.sideways).toBe(false);
});

test('an icon takes the colour and the size of its text, and says nothing of its own', async ({ page }) => {
  await open(page);
  const drawn = await page.evaluate(async () => {
    const { iconElement } = await import('./icons.js');
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    button.setAttribute('aria-label', 'Close settings');
    button.style.cssText = 'position: fixed; top: 0; left: 0; z-index: 99; min-width: 44px; min-height: 44px; font-size: 16px; color: rgb(1, 2, 3);';
    button.append(iconElement(document, 'close'));
    document.body.append(button);
    const icon = button.querySelector('svg'), style = getComputedStyle(icon);
    return { stroke: style.stroke, fill: style.fill, size: [icon.getBoundingClientRect().width, icon.getBoundingClientRect().height] };
  });
  expect(drawn).toEqual({ stroke: 'rgb(1, 2, 3)', fill: 'none', size: [20, 20] });
  await expect(page.getByRole('button', { name: 'Close settings' })).toHaveCount(1);
});

/**
 * A scene of each form, its painting a white canvas made in the page: the worst painting there is under bone
 * words. `scrim: false` takes the scrim away, the band's and the words' own soot, to show what the measure finds
 * without it.
 */
const addScene = (page, form, { scrim = true, saveData = false, side, title: named = 'Invite a friend', size, below = false, role = 'first' } = {}) => page.evaluate(async ({ form, scrim, saveData, side, named, size, below, role }) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 900, height: 300 });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, 900, 300);
  const { sceneElement } = await import('./picture.js');
  const art = { pool: { frames: 1, drawn: [358], pages: { here: role }, sizes: [{ file: 'pool.webp', width: 900, height: 300, bytes: 1 }] } };
  const eyebrow = Object.assign(document.createElement('p'), { className: 'eyebrow', textContent: 'Friends' });
  const title = Object.assign(document.createElement('h2'), { textContent: named });
  if (size) title.style.font = `400 ${size}px/1.2 var(--font-display)`;
  const scene = sceneElement(document, 'pool', { page: 'here', art, form, side, saveData, alt: form === 'plate' ? 'A pool.' : undefined, words: form === 'plate' ? ['See you soon.'] : [eyebrow, title] });
  const image = scene.querySelector('img');
  if (image) { image.removeAttribute('srcset'); image.src = canvas.toDataURL(); }
  scene.id = 'kit-scene';
  if (below) scene.style.marginTop = '4000px';
  document.body.replaceChildren(scene);
  if (!scrim) document.head.append(Object.assign(document.createElement('style'), { textContent: '#kit-scene::before { content: none; } #kit-scene > .scene-words { background: none; box-shadow: none; }' }));
  if (!below) await image?.decode();
  const box = scene.getBoundingClientRect();
  return { width: Math.round(box.width), height: Math.round(box.height), images: scene.querySelectorAll('img').length };
}, { form, scrim, saveData, side, named, size, below, role });

test('a head is a 3:1 band no taller than 120 px, and its words hold 4.5:1 on its scrim over the lightest painting', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  for (const side of ['start', 'end']) {
    const drawn = await addScene(page, 'head', { side });
    expect(drawn.height).toBe(Math.min(120, Math.round(drawn.width / 3)));
    const contrast = await measureContrast(page);
    expect(contrast.texts).toBe(2);
    expect(contrast.under, `${side}: ${JSON.stringify(contrast)}`).toBe(0);
  }
});

test('the measure finds words on a painting with no scrim, and says nothing of a screen with none', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  expect(await measureContrast(page)).toBeNull();
  await addScene(page, 'head', { scrim: false });
  const contrast = await measureContrast(page);
  expect(contrast.under).toBe(2);
  expect(contrast.lowest).toBeLessThan(2);
  // Each text it counts under the floor is named, with its own lowest ratio, so a reading can tell which (#1379).
  expect(contrast.named.map(one => one.text)).toEqual(['Friends', 'Invite a friend']);
  for (const one of contrast.named) expect(one.ratio).toBeLessThan(4.5);
  expect(Math.min(...contrast.named.map(one => one.ratio))).toBe(contrast.lowest);
});

test('the measure leaves the page\'s motion as it found it: an ambience paused behind a window stays paused (#1052)', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  await addScene(page, 'head');
  const playState = () => page.evaluate(() => {
    let breath = document.getElementById('probe-breath');
    if (!breath) {
      breath = Object.assign(document.createElement('span'), { id: 'probe-breath', className: 'motion-breath', textContent: 'breath' });
      document.body.append(breath);
    }
    return breath.getAnimations().map(one => one.playState);
  });
  expect(await playState()).toEqual(['paused']);
  expect((await measureContrast(page)).under).toBe(0);
  expect(await playState()).toEqual(['paused']);
  // And the page still decides: motion.js's word plays it.
  await page.evaluate(() => { document.getElementById('probe-breath').dataset.ambient = 'playing'; });
  expect(await playState()).toEqual(['running']);
});

test('on a short screen a head shrinks to 64 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  expect((await addScene(page, 'head')).height).toBe(64);
});

test('a ground holds its words on its dimmed painting, and goes under less data', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  expect((await addScene(page, 'ground')).images).toBe(1);
  expect((await measureContrast(page)).under).toBe(0);
  expect((await addScene(page, 'ground', { saveData: true })).images).toBe(0);
  expect(await measureContrast(page), 'a ground not drawn lays no words on a painting').toBeNull();
});

test('a plate is its painting whole, named, with its words under it', async ({ page }) => {
  await open(page);
  const drawn = await addScene(page, 'plate');
  await expect(page.getByRole('figure', { name: 'See you soon.' }).getByRole('img', { name: 'A pool.' })).toHaveCount(1);
  const picture = await page.locator('#kit-scene img').boundingBox();
  expect(Math.round(picture.width / picture.height)).toBe(3);
  expect(drawn.height).toBeGreaterThan(picture.height);
});

const LONG = 'Invite a friend to your table tonight, and keep a seat for them';

test('a title that fills the head\'s column still holds 4.5:1 on either side', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  for (const side of ['start', 'end']) {
    await addScene(page, 'head', { side, title: LONG, size: 22 });
    const contrast = await measureContrast(page);
    expect(contrast.under, `${side}: ${JSON.stringify(contrast)}`).toBe(0);
  }
});

test('on a short screen a title on two lines makes the head taller rather than being cut', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  await addScene(page, 'head', { title: LONG, size: 22 });
  const [scene, words] = await page.evaluate(() => ['#kit-scene', '#kit-scene > .scene-words'].map(selector => {
    const box = document.querySelector(selector).getBoundingClientRect();
    return { top: Math.round(box.top), bottom: Math.round(box.bottom) };
  }));
  expect(words.top).toBeGreaterThanOrEqual(scene.top);
  expect(words.bottom).toBeLessThanOrEqual(scene.bottom);
});

test('a lazy ground out of view is not waited for, and lays no words on the screen', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  await addScene(page, 'ground', { below: true, role: 'lazy' });
  const started = Date.now();
  expect(await measureContrast(page)).toBeNull();
  expect(Date.now() - started).toBeLessThan(2000);
});

// #1387: the measure reads only words a player sees. A scene's words scrolled out of a box that clips them, or under
// another layer, are not on the screen, and were read all the same: under a layer, against the pixels that cover them.
test('words scrolled out of a box that clips them are not read', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  await addScene(page, 'head', { scrim: false });
  await page.evaluate(() => {
    const board = Object.assign(document.createElement('div'), { id: 'kit-board' });
    board.style.cssText = 'height: 200px; overflow: auto; background: #fff;';
    const filler = Object.assign(document.createElement('div'), { style: 'height: 250px;' });
    board.append(filler, document.getElementById('kit-scene'));
    document.body.replaceChildren(board);
  });
  // Below the board's bottom, and still on the screen: only the board hides it.
  expect(await page.evaluate(() => document.getElementById('kit-scene').getBoundingClientRect().top)).toBeLessThan(400);
  expect(await measureContrast(page), 'the scene is out of its board: nothing of it is on the screen').toBeNull();
  // Scrolled half out, only the line still in the board is read.
  await page.evaluate(() => {
    const board = document.getElementById('kit-board');
    board.firstElementChild.remove();
    board.style.height = `${Math.round(document.querySelector('#kit-scene .eyebrow').getBoundingClientRect().bottom) + 2}px`;
  });
  const half = await measureContrast(page);
  expect(half.named.map(one => one.text)).toEqual(['Friends']);
});

test('words under another layer are not read against the pixels of what covers them', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  await addScene(page, 'head', { scrim: false });
  expect((await measureContrast(page)).under).toBe(2);
  await page.evaluate(() => {
    const box = document.getElementById('kit-scene').getBoundingClientRect();
    const card = Object.assign(document.createElement('div'), { id: 'kit-card' });
    card.style.cssText = `position: fixed; left: 0; top: 0; width: ${box.right}px; height: ${box.bottom}px; background: #fff; z-index: 5;`;
    document.body.append(card);
  });
  expect(await measureContrast(page), 'a card covers the whole scene').toBeNull();
  // A card over the title alone leaves the eyebrow read.
  await page.evaluate(() => {
    const title = document.querySelector('#kit-scene h2').getBoundingClientRect(), card = document.getElementById('kit-card');
    Object.assign(card.style, { top: `${title.top - 2}px`, height: `${title.height + 4}px` });
  });
  expect((await measureContrast(page)).named.map(one => one.text)).toEqual(['Friends']);
});

test('a line partly under another layer is read only where it shows', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  await addScene(page, 'head');
  expect((await measureContrast(page)).under).toBe(0);
  const cover = rect => page.evaluate(([left, top, width, height]) => {
    const card = document.getElementById('kit-card') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'kit-card' }));
    card.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; width: ${width}px; height: ${height}px; background: #fff; z-index: 5;`;
  }, rect);
  const words = await page.evaluate(() => {
    const one = document.querySelector('#kit-scene > .scene-words').getBoundingClientRect(), title = document.querySelector('#kit-scene h2').getBoundingClientRect();
    return { left: one.left, top: one.top, width: one.width, height: one.height, title: { top: title.top, height: title.height } };
  });
  // Over the left part of every line, and over the top of the title alone: what shows of each line is on its scrim.
  await cover([words.left, words.top, words.width * 0.4, words.height]);
  expect((await measureContrast(page)).under, 'the left of each line covered').toBe(0);
  await cover([0, words.title.top, 2000, words.title.height * 0.4]);
  const topCovered = await measureContrast(page);
  expect(topCovered.under, 'the top of the title covered').toBe(0);
  expect(topCovered.texts, 'the eyebrow is still read').toBeGreaterThanOrEqual(1);
  // A band over the top fifth of the title's first line, short of its middle: the line is read below it.
  const line = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('#kit-scene h2').firstChild);
    const first = range.getClientRects()[0];
    return { top: first.top, height: first.height };
  });
  await cover([0, line.top, 2000, line.height * 0.2]);
  expect((await measureContrast(page)).under, 'the top fifth of a line covered').toBe(0);
  // A band whose edge falls between two sampled rows: the line is read below the edge, not from a row guessed above it.
  for (const share of [0.3, 0.45, 0.62]) {
    await cover([0, line.top, 2000, line.height * share]);
    expect((await measureContrast(page)).under, `the top ${share} of a line covered`).toBe(0);
  }
  // A band across the middle of the line: what shows above and below it is still read.
  await cover([0, line.top + line.height * 0.4, 2000, line.height * 0.2]);
  const middle = await measureContrast(page);
  expect(middle.texts, `the title is still read: ${JSON.stringify(middle)}`).toBe(2);
  expect(middle.under).toBe(0);
});

test('a title cut by its own overflow is read only up to its edge', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  await addScene(page, 'head', { title: 'Invite a friend to your table tonight, and keep a seat' });
  await page.evaluate(() => { document.querySelector('#kit-scene h2').style.cssText += 'overflow: hidden; white-space: nowrap; text-overflow: ellipsis; width: 120px;'; });
  // A white card beside the title's box, where its cut words would run: it is not under any word a player sees.
  await page.evaluate(() => {
    const title = document.querySelector('#kit-scene h2').getBoundingClientRect();
    const card = Object.assign(document.createElement('div'), { id: 'kit-card' });
    card.style.cssText = `position: absolute; left: ${title.right + 2}px; top: ${title.top}px; width: 400px; height: ${title.height}px; background: #fff; pointer-events: none; z-index: 5;`;
    document.body.append(card);
  });
  expect((await measureContrast(page)).under).toBe(0);
});

test('a box that clips is passed by a scene placed outside its containing block, and cuts one inside it', async ({ page }) => {
  const { measureContrast } = await import('../../scripts/ux/contrast.mjs');
  await open(page);
  await addScene(page, 'head', { scrim: false });
  await page.evaluate(() => {
    const wrapper = Object.assign(document.createElement('div'), { id: 'kit-wrapper', style: 'position: relative; height: 300px;' });
    const clip = Object.assign(document.createElement('div'), { id: 'kit-clip', style: 'overflow: hidden; height: 1px;' });
    const scene = document.getElementById('kit-scene');
    scene.style.cssText += 'position: absolute; top: 20px; left: 0; right: 0;';
    clip.append(scene);
    wrapper.append(clip);
    document.body.replaceChildren(wrapper);
  });
  expect((await measureContrast(page)).under, 'placed against the wrapper, the scene escapes the static box that clips').toBe(2);
  await page.evaluate(() => { document.getElementById('kit-clip').style.transform = 'translateZ(0)'; });
  expect(await measureContrast(page), 'a transformed box holds it, and cuts it away').toBeNull();
});
