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

// A back row's name hangs under its figure at its own width, whatever the field: the roster's longest, `Creature 3`
// in the display face at 16 px with its .5 px tracking, is 72 px, a pixel to spare each side (`NAME_HALF`, #1400).
// The flank figure in front of it, .11 of the width aside and .31 of the floor below, may grow over that name only
// where it stands clear of it below. On a short, narrow field (a sheet docked under a tablet's field, 700 by 300) both
// failed, and the names lay on the figures beside them (#1376): there the figures keep to the size that clears the
// name across. A longer name is drawn no wider than that room (`nameRoom`).
// The landscape formation: x and y as parts of the width and the floor, and the scale of the figure. Allies first.
const FORMATION = [[.36, .90, 1], [.12, .78, .84], [.23, .47, .76], [.64, .90, 1], [.88, .78, .84], [.77, .47, .76]];
const [, [flankX, flankY, flankScale], [backX, backY]] = FORMATION;
const NAME_HALF = 37, DRAWN = .80, FLANK = { aside: backX - flankX, below: flankY - backY, scale: flankScale };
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
  const room = nameRoom(width, floor, size);
  return [...FORMATION.slice(0, allies), ...FORMATION.slice(3, 3 + enemies)]
    .map(([x, y, scale]) => lifted({ x: width * x, y: floor * y, size: size * scale, hitWidth: Math.max(MIN_HIT, size * scale * .80),
      ...(y === backY && room !== null ? { nameRoom: room } : {}) }, floor * y - size * scale));
}

