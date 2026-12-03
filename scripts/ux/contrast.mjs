// The contrast of words laid on a painting (docs/art/scene-paintings-plan.md, S6; ADR 0197): each box of text on
// a scene's head or ground is read against the lightest pixel under it, on the screen as the walk pictures it,
// once the words themselves are hidden. A screen with no words on a painting measures nothing, so its line keeps
// the keys it had. The walk runs it on every screen (scripts/ux/journey.mjs) and writes it in the screen's line;
// a box under 4.5:1 is counted in `under`, which the baseline's page shows. It does not stop the walk, as no
// other measure does.

/** The ratio WCAG 2.2 AA asks of body text, and of every word on a painting here, whatever its size. */
export const CONTRAST = 4.5;

const channel = value => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** The relative luminance of an sRGB colour, [r, g, b] from 0 to 255. */
export function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG's contrast ratio between two colours, from 1 to 21, in either order. */
export function contrastRatio(one, other) {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The lowest ratio of a text colour, [r, g, b, a] with `a` from 0 to 1 (opaque when left out), against the pixels
 * of its box, RGBA in a flat list. A text not quite opaque is blended over each pixel first. A fully transparent
 * pixel is skipped: the screenshot drew nothing there.
 */
export function lowestContrast([r, g, b, a = 1], pixels) {
  let lowest = Infinity;
  for (let at = 0; at + 3 < pixels.length; at += 4) {
    if (pixels[at + 3] === 0) continue;
    const under = [pixels[at], pixels[at + 1], pixels[at + 2]];
    const text = [r, g, b].map((value, index) => a * value + (1 - a) * under[index]);
    const ratio = contrastRatio(text, under);
    if (ratio < lowest) lowest = ratio;
  }
  return lowest;
}

const floored = ratio => Math.floor(ratio * 100) / 100;

/**
 * A screen's measure from the ratio of each box: how many, the lowest (rounded down), how many under 4.5:1, and,
 * given the text of each box, the texts under it with their ratio, so a reading can say which they are (#1379). A
 * box is a line: a text on two lines under the floor is named twice, as it is counted twice.
 */
export function contrastMeasure(ratios, texts = []) {
  if (!ratios.length) return null;
  const lowest = Math.min(...ratios);
  const named = ratios.flatMap((ratio, index) => (ratio < CONTRAST && texts[index] !== undefined ? [{ text: texts[index], ratio: floored(ratio) }] : []));
  return { texts: ratios.length, lowest: floored(lowest), under: ratios.filter(ratio => ratio < CONTRAST).length, ...(named.length ? { named } : {}) };
}

/** The part of a rectangle inside a room, both { left, top, right, bottom } or a DOMRect; its width may be under 0. */
export function cutBox(rect, room) {
  const left = Math.max(room.left, rect.left), top = Math.max(room.top, rect.top);
  return { left, top, width: Math.min(room.right, rect.right) - left, height: Math.min(room.bottom, rect.bottom) - top };
}

/** Runs in the page: a colour as the browser reads it, whatever its syntax, as sRGB bytes and an alpha from 0 to 1. */
export function colourBytesInPage(colour) {
  const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}

/**
 * Runs in the page: one ancestor met on a box's way up, given what the box still escapes (`fixed`, `absolute` or
 * null) and the ancestor's style. Whether it clips the box, and what the box escapes past it. A box placed `fixed`
 * escapes every ancestor but one that transforms, filters or contains it; one placed `absolute`, every ancestor up to
 * its positioned one; the ancestor's own placement then starts its own escape.
 */
export function clipStepInPage(escaping, style) {
  const establishes = style.transform !== 'none' || style.filter !== 'none' || /paint|layout|strict|content/.test(style.contain);
  const contained = escaping === 'fixed' ? establishes : style.position !== 'static' || establishes;
  const left = escaping && !contained ? escaping : null;
  if (style.position === 'fixed') return { clips: !left, escaping: 'fixed' };
  if (style.position === 'absolute' && left !== 'fixed') return { clips: !left, escaping: 'absolute' };
  return { clips: !left, escaping: left };
}

/** Runs in the page: a room cut, in place, to an element that clips on the axes its overflow is not `visible`. */
export function clipToInPage(cut, element, style) {
  const clip = element.getBoundingClientRect();
  if (style.overflowX !== 'visible') { cut.left = Math.max(cut.left, clip.left); cut.right = Math.min(cut.right, clip.right); }
  if (style.overflowY !== 'visible') { cut.top = Math.max(cut.top, clip.top); cut.bottom = Math.min(cut.bottom, clip.bottom); }
}

/**
 * Runs in the page, given this module's helpers: a room cut to every ancestor of a node, on its containing-block
 * chain, that scrolls or clips it (as measureInPage's `seen` cuts a control, #1276: its twin in
 * scripts/ux/measures.mjs, a change to one is made to the other). Given a text node, its own element clips it too. A
 * modal window or an open popover sits in the top layer, cut by none. A room wholly clipped has a width or a height
 * under 0.
 */
export function clippedInPage(node, room, kit) {
  const cut = { left: room.left, top: room.top, right: room.right, bottom: room.bottom };
  // A text is placed in its own element, which clips it as an ancestor does: it is walked from that element.
  const own = node.nodeType === Node.ELEMENT_NODE ? getComputedStyle(node).position : 'static';
  let escaping = own === 'absolute' || own === 'fixed' ? own : null;
  for (let child = node, parent = node.parentElement; parent && parent !== document.documentElement && !child.matches?.(':modal, :popover-open'); child = parent, parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    const step = kit.clipStepInPage(escaping, style);
    if (step.clips) kit.clipToInPage(cut, parent, style);
    escaping = step.escaping;
  }
  return cut;
}

/** Runs in the page: whether the topmost element at a point is the scene, inside it or holds it. */
export function pointShowsInPage(scene, x, y) {
  const hit = document.elementFromPoint(x, y);
  return !hit || scene.contains(hit) || hit.contains(scene);
}

/** Runs in the page: points along a length, half a pixel inside its ends, no more than `most` apart. */
export function gridStepsInPage(from, length, most) {
  const inset = 0.5, inner = length - 2 * inset;
  const count = Math.max(1, Math.ceil(inner / most));
  return Array.from({ length: count + 1 }, (_, at) => from + inset + (inner * at) / count);
}

/**
 * Runs in the page: the edge between a row that shows the scene (at `seen`) and one that does not (at `hidden`),
 * found by halving the gap six times, then moved half a pixel toward the shown side, so no pixel of the layer is read.
 */
export function rowEdgeInPage(seen, hidden, shows) {
  const toward = seen < hidden ? -0.5 : 0.5;
  for (let round = 0; round < 6; round++) {
    const half = (seen + hidden) / 2;
    if (shows(half)) seen = half; else hidden = half;
  }
  return seen + toward;
}

/**
 * Runs in the page, given this module's helpers: the runs of rows down one strip that show the scene, each as its
 * top and bottom, wherever it lies on the line; a run's edge against a covered row is refined (`rowEdgeInPage`).
 */
export function stripRunsInPage(seen, ys, box, shows, kit) {
  const runs = [];
  for (let first = seen.indexOf(true); first !== -1; first = seen.indexOf(true, first + 1)) {
    let last = first;
    while (seen[last + 1]) last++;
    const top = first === 0 ? box.top : kit.rowEdgeInPage(ys[first], ys[first - 1], shows);
    const bottom = last === ys.length - 1 ? box.top + box.height : kit.rowEdgeInPage(ys[last], ys[last + 1], shows);
    if (bottom - top >= 1) runs.push({ top, bottom });
    first = last;
  }
  return runs;
}

/**
 * Runs in the page, given this module's helpers: the parts of a box that show its scene, as rectangles (#1387). A
 * grid of points covers the box, no more than 4 px apart across and 2 px down. Between two columns, each run of rows
 * that show the scene at both columns is a part: a band across a line's middle leaves the parts above and below.
 * Parts side by side with the same rows are one. A layer that lets the pointer through (`pointer-events: none`, a
 * veil or a vignette) is not seen as covering it, nor one thinner than the grid's step. An empty list: the box is
 * covered.
 */
export function shownPartsInPage(box, scene, kit) {
  const xs = kit.gridStepsInPage(box.left, box.width, 4), ys = kit.gridStepsInPage(box.top, box.height, 2);
  const grid = ys.map(y => xs.map(x => kit.pointShowsInPage(scene, x, y)));
  const parts = [];
  for (let column = 0; column + 1 < xs.length; column++) {
    const left = column === 0 ? box.left : xs[column], right = column + 2 === xs.length ? box.left + box.width : xs[column + 1];
    const shows = y => kit.pointShowsInPage(scene, xs[column], y) && kit.pointShowsInPage(scene, xs[column + 1], y);
    const seen = grid.map(row => row[column] && row[column + 1]);
    for (const { top, bottom } of kit.stripRunsInPage(seen, ys, box, shows, kit)) {
      const beside = parts.find(part => Math.abs(part.left + part.width - left) < 0.01 && part.top === top && part.height === bottom - top);
      if (beside) beside.width = right - beside.left;
      else parts.push({ left, top, width: right - left, height: bottom - top });
    }
  }
  return parts;
}

/**
 * Runs in the page: the boxes of the shown text in one scene's words, cut to the scene's room and to every ancestor
 * of the text that clips it, each with the parts of it no other layer covers; a box wholly covered is left out.
 * Overflow does not clip a range's rectangles: the part outside its scene is not on the painting, nor the part
 * scrolled out of a board (#1387).
 */
export function wordBoxesInPage(words, inside, kit) {
  const boxes = [];
  const scene = words.parentElement;
  const walker = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim() || !node.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const colour = kit.colourBytesInPage(getComputedStyle(node.parentElement).color);
    const words = node.textContent.replaceAll(/\s+/g, ' ').trim();
    const text = words.length > 40 ? `${words.slice(0, 39)}…` : words;
    const room = kit.clippedInPage(node, inside, kit);
    const range = document.createRange();
    range.selectNodeContents(node);
    boxes.push(...[...range.getClientRects()].map(rect => kit.cutBox(rect, room)).filter(box => box.width > 1 && box.height > 1)
      .map(box => ({ ...box, parts: kit.shownPartsInPage(box, scene, kit), colour, text })).filter(box => box.parts.length));
  }
  return boxes;
}

