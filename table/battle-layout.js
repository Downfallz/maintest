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

// A back row's name hangs under its figure. The flank figure in front of it, .11 of the width aside and .31 of the floor
// below, may grow over that name only where it stands clear of it below. On a short, narrow stage (a sheet docked under
// a tablet's field, 700 by 300) both failed, and the names lay on the figures beside them (#1376): there the figures
// keep to the size that clears a name about 70 px wide across. A longer name (a long creature name, a French one) would
// still reach the flank figure (#1400): wherever the flank figure does not stand clear below, the back row's name is
// given the room the figures beside it leave it across (`nameRoom`: 112 px at 568 by 320, about 88 at 700 by 300),
// and the page cuts it there (`--name-room`, battle.css). The layout's figure is a box `size` tall, higher than most
// art: the scene keeps the room only where a drawn head reaches the name (`drawnNameRooms`).
// The landscape formation: x and y as parts of the width and the floor, and the scale of the figure. Allies first; an
// opponent stands at 1 - x.
const WEDGE = [[.36, .90, 1], [.12, .78, .84], [.23, .47, .76]];
// A short field (a floor of SHORT_FLOOR or less: a phone held sideways, 568 by 320, leaves 144 px) has no room for the
// wedge: a back row's caption, about 73 px under its foot, reached the field's top, and its plaque lay on its own name
// (#1410). Each side opens into three columns instead, the back row low enough that its tallest plaque, an order's
// place, stands over its name; the back row's and the flank's badges keep one row (`badgesRow`, battle.css)
// (docs/art/storyboards/movement.md, "The formation on a short field").
const COLUMNS = [[.405, .96, 1], [.09, .72, .84], [.265, .61, .76]];
export const SHORT_FLOOR = 120;
export const NAME_ROOM = 70;
const NAME_HALF = NAME_ROOM / 2, DRAWN = .80;
function formationRoom(width, floor, [[frontX, , frontScale], [flankX, flankY, flankScale], [backX, backY]]) {
  const flank = { aside: backX - flankX, below: flankY - backY, scale: flankScale };
  const across = (width * flank.aside - NAME_HALF) * 2 / (DRAWN * flank.scale);
  // A lift of a quarter of its size at most (`lifted`) raises the flank's head that much nearer the name.
  const below = (floor * flank.below - CAPTION) / (flank.scale + .24);
  // The room across a back row's name, centred on its figure, between the drawn edges of the figures either side of
  // it: the flank's and the front's. In the wedge the flank's is the nearer; in the columns, the front's.
  const room = size => 2 * Math.min(width * flank.aside - DRAWN * flank.scale * size / 2, width * (frontX - backX) - DRAWN * frontScale * size / 2);
  return { size: Math.max(across, below), below, room };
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
  const short = floor <= SHORT_FLOOR, side = short ? COLUMNS : WEDGE;
  const room = formationRoom(width, floor, side);
  const size = Math.min(width * .205, floor * .58, room.size);
  // Where the flank figure's head rises past the back row's name, the name keeps to the room across.
  const named = size > room.below ? { nameRoom: room.room(size) } : {};
  const column = (index, enemy) => {
    const [x, y, scale] = side[index];
    return { x: enemy ? 1 - x : x, y, scale, extra: { ...(index === 2 ? named : {}), ...(short ? { shortField: true } : {}), ...(short && index > 0 ? { badgesRow: true } : {}),
      ...(short && index === 2 ? { besideHead: true } : {}) } };
  };
  return [...Array.from({ length: Math.min(allies, 3) }, (_, index) => column(index, false)), ...Array.from({ length: Math.min(enemies, 3) }, (_, index) => column(index, true))]
    .map(({ x, y, scale, extra }) => lifted({ x: width * x, y: floor * y, size: size * scale, hitWidth: Math.max(MIN_HIT, size * scale * .80), ...extra },
      floor * y - size * scale));
}