// How wide a back row's name may be drawn: the room across between its column and the flank figure in front of it,
// where that figure reaches the name's height; null where it stands clear below (#1400). The formation keeps the room
// at 74 px at least (`NAME_HALF`); a longer name (a French one, a long creature name) is cut short to it rather than
// drawn on the flank figure. The page draws the name no wider (`--name-room`, battle.css).
function nameRoom(width, floor, size) {
  if (floor * FLANK.below - CAPTION >= size * (FLANK.scale + .24)) return null;
  return (width * FLANK.aside - DRAWN * FLANK.scale * size / 2) * 2;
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

// Where a caster's `Crit!` stands (ADR 0208): beside its head on its open side, the side the figure faces (`facing`, 1
// for a figure facing right, an ally; -1 for one drawn flipped, an opponent: its head is on its left, #1361), never off the top of the field nor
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
 * @param {1 | -1} [facing]
 */
export function calloutSpot(home, wordsWidth, fieldWidth, head = null, facing = 1) {
  const size = Math.max(28, Math.min(46, home.size * .3));
  const half = wordsWidth / 2 + size * .15;
  const inside = x => Math.min(Math.max(x, half), Math.max(half, fieldWidth - half));
  const x = inside(home.x + facing * home.size * .42);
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
  // The open side, unless the field's edge pushed the word past the head to the other.
  const found = nearestClear(x, Math.sign(x - home.x) || facing, covered, slide, fieldWidth);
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

// Where to move a plaque over a creature (`plaque`: its chips' box, `left`, `top`, `right`, `bottom`, already inside the
// field) so it covers no other creature's caption (`captions`: what their names, badges, health and stats draw), with
// `margin` px to spare: the least move, `{ dx, dy }`. On a short stage the row above hangs its captions where this
// creature's head ends: there the plaque comes down onto its own creature's head (#1366, docs/art/storyboards/
// movement.md, "A turnover's plaques"). Down, it never reaches its own caption (`own`, its top). Where a neighbour's
// caption reaches only its edge (a short landscape stage), a slide sideways is shorter: at most a quarter of the plaque,
// so it stays over its own creature, and never out of the field (`field`, `left` and `right`, with 4 px to spare).
// With no clear place, it comes down as far as it may.
/**
 * @param {{ left: number, top: number, right: number, bottom: number }} plaque
 * @param {{ left: number, top: number, right: number, bottom: number }[]} captions
 * @param {number} own
 * @param {{ left: number, right: number }} field
 * @param {number} [margin]
 */
export function plaqueClearance(plaque, captions, own, field, margin = 2) {
  const hits = (dx, dy) => captions.filter(caption => Math.min(plaque.right + dx, caption.right) - Math.max(plaque.left + dx, caption.left) > -margin
    && Math.min(plaque.bottom + dy, caption.bottom) - Math.max(plaque.top + dy, caption.top) > -margin);
  if (!hits(0, 0).length) return { dx: 0, dy: 0 };
  const room = Math.max(0, own - margin - plaque.bottom);
  const dy = Math.min(room, Math.max(0, ...hits(0, 0).map(caption => caption.bottom + margin - plaque.top)));
  const reach = (plaque.right - plaque.left) / 4;
  const slide = at => {
    for (let dx = 1; dx <= reach; dx++) for (const sign of [1, -1]) {
      const left = plaque.left + sign * dx, right = plaque.right + sign * dx;
      if (left >= field.left + 4 && right <= field.right - 4 && !hits(sign * dx, at).length) return sign * dx;
    }
    return null;
  };
  const down = hits(0, dy).length ? null : dy, aside = slide(0);
  if (down !== null && (aside === null || down <= Math.abs(aside))) return { dx: 0, dy: down };
  if (aside !== null) return { dx: aside, dy: 0 };
  return { dx: slide(dy) ?? 0, dy };
}

// Where a mutation's crest stands over its creature (`home`, with its `head`, the picture's opaque top at rest): its
// pointer's tip 4 px over the head, centred on the creature, whole inside the field (`field`, `width` and `height`) and
// under the receipt that floats over the field's top (`inset`). `crest` is its size at scale 1, pointer included, and
// `scale` the largest it may take. On a short stage the receipt pushes the crest down: it shrinks, to `CREST_FLOOR` of
// its full size at most (its words' floor: the one-line crest's numeral at 11 px, #1398), so it stays over its own
// creature's name (`captions.own`, a box) rather than on it. Then, as a plaque does, it
// moves the least that keeps it off any other creature's caption (`captions.others`): down onto its own creature, or
// aside (`plaqueClearance`, #1375, docs/art/storyboards/movement.md, "A mutation's crest").
/**
 * @param {{ x: number, y: number, size: number, head?: number }} home
 * @param {{ width: number, height: number }} crest
 * @param {number} scale
 * @param {{ width: number, height: number }} field
 * @param {number} inset
 * @param {{ own?: { left: number, top: number, right: number, bottom: number } | null, others?: { left: number, top: number, right: number, bottom: number }[] }} [captions]
 */
export const CREST_FLOOR = 11 / 12;
export function crestSpot(home, crest, scale, field, inset, captions = {}) {
  const top = inset + 2, tip = (home.head ?? home.y - home.size * .98) - 4;
  const own = captions.own?.top ?? field.height;
  // Pushed down past its own name by the receipt: as small as fits between the two, never under the floor, where its
  // numeral is 11 px. Where even that does not fit, it lies on its own name, and on no other.
  const fits = (own - 2 - top) / crest.height;
  const size = tip - crest.height * scale < top && fits < scale ? Math.max(Math.min(scale, CREST_FLOOR), fits) : scale;
  const width = crest.width * size, height = crest.height * size;
  const x = Math.min(Math.max(home.x, width / 2 + 4), field.width - width / 2 - 4);
  const bottom = Math.min(Math.max(tip, top + height), field.height);
  const box = { left: x - width / 2, top: bottom - height, right: x + width / 2, bottom };
  const { dx, dy } = plaqueClearance(box, captions.others ?? [], own, { left: 0, right: field.width });
  return { x: x + dx, y: bottom + dy - height / 2, scale: size };
}

// The height a docked card's parts take together (`parts`, each its `top` and `height` in the card): from the highest
// top to the lowest foot. Stacked, that is their sum; side by side on one row (held sideways), the taller one. A sum of
// parts laid side by side reserved a band of field no card covered (#1410).
/** @param {{ top: number, height: number }[]} parts */
export function dockSpan(parts) {
  if (!parts.length) return 0;
  return Math.max(...parts.map(part => part.top + part.height)) - Math.min(...parts.map(part => part.top));
}

// Where a plaque over a creature stands when the field's top leaves it no room over its own caption (#1410, a phone held
// sideways, 568 by 320; docs/art/storyboards/movement.md, "A turnover's plaques"): `plaque` is its chips' box as the
// field's top holds it, `own` its creature's caption, `top` (its tag's top where it carries one, its name's otherwise),
// `name` (the name's box) and `badges` (the top of its first row under the name). A plaque within `margin` px of that
// top stands on its own name instead: its centre on the name's line, its foot `margin` px over the badges at most, its
// top never above the field's (`fieldTop`), which wins. `null` where it has the room. `limit` is the line it may then
// come down to, off other captions (`plaqueClearance`'s `own`), and `under` whether it covers its name, which the page
// then hides while it stands.
/**
 * @param {{ left: number, top: number, right: number, bottom: number }} plaque
 * @param {{ top: number, name: { left: number, top: number, right: number, bottom: number } | null, badges: number }} own
 * @param {number} fieldTop
 * @param {number} [margin]
 */
export function onOwnName(plaque, own, fieldTop, margin = 2) {
  if (!own.name || plaque.bottom <= own.top - margin) return null;
  const height = plaque.bottom - plaque.top, line = (own.name.top + own.name.bottom) / 2;
  const top = Math.max(fieldTop, Math.min(line - height / 2, own.badges - margin - height));
  const under = Math.min(plaque.right, own.name.right) > Math.max(plaque.left, own.name.left)
    && Math.min(top + height, own.name.bottom) > Math.max(top, own.name.top);
  return { dy: top - plaque.top, limit: own.badges, under };
}

// Whether two creatures' plaques come within `margin` px of each other (`plaques`, each a creature's chips' boxes, with
// whether one is a place in the order): where a place crosses another, every place shows its rank alone (#1410).
/**
 * @param {{ order: boolean, chips: { left: number, top: number, right: number, bottom: number }[] }[]} plaques
 * @param {number} [margin]
 */
export function placesCross(plaques, margin = 2) {
  return plaques.some((one, at) => plaques.slice(at + 1).some(other => (one.order || other.order)
    && one.chips.some(a => other.chips.some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > -margin
      && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -margin))));
}