/**
 * Runs in the page, given this module's helpers: the boxes of text on a painting in view, in CSS pixels, each cut
 * to its scene, to the screen and to what clips it, with its text's colour; a box another layer covers is left out. A ground not drawn under less data has no painting, and
 * is the card's own slate. A scene out of view is left out before its painting is waited for: a lazy image out of
 * view never decodes.
 */
export async function sceneTextInPage(kit) {
  const scope = [...document.querySelectorAll('dialog:modal')].at(-1) ?? document.body;
  const screen = { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: document.documentElement.clientHeight };
  const rooms = [...scope.querySelectorAll('.scene-head, .scene-ground:not([data-saved])')]
    .map(scene => ({ scene, room: kit.cutBox(scene.getBoundingClientRect(), kit.clippedInPage(scene, screen, kit)) }))
    .filter(({ room }) => room.width > 1 && room.height > 1);
  const waited = image => Promise.race([image.decode().catch(() => {}), new Promise(done => setTimeout(done, 3000))]);
  await Promise.all(rooms.flatMap(({ scene }) => [...scene.querySelectorAll(':scope > img')]).map(waited));
  return rooms.flatMap(({ scene, room }) => {
    const inside = { left: room.left, top: room.top, right: room.left + room.width, bottom: room.top + room.height };
    return [...scene.querySelectorAll(':scope > .scene-words')].flatMap(words => kit.wordBoxesInPage(words, inside, kit));
  });
}

