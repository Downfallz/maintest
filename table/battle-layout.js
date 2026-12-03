// Where the figures stand, in presentation space: never game movement or range.
//
// The same geometry places the Phaser figures and the HTML hit targets over them, so the two cannot drift.
// Order is the board's: allies, then enemies. Every placement keeps its hit target at
// least 44px wide, the smallest a finger reliably lands on.

const MIN_HIT = 44;
// The caption under a figure is taller than the 42px its hit target always kept for it: a name, a row of badges, the
// health bar and the stats. Each figure therefore stands this much higher than where its caption hangs, so the name
// and the badges sit under its feet rather than over its body. A figure only rises into room the stage has.
const CAPTION = 42, LIFT = 34;
const lifted = (one, room) => {
  const lift = Math.max(0, Math.min(LIFT, one.size * .24, room));
  return { ...one, y: one.y - lift, lift, caption: CAPTION + lift };
};

// Whether a stage this size reads as a phone held upright: two rows rather than two opposing formations.
export function isPortrait(width, height) {
  return width < 620 && height > width * .65;
}

// A back row's name hangs under its figure at its own width, about 70 px, whatever the stage. The flank figure in
// front of it, .11 of the width aside and .31 of the floor below, may grow over that name only where it stands clear
// of it below. On a short, narrow stage (a sheet docked under a tablet's field, 700 by 300) both failed, and the names
// lay on the figures beside them (#1376): there the figures keep to the size that clears the name across.
// The landscape formation: x and y as parts of the width and the floor, and the scale of the figure. Allies first.
const FORMATION = [[.36, .90, 1], [.12, .78, .84], [.23, .47, .76], [.64, .90, 1], [.88, .78, .84], [.77, .47, .76]];
const [, [flankX, flankY, flankScale], [backX, backY]] = FORMATION;
const NAME_HALF = 35, DRAWN = .80, FLANK = { aside: backX - flankX, below: flankY - backY, scale: flankScale };
function formationRoom(width, floor) {
  const across = (width * FLANK.aside - NAME_HALF) * 2 / (DRAWN * FLANK.scale);
  // A lift of a quarter of its size at most (`lifted`) raises the flank's head that much nearer the name.
  const below = (floor * FLANK.below - CAPTION) / (FLANK.scale + .24);
  return Math.max(across, below);
}

export function placements(width, height, allies = 3, enemies = 3, portrait = isPortrait(width, height)) {
  const floor = Math.max(60, height - 44);
  if (portrait) {
    // A hit target is the figure plus its 42px caption, so the rows half a floor apart fit at most
    // that much figure without the lower row's targets covering the upper row's captions. Only a
    // short stage reaches that cap: the one a mutation sheet leaves above itself on a phone.
    const size = Math.max(1, Math.min(width * .30, floor * .40, floor * .50 - 42));
    const row = (y, count, room) => (count === 3 ? [.17, .5, .83] : Array.from({ length: count }, (_, index) => (index + .5) / count))
      .map(x => lifted({ x: width * x, y, size, hitWidth: Math.max(MIN_HIT, width * .29) }, room));
    // Allies rise only into the gap above them, never over the enemies' captions; enemies only into the sky.
    return [...row(floor * .95, allies, floor * .5 - size - CAPTION), ...row(floor * .45, enemies, floor * .45 - size)];
  }
  const size = Math.min(width * .205, floor * .58, formationRoom(width, floor));
  return [...FORMATION.slice(0, allies), ...FORMATION.slice(3, 3 + enemies)]
    .map(([x, y, scale]) => lifted({ x: width * x, y: floor * y, size: size * scale, hitWidth: Math.max(MIN_HIT, size * scale * .80) }, floor * y - size * scale));
}

// Approach along the line between the figures. Portrait opponents stand above each other: a fixed
// horizontal lunge would send the leftmost attacker off-screen. Stop short on that same line instead.
export function strikeApproach(actor, target) {
  const x = target.x - actor.x, y = target.y - actor.y;
  const distance = Math.hypot(x, y);
  if (!distance) return { x: actor.x, y: actor.y, dx: 0, dy: 0 };
  const dx = x / distance, dy = y / distance;
  const gap = Math.min(target.size * .55, distance * .6);
  return { x: target.x - dx * gap, y: target.y - dy * gap, dx, dy };
}

// Where a caster's `Crit!` stands (ADR 0208): beside its head on its open side, never off the top of the field nor
// off either side, the word (`wordsWidth` wide) staying whole on a figure at the field's edge. `type` is its size:
// 13% of the figure, from 14 to 20 px. With the figure measured (`head`: its `rise`, the acting rim's top above its
// feet, and the word's own height), the word's bottom edge stands `CALLOUT_CLEAR` above that rim
// (docs/art/storyboards/movement.md, "A critical's word").
// On a short stage the field's top limit brings the word down to the rim. Then, with `head.covers` (how much of a
// plate, `{ left, top, right, bottom }`, lies on any figure's rim), the word stays at that height and slides sideways
// to the nearest place it covers nothing, in `CALLOUT_STEP` px steps, its open side first on a tie: beside the head
// (`place: 'beside'`). With no clear place it takes the least covered one. With `head.column` (the span across of the
// caster's outer rim) a quarter of the plate stays over that column: a word over a neighbour reads as the neighbour's.
export const CALLOUT_CLEAR = 6;
export const CALLOUT_OVER = .25;
export const CALLOUT_STEP = 4;
/**
 * @param {{ x: number, y: number, size: number }} home
 * @param {number} wordsWidth
 * @param {number} fieldWidth
 * @param {{ rise: number, wordsHeight: number, column?: { left: number, right: number }, covers?: (plate: { left: number, top: number, right: number, bottom: number }) => number } | null} [head]
 */