// The rooms `placements` gives a back row's name, kept only where a figure of the same side, as the scene draws it
// (`head`, its picture's top on the field), rises past the name: the back row's foot and the CAPTION under it. The
// layout's box, `size` tall, reached a back row's name at 768 by 670 (a desktop with a sheet beside the field) while
// the flank's drawn head stood far under it, and cut `Gloom Stalker` for nothing. A head not known keeps the room.
/**
 * @template {{ y: number, lift?: number, head?: number, nameRoom?: number }} T
 * @param {T[]} placed
 * @returns {T[]}
 */
export function drawnNameRooms(placed) {
  return placed.map((one, index) => {
    if (one.nameRoom === undefined) return one;
    // Allies, then enemies, each side front, flank, back: the back row's side is the two before it.
    const side = placed.slice(index - 2, index), foot = one.y + (one.lift ?? 0) + CAPTION;
    if (side.length < 2 || side.some(other => other.head === undefined || other.head < foot)) return one;
    const kept = { ...one };
    delete kept.nameRoom;
    return kept;
  });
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

// What a part of a caption draws (#1435): its words' box (`words`, a range around them), but where the part cuts what
// overflows it (`cuts`: a back row's name cut to its room with an ellipsis), only the share inside its own box
// (`block`) across. A part that lets its words spill (the stats, wider than the caption) is drawn whole.
/**
 * @param {{ left: number, top: number, right: number, bottom: number }} words
 * @param {{ left: number, right: number }} block
 * @param {boolean} cuts
 */
export function drawnPart(words, block, cuts) {
  if (!cuts) return { left: words.left, top: words.top, right: words.right, bottom: words.bottom };
  return { left: Math.max(words.left, block.left), top: words.top, right: Math.min(words.right, block.right), bottom: words.bottom };
}

// Where a back row's order place stands on a short field (#1430): its number's disc (`disc`, its box) beside its figure's
// head, not over it, where three columns leave the figure some 17 px between its head and its name. Down, its middle at
// the head's height (`figure.head`), never above the field's top. Across, 2 px past its own hit box (`figure.left`,
// `figure.right`) on the side it faces (`facing`, 1 right, -1 left), if the disc and 2 px either side fit before any
// other hit box or plaque (`others`) at its height, 4 px inside the field (`field`); else the other side; with neither
// clear, the side with more room, kept inside the field. There it keeps off the other creatures' captions (`captions`,
// over its own, whose top is `own`, both in `read`) as any plaque does (`plaqueClearance`), unless that move brings it onto one of the
// `others` it stood clear of (docs/art/storyboards/movement.md, "The formation on a short field"). The move, `{ dx, dy }`.
/**
 * @param {{ left: number, top: number, right: number, bottom: number }} disc
 * @param {{ left: number, right: number, head: number }} figure
 * @param {number} facing
 * @param {{ left: number, top: number, right: number, bottom: number }[]} others
 * @param {{ left: number, top: number, right: number }} field
 * @param {{ captions?: { left: number, top: number, right: number, bottom: number }[], own?: number }} [read]
 */
export function besideHead(disc, figure, facing, others, field, { captions = [], own = Number.POSITIVE_INFINITY } = {}) {
  const margin = 2;
  const width = disc.right - disc.left, height = disc.bottom - disc.top;
  const top = Math.max(field.top, figure.head - height / 2), bottom = top + height;
  const level = others.filter(other => other.top < bottom && other.bottom > top);
  const at = side => side > 0 ? figure.right + margin : figure.left - margin - width;
  const fits = left => left >= field.left + 4 && left + width <= field.right - 4
    && !level.some(other => other.left < left + width + margin && other.right > left - margin);
  // The room on a side: from the figure's edge to the nearest box at the disc's height reaching past it on that side
  // (one astride the edge leaves none), or the field's edge.
  const room = side => side > 0
    ? Math.min(field.right - 4, ...level.filter(other => other.right > figure.right).map(other => Math.max(figure.right, other.left))) - figure.right
    : figure.left - Math.max(field.left + 4, ...level.filter(other => other.left < figure.left).map(other => Math.min(figure.left, other.right)));
  const pick = () => {
    if (fits(at(facing))) return facing;
    if (fits(at(-facing))) return -facing;
    return room(facing) >= room(-facing) ? facing : -facing;
  };
  const side = pick();
  const left = Math.min(Math.max(at(side), field.left + 4), field.right - 4 - width);
  const beside = { left, top, right: left + width, bottom };
  const clear = plaqueClearance(beside, captions, own, field, margin);
  const moved = { left: left + clear.dx, top: top + clear.dy, right: left + width + clear.dx, bottom: bottom + clear.dy };
  const lands = others.some(other => Math.min(moved.right, other.right) - Math.max(moved.left, other.left) > -margin
    && Math.min(moved.bottom, other.bottom) - Math.max(moved.top, other.top) > -margin);
  return lands ? { dx: left - disc.left, dy: top - disc.top } : { dx: moved.left - disc.left, dy: moved.top - disc.top };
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
 * @param {{ left: number, right: number, top?: number }} field
 * @param {number} [margin]
 */
export function plaqueClearance(plaque, captions, own, field, margin = 2) {
  // A plaque on its own caption (two stacked over a front creature whose badges took two rows, #1410) first rises 2 px
  // over its name, never above the field's top (`field.top`), and searches from there.
  const rise = Math.min(0, Math.max((field.top ?? Number.NEGATIVE_INFINITY) - plaque.top, own - margin - plaque.bottom));
  if (rise < 0) {
    const risen = plaqueClearance({ ...plaque, top: plaque.top + rise, bottom: plaque.bottom + rise }, captions, own, field, margin);
    return { dx: risen.dx, dy: risen.dy + rise };
  }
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

// How far to move each plaque of the field sideways so no two lie on each other (#1416, docs/art/storyboards/movement.md,
// "A turnover's plaques"): an order's place is wider than a column on a short field, and the plaques of a side are laid
// out together. Each plaque (`left`, `top`, `right`, `bottom`, where it stands once inside the field and clear of the
// captions, and `anchor`, its own creature's x) moves only across, never down: under the front's is its own name. Two that
// come within `margin` px of each other, across and down, move apart, each its half; one that may not (its centre a
// quarter of its width off its creature, as `plaqueClearance` allows, or 4 px from the field's edge) leaves the rest to
// the other. Repeated until nothing moves: pushed apart, a plaque may come near its other neighbour.
/**
 * @param {{ left: number, top: number, right: number, bottom: number, anchor: number }[]} plaques
 * @param {{ left: number, right: number }} field
 * @param {number} [margin]
 * @returns {number[]}
 */
export function plaquesApart(plaques, field, margin = 2) {
  const moved = plaques.map(() => 0);
  const limits = plaques.map(plaque => apartLimits(plaque, field));
  for (let pass = 0; pass < 100; pass++) {
    let most = 0;
    for (let i = 0; i < plaques.length; i++) for (let j = i + 1; j < plaques.length; j++) {
      if (Math.min(plaques[i].bottom, plaques[j].bottom) - Math.max(plaques[i].top, plaques[j].top) > -margin) most = Math.max(most, partPair(plaques, limits, moved, i, j, margin));
    }
    if (most < .01) break;
  }
  return moved.map(dx => Math.abs(dx) < 1e-9 ? 0 : dx);
}

// How far a plaque may go apart, left (`low`, at most 0) and right (`high`): a quarter of its width off its creature, 4 px
// inside the field. A plaque already past a limit is not pulled back.
/**
 * @param {{ left: number, right: number, anchor: number }} plaque
 * @param {{ left: number, right: number }} field
 */
function apartLimits(plaque, field) {
  const reach = (plaque.right - plaque.left) / 4, centre = (plaque.left + plaque.right) / 2;
  return { low: Math.min(0, Math.max(field.left + 4 - plaque.left, plaque.anchor - reach - centre)),
    high: Math.max(0, Math.min(field.right - 4 - plaque.right, plaque.anchor + reach - centre)) };
}

// Parts two plaques that stand at one height (`i`, `j`), each its half within its limits, the left one leaving the rest
// to the right one: moves `moved` in place and returns the larger step taken.
/**
 * @param {{ left: number, right: number }[]} plaques
 * @param {{ low: number, high: number }[]} limits
 * @param {number[]} moved
 * @param {number} i
 * @param {number} j
 * @param {number} margin
 */
function partPair(plaques, limits, moved, i, j, margin) {
  const centre = k => (plaques[k].left + plaques[k].right) / 2 + moved[k];
  const [a, b] = centre(i) <= centre(j) ? [i, j] : [j, i];
  const need = plaques[a].right + moved[a] + margin - (plaques[b].left + moved[b]);
  if (need <= 1e-9) return 0;
  let left = Math.max(limits[a].low - moved[a], -need / 2);
  const right = Math.min(limits[b].high - moved[b], need + left);
  left = Math.max(limits[a].low - moved[a], right - need);
  moved[a] += left; moved[b] += right;
  return Math.max(-left, right);
}

// Which plaques still lie on each other (`[i, j]`, `i < j`), each moved across by `moved` (`plaquesApart`): nearer than
// `margin` px across and down. Where the row is wider than the field allows, as an order's six places at 568 by 320 in
// a wider font, the page narrows them (#1416).
/**
 * @param {{ left: number, top: number, right: number, bottom: number }[]} plaques
 * @param {number[]} [moved]
 * @param {number} [margin]
 * @returns {[number, number][]}
 */
export function plaquesTouching(plaques, moved = [], margin = 2) {
  const at = plaques.map((plaque, i) => ({ ...plaque, left: plaque.left + (moved[i] ?? 0), right: plaque.right + (moved[i] ?? 0) }));
  /** @type {[number, number][]} */
  const pairs = [];
  for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
    const a = at[i], b = at[j];
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > -margin + 1e-6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -margin) pairs.push([i, j]);
  }
  return pairs;
}

// Where a mutation's crest stands over its creature (`home`, with its `head`, the picture's opaque top at rest): its
// pointer's tip 4 px over the head, centred on the creature, whole inside the field (`field`, `width` and `height`) and
// under the receipt that floats over the field's top (`inset`). `crest` is its size at scale 1, pointer included, and
// `scale` the largest it may take. On a short stage the receipt pushes the crest down: it shrinks, to `CREST_FLOOR` of
// its full size at most (its words' floor: the one-line crest's numeral at 11 px, #1398), so it stays over its own creature's name (`captions.own`, a box) rather than on it. Then, as a plaque does, it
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
  // Pushed down past its own name by the receipt: as small as fits between the two, never under its floor
  // (`CREST_FLOOR`), where its numeral is still 11 px. Where even that does not fit, it lies on its own name, and on no other.
  const fits = (own - 2 - top) / crest.height;
  const size = tip - crest.height * scale < top && fits < scale ? Math.max(Math.min(scale, CREST_FLOOR), fits) : scale;
  const width = crest.width * size, height = crest.height * size;
  const x = Math.min(Math.max(home.x, width / 2 + 4), field.width - width / 2 - 4);
  const bottom = Math.min(Math.max(tip, top + height), field.height);
  const box = { left: x - width / 2, top: bottom - height, right: x + width / 2, bottom };
  const { dx, dy } = plaqueClearance(box, captions.others ?? [], own, { left: 0, right: field.width, top });
  return { x: x + dx, y: bottom + dy - height / 2, scale: size };
}