/** The expression that runs sceneTextInPage in a page with its helpers: page.evaluate sends one function's text. */
export const SCENE_TEXT = `(${sceneTextInPage})({ cutBox: ${cutBox}, colourBytesInPage: ${colourBytesInPage}, wordBoxesInPage: ${wordBoxesInPage}, clipStepInPage: ${clipStepInPage}, clipToInPage: ${clipToInPage}, clippedInPage: ${clippedInPage}, pointShowsInPage: ${pointShowsInPage}, gridStepsInPage: ${gridStepsInPage}, rowEdgeInPage: ${rowEdgeInPage}, stripRunsInPage: ${stripRunsInPage}, shownPartsInPage: ${shownPartsInPage} })`;

const HIDDEN = 'ux-contrast-hidden';

/**
 * Runs in the page: hides the words on the scenes, keeping their room, or shows them again. While they are hidden,
 * every endless animation is held where it is (a rate of 0), which Playwright's `animations: 'disabled'` leaves
 * alone; it is given its rate back after. Otherwise Playwright resumes it with `play()`, and that takes it from the
 * CSS that pauses it: motion.js's ambience went on behind a window (#1052).
 */
export function hideSceneWordsInPage({ hide, id }) {
  document.getElementById(id)?.remove();
  const held = (globalThis.__uxContrastHeld ??= new Map());
  for (const [animation, rate] of held) animation.playbackRate = rate;
  held.clear();
  if (!hide) return;
  for (const animation of document.getAnimations()) {
    if (animation.playbackRate !== 0 && !Number.isFinite(animation.effect?.getComputedTiming().endTime)) {
      held.set(animation, animation.playbackRate);
      animation.playbackRate = 0;
    }
  }
  const style = Object.assign(document.createElement('style'), { id });
  style.textContent = '.scene-words, .scene-words * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; }';
  document.head.append(style);
}

/** Runs in the page: the pixels of each box of a screenshot (base64 PNG), at the screen's density: of its parts when it has them. */
export async function boxPixelsInPage({ png, boxes }) {
  const bytes = Uint8Array.from(atob(png), char => char.codePointAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(bitmap, 0, 0);
  const scale = bitmap.width / document.documentElement.clientWidth;
  const read = part => {
    const x = Math.floor(part.left * scale), y = Math.floor(part.top * scale);
    const w = Math.max(1, Math.min(bitmap.width - x, Math.ceil(part.width * scale))), h = Math.max(1, Math.min(bitmap.height - y, Math.ceil(part.height * scale)));
    return Array.from(pen.getImageData(x, y, w, h).data);
  };
  return boxes.map(box => (box.parts ?? [box]).flatMap(read));
}

/** The contrast of a screen's words on its paintings, or null when it lays none. `page` is a Playwright page. */
export async function measureContrast(page) {
  const boxes = await page.evaluate(SCENE_TEXT);
  if (!boxes.length) return null;
  await page.evaluate(hideSceneWordsInPage, { hide: true, id: HIDDEN });
  let png;
  try { png = await page.screenshot({ animations: 'disabled', caret: 'hide' }); } finally {
    await page.evaluate(hideSceneWordsInPage, { hide: false, id: HIDDEN });
  }
  const pixels = await page.evaluate(boxPixelsInPage, { png: png.toString('base64'), boxes });
  return contrastMeasure(boxes.map((box, index) => lowestContrast(box.colour, pixels[index])), boxes.map(box => box.text));
}