export function calloutSpot(home, wordsWidth, fieldWidth, head = null) {
  const size = Math.max(28, Math.min(46, home.size * .3));
  const half = wordsWidth / 2 + size * .15;
  const inside = x => Math.min(Math.max(x, half), Math.max(half, fieldWidth - half));
  const x = inside(home.x + home.size * .42);
  // Where the slide may go: inside the field, and with a quarter of the plate at least (`CALLOUT_OVER`) still over the
  // caster's own column when it is given, against its lit rim. Today's place stays allowed, should it stand past that.
  const column = head?.column, reach = wordsWidth * (.5 - CALLOUT_OVER);
  const slide = at => inside(column ? Math.min(Math.max(at, Math.min(x, column.left - reach)), Math.max(x, column.right + reach)) : at);
  const wanted = head ? home.y - head.rise - CALLOUT_CLEAR - head.wordsHeight / 2 : home.y - home.size * .92;
  const limit = size * .7, y = Math.max(limit, wanted);
  const type = Math.max(14, Math.min(20, Math.round(home.size * .13)));
  // The column it searched within goes back with the place, for the view to keep and a test to read.
  const spot = { x, y, size, type, place: 'above', column: head?.column ?? null };
  if (!head?.covers || wanted >= limit) return spot;
  const covered = at => head.covers({ left: at - wordsWidth / 2, right: at + wordsWidth / 2, top: y - head.wordsHeight / 2, bottom: y + head.wordsHeight / 2 });
  const found = nearestClear(x, x >= home.x ? 1 : -1, covered, slide, fieldWidth);
  return { ...spot, x: found, place: found === x ? 'above' : 'beside' };
}

// The nearest place to `x` that `covered` finds clear, outward in `CALLOUT_STEP` px steps, the `open` side first on a
// tie: the side of the head the word stands on, unless the field's edge turned it. `slide` keeps a place where it may
// stand; a side it stopped is not tried again. With no clear place, the least covered one.
function nearestClear(x, open, covered, slide, travel) {
  let best = { x, covered: covered(x) };
  const ends = [false, false];
  for (let step = CALLOUT_STEP; best.covered && step <= travel; step += CALLOUT_STEP) {
    for (const [side, sign] of [open, -open].entries()) {
      if (ends[side] || !best.covered) continue;
      const at = slide(x + sign * step), cover = covered(at);
      ends[side] = at !== x + sign * step;
      if (cover < best.covered) best = { x: at, covered: cover };
    }
    if (ends[0] && ends[1]) break;
  }
  return best.x;
}

// The span across of a figure's outer rim at rest, its column in its row: the visible box of its art (`bounds`, left,
// top, right, bottom in the texture) about its feet (`ground`), at its scale, grown as the rim is (`growth`), mirrored
// for a figure drawn flipped.
/**
 * @param {number} homeX
 * @param {{ bounds: readonly number[], ground: readonly number[] }} art
 * @param {number} scale
 * @param {boolean} flipped
 * @param {number} growth
 */
export function rimColumn(homeX, art, scale, flipped, growth) {
  const edges = [art.bounds[0], art.bounds[2]].map(edge => homeX + (edge - art.ground[0]) * scale * growth * (flipped ? -1 : 1));
  return { left: Math.min(...edges), right: Math.max(...edges) };
}

// Where a point of the field falls in a figure's texture: `dx`, `dy` from the figure's feet (its image's place), at its
// `scale`, the image's origin and size as Phaser holds them. A figure drawn flipped is mirrored about the other side of
// its origin: Phaser's renderer adds `-realWidth + 2 × displayOriginX` before flipping (`TransformerImage`), so its
// feet stay on the texture's `(1 - originX) × width`, which for an opponent is its art's own ground.
/**
 * @param {number} dx
 * @param {number} dy
 * @param {number} scale
 * @param {{ originX: number, originY: number, width: number, height: number, flipped: boolean }} image
 */
export function textureAt(dx, dy, scale, image) {
  const anchor = (image.flipped ? 1 - image.originX : image.originX) * image.width;
  return { u: anchor + dx / scale * (image.flipped ? -1 : 1), v: image.originY * image.height + dy / scale };
}

// How far to shift a row of words (`left` to `right`, a plaque over a creature) so it stands whole inside the field
// (`fieldLeft` to `fieldRight`) with `margin` px to spare: the least shift, sideways only. A row wider than the field
// keeps its start readable.
export function insideShift(left, right, fieldLeft, fieldRight, margin = 4) {
  if (left < fieldLeft + margin) return fieldLeft + margin - left;
  if (right > fieldRight - margin) return Math.max(fieldLeft + margin - left, fieldRight - margin - right);
  return 0;
}
