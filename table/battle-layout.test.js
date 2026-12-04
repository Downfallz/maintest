import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPortrait, placements, strikeApproach, calloutSpot, insideShift, plaqueClearance, crestSpot, CREST_FLOOR, rimColumn, textureAt, dockSpan, onOwnName, placesCross } from './battle-layout.js';

const sizes = { phone: [390, 760], phoneLandscape: [844, 300], narrow: [320, 480], desktop: [1440, 850], short: [720, 420] };

test('a phone held upright is portrait; a phone turned, a tablet and a desktop are not', () => {
  assert.equal(isPortrait(...sizes.phone), true);
  assert.equal(isPortrait(...sizes.narrow), true);
  assert.equal(isPortrait(...sizes.phoneLandscape), false);
  assert.equal(isPortrait(...sizes.desktop), false);
  assert.equal(isPortrait(619, 400), false, 'a wide-but-narrow stage is a landscape one');
});

test('every stage places six figures inside it with a hit target a finger can land on', () => {
  for (const [name, [width, height]] of Object.entries(sizes)) {
    const placed = placements(width, height);
    assert.equal(placed.length, 6, name);
    for (const one of placed) {
      assert.ok(one.x - one.size / 2 >= 0 && one.x + one.size / 2 <= width, `${name}: figure inside the stage horizontally`);
      assert.ok(one.y - one.size >= 0 && one.y <= height, `${name}: figure inside the stage vertically`);
      assert.ok(one.hitWidth >= 44, `${name}: hit target at least 44px wide`);
      assert.ok(one.size > 0, `${name}: a visible figure`);
    }
  }
});

test('portrait stacks the allies on a lower row and the enemies on an upper one', () => {
  const placed = placements(...sizes.phone);
  const allies = placed.slice(0, 3);
  const enemies = placed.slice(3);
  assert.equal(new Set(allies.map(one => one.y)).size, 1);
  assert.equal(new Set(enemies.map(one => one.y)).size, 1);
  assert.ok(allies[0].y > enemies[0].y);
  assert.deepEqual(allies.map(one => one.x), enemies.map(one => one.x));
});

test('landscape faces the allies on the left against the enemies on the right', () => {
  const placed = placements(...sizes.desktop);
  const allies = placed.slice(0, 3);
  const enemies = placed.slice(3);
  assert.ok(Math.max(...allies.map(one => one.x)) < 720);
  assert.ok(Math.min(...enemies.map(one => one.x)) > 720);
  assert.deepEqual(allies.map(one => one.size), enemies.map(one => one.size), 'the formations mirror each other');
});

test('the same stage always gives the same placements, and the smallest stage still has room', () => {
  assert.deepEqual(placements(1024, 600), placements(1024, 600));
  const tiny = placements(1, 1);
  assert.equal(tiny.length, 6);
  assert.ok(tiny.every(one => one.hitWidth === 44));
});

test('a smaller team keeps its side of the field in both orientations', () => {
  for (const count of [1, 2]) {
    for (const [width, height] of [sizes.phone, sizes.desktop]) {
      const placed = placements(width, height, count, count);
      assert.equal(placed.length, count * 2, `${count}v${count} at ${width}x${height}`);
      assert.ok(placed.every(one => one.hitWidth >= 44 && one.x > 0 && one.x < width));
      if (isPortrait(width, height)) assert.ok(placed[0].y > placed[count].y, 'allies on the lower row');
      else assert.ok(placed[0].x < width / 2 && placed[count].x > width / 2, 'allies left, enemies right');
    }
  }
});

test('attacks approach horizontally on desktop and vertically on a phone without crossing the target', () => {
  const actor = { x: 50, y: 400, size: 96 };
  assert.deepEqual(strikeApproach(actor, { ...actor, y: 180 }), { x: 50, y: 232.8, dx: 0, dy: -1 });
  assert.deepEqual(strikeApproach({ ...actor, y: 180 }, actor), { x: 50, y: 347.2, dx: 0, dy: 1 });
  const left = strikeApproach({ x: 800, y: 400, size: 200 }, { x: 400, y: 400, size: 200 });
  assert.equal(left.x, 510); assert.equal(left.dx, -1); assert.equal(left.dy, 0);
});
test('an overlapping or very close target never sends the attacker backwards past its origin', () => {
  const one = { x: 10, y: 20, size: 200 };
  assert.deepEqual(strikeApproach(one, one), { x: 10, y: 20, dx: 0, dy: 0 });
  const close = strikeApproach(one, { ...one, x: 15 });
  assert.ok(close.x > one.x && close.x < 15);
});

test('portrait rows never overlap their hit targets, even on the short stage a mutation sheet leaves', () => {
  // The hit target spans the figure and the caption under it, as placeHitTargets lays it out.
  const span = one => { const top = Math.max(0, one.y - one.size); return [top, top + Math.max(44, one.size + (one.caption ?? 42))]; };
  for (const [width, height] of [sizes.phone, sizes.narrow, [320, 255], [390, 260], [320, 208], [360, 300]]) {
    const placed = placements(width, height, 3, 3, true);
    const [allyTop] = span(placed[0]), [, enemyBottom] = span(placed[3]);
    assert.ok(enemyBottom <= allyTop + 1e-6, `${width}x${height}: enemy targets end at ${enemyBottom}, allies start at ${allyTop}`);
    assert.ok(placed.every(one => one.size > 0 && one.hitWidth >= 44), `${width}x${height}: visible figures, reachable targets`);
  }
});

// #1376: at 700 px a docked sheet leaves the field about 700 by 300, and the back row's names lay on the flank figures
// in front of them. A name, under its figure's feet, is clear of a flank figure across or below it. #1400: whatever its
// length (a French name, a long creature name): where the flank figure reaches its height, the name is drawn no wider
// than the room the formation leaves it (`nameRoom`, cut short past that by battle.css), and that room holds the
// roster's longest name, `Creature 3`, 72 px at 16 px in the display face.
const LONG_NAME = 400;
test('a back row\'s name stays clear of the flank figure in front of it, on the short field a docked sheet leaves', () => {
  const clear = (width, height) => {
    const placed = placements(width, height);
    return [[placed[2], placed[1], placed[0]], [placed[5], placed[4], placed[3]]].every(([back, ...front]) => front.every(one => {
      const half = Math.min(LONG_NAME, back.nameRoom ?? LONG_NAME) / 2;
      const name = { left: back.x - half, right: back.x + half, top: back.y + back.lift, bottom: back.y + back.lift + 42 };
      const figure = { left: one.x - one.size * .4, right: one.x + one.size * .4, top: one.y - one.size, bottom: one.y };
      return name.right <= figure.left + 1e-6 || figure.right <= name.left + 1e-6 || name.bottom <= figure.top + 1e-6 || figure.bottom <= name.top + 1e-6;
    }));
  };
  for (const [width, height] of [[700, 300], [620, 300], [759, 320], [700, 674], [1280, 660], [1280, 300]]) assert.ok(clear(width, height), `${width}x${height}`);
  for (const [width, height] of [[700, 300], [620, 300], [759, 320], [568, 230], [844, 346]]) {
    const rooms = placements(width, height).map(one => one.nameRoom).filter(room => room !== undefined);
    assert.ok(rooms.every(room => room >= 74 - 1e-6), `${width}x${height}: a room of ${rooms}`);
  }
  // The page draws a back row's name no wider than its room, its words cut short past it.
  const css = readFileSync(new URL('./battle.css', import.meta.url), 'utf8');
  assert.match(css, /\.creature\[style\*="--name-room"\] \.creature-name \{[^}]*margin-inline: calc\(\(100% - var\(--name-room\)\) \/ 2\);[^}]*overflow: hidden;[^}]*text-overflow: ellipsis;/);
  // A desktop's field keeps its figures' size: the cap is met only where the stage is short and narrow.
  assert.equal(placements(1280, 660)[0].size, 1280 * .205);
});

test('every figure stands above its caption by as much as the stage has room for, its caption where it always hung', () => {
  for (const [name, [width, height]] of Object.entries(sizes)) {
    for (const one of placements(width, height)) {
      assert.ok(one.lift >= 0 && one.lift <= 34, `${name}: a bounded lift`);
      assert.equal(one.caption, 42 + one.lift, `${name}: the caption keeps its place under the original feet`);
      assert.ok(one.y - one.size >= -1e-6, `${name}: a lifted figure stays inside the stage`);
    }
  }
  // A phone held upright has the room: every figure rises clear of its name.
  assert.ok(placements(...sizes.phone).every(one => one.lift > 20));
});

test('a caster\'s Crit! stays inside the field, whichever edge its figure stands at', () => {
  const field = 400, home = { x: 340, y: 300, size: 120 };
  const spot = calloutSpot(home, 110, field);
  assert.ok(spot.x + 110 / 2 <= field, 'the word ends inside the right edge');
  const left = calloutSpot({ x: 10, y: 300, size: 120 }, 110, field);
  assert.ok(left.x - 110 / 2 >= 0, 'and starts inside the left one');
  // A figure in the open keeps the word beside its head.
  const middle = calloutSpot({ x: 200, y: 300, size: 120 }, 40, field);
  assert.equal(middle.x, 200 + 120 * .42);
  assert.ok(calloutSpot({ x: 200, y: 20, size: 120 }, 0, field).y > 0, 'never off the top');
});

// #1361: an opponent is drawn flipped and faces left. Its open side is its left, where its head is, not its hind end.
test('a caster\'s Crit! stands on the side its figure faces: an opponent\'s left, an ally\'s right', () => {
  const field = 400, home = { x: 200, y: 300, size: 120 };
  assert.equal(calloutSpot(home, 40, field, null, 1).x, 200 + 120 * .42);
  assert.equal(calloutSpot(home, 40, field, null, -1).x, 200 - 120 * .42);
  assert.equal(calloutSpot(home, 40, field).x, calloutSpot(home, 40, field, null, 1).x, 'facing right unless told');
  // At the field's left edge an opponent's word stays whole inside it.
  assert.ok(calloutSpot({ x: 30, y: 300, size: 120 }, 40, field, null, -1).x - 20 >= 0);
  // On a short stage, a tie between both sides goes to the side it faces.
  const head = { rise: 110, wordsHeight: 22 }, short = { x: 200, y: 110, size: 96 }, open = 200 - 96 * .42;
  const middle = rect => (rect.left + rect.right) / 2;
  const tie = calloutSpot(short, 42, field, { ...head, covers: rect => (Math.abs(middle(rect) - open) < 10 ? 1 : 0) }, -1);
  assert.equal(tie.place, 'beside');
  assert.ok(Math.abs(tie.x - (open - 12)) < 1e-9, `the head's side first, 12 px on (${tie.x})`);
});

// The word's storyboard (docs/art/storyboards/movement.md, "A critical's word").
test('a caster\'s Crit! is sized on its figure and stands clear of the acting rim, still under the field\'s top', () => {
  const field = 400;
  // The type: 13% of the figure, never under 14 px nor over 20.
  assert.deepEqual([96, 117, 154, 300].map(size => calloutSpot({ x: 200, y: 300, size }, 0, field).type), [14, 15, 20, 20]);
  // The plate's bottom edge stands 6 px above the rim's top: the figure's height at rest, grown as the outer rim is.
  const spot = calloutSpot({ x: 200, y: 300, size: 100 }, 50, field, { rise: 113, wordsHeight: 20 });
  assert.equal(spot.y + 20 / 2, 300 - 113 - 6);
  // A figure near the field's top keeps the word inside it, as before.
  const high = calloutSpot({ x: 200, y: 60, size: 100 }, 50, field, { rise: 113, wordsHeight: 20 });
  assert.equal(high.y, high.size * .7);
  // With no figure measured, the word keeps the place it had beside the head.
  assert.equal(calloutSpot({ x: 200, y: 300, size: 100 }, 50, field).y, 300 - 100 * .92);
});

// M2 of docs/art/match-frame-follow-ups-plan.md (#1313): on a short stage the word stands beside the head when it
// cannot stand above it, at the top limit's height, on the nearest place where its plate covers no figure's rim.
test('a caster\'s Crit! that cannot stand above its head slides beside it, onto the nearest place clear of every rim', () => {
  const field = 390, home = { x: 200, y: 120, size: 117 }, head = { rise: 132, wordsHeight: 23 };
  const limit = calloutSpot(home, 44, field, head).y;
  // A rim from x 150 to 290 under the limit's height: the word slides to its nearest clear side, whole.
  const rim = rect => Math.max(0, Math.min(rect.right, 290) - Math.max(rect.left, 150)) * (rect.top < 60 ? 1 : 0);
  const beside = calloutSpot(home, 44, field, { ...head, covers: rim });
  assert.equal(beside.place, 'beside');
  assert.equal(beside.y, limit, 'at the top limit\'s height');
  assert.ok(beside.x - 22 >= 290 || beside.x + 22 <= 150, `clear of the rim (${beside.x})`);
  // The nearest clear side: the right edge of the rim (290) is nearer the word's open-side place (249) than the left.
  assert.ok(beside.x - 22 >= 290 && beside.x - 22 < 294, 'the nearest clear place, in 4 px steps');
  // Nothing covered where it stands: it stays there.
  assert.equal(beside.column, null, 'no column given, none searched within');
  const clear = calloutSpot(home, 44, field, { ...head, covers: () => 0 });
  assert.equal(clear.place, 'above'); assert.equal(clear.x, 200 + 117 * .42);
  // Room above: the word stands over the rim and never asks what it covers.
  const roomy = calloutSpot({ ...home, y: 300 }, 44, field, { ...head, covers: () => { throw new Error('not asked'); } });
  assert.equal(roomy.place, 'above'); assert.equal(roomy.y + 23 / 2, 300 - 132 - 6);
});

test('a caster\'s Crit! with no clear place takes the least covered one, still whole inside the field', () => {
  const field = 320, home = { x: 280, y: 110, size: 96 }, head = { rise: 110, wordsHeight: 22 };
  // Covered everywhere, least near the left edge.
  const spot = calloutSpot(home, 42, field, { ...head, covers: rect => 1 + rect.left });
  assert.equal(spot.place, 'beside');
  assert.equal(spot.x, 42 / 2 + 96 * .3 * .15, 'the leftmost place the word stays whole at');
  // On a tie between both sides, the open side (the word's place beside the head) wins.
  const middle = rect => (rect.left + rect.right) / 2;
  const tie = calloutSpot({ x: 160, y: 110, size: 96 }, 42, field, { ...head, covers: rect => (middle(rect) > 190.3 && middle(rect) < 210.4 ? 1 : 0) });
  assert.ok(Math.abs(tie.x - (160 + 96 * .42 + 12)) < 1e-9, `the open side first, 12 px on (${tie.x})`);
});

test('a caster\'s Crit! keeps a quarter of its plate over its caster\'s column: over a neighbour it would read as the neighbour\'s', () => {
  const field = 390, home = { x: 200, y: 120, size: 117 }, head = { rise: 132, wordsHeight: 23, column: { left: 140, right: 262 } };
  // Clear only from x 300, over the neighbour: a quarter of the plate (11 px) stays inside the column (to 262), on the
  // least covered place it may take.
  const spot = calloutSpot(home, 44, field, { ...head, covers: rect => Math.max(0, 300 - rect.left) });
  assert.equal(spot.place, 'beside');
  assert.ok(spot.x - 22 <= 251 && spot.x - 22 > 247, `a quarter over the column's edge (${spot.x})`);
  // Clear where the plate still touches the column: the nearest such place, as without the column.
  const near = calloutSpot(home, 44, field, { ...head, covers: rect => (rect.left < 240 ? 1 : 0) });
  assert.ok(near.x - 22 >= 240 && near.x - 22 < 244, `the nearest clear place (${near.x})`);
});

test('a figure\'s column is its art\'s visible span about its feet, grown as the rim is, mirrored when it is flipped', () => {
  const art = { bounds: [100, 50, 900, 1000], ground: [300, 1000] };
  // At scale .1 and grown 1.13: 200 texture px left of the feet, 600 right of them.
  const column = rimColumn(500, art, .1, false, 1.13);
  assert.ok(Math.abs(column.left - (500 - 22.6)) < 1e-9 && Math.abs(column.right - (500 + 67.8)) < 1e-9);
  // An opponent is drawn flipped: the long side is on its left.
  const flipped = rimColumn(500, art, .1, true, 1.13);
  assert.ok(Math.abs(flipped.left - (500 - 67.8)) < 1e-9 && Math.abs(flipped.right - (500 + 22.6)) < 1e-9);
});

// Codex on #1359: the read of an opponent's silhouette mirrored about the wrong side of its origin.
test('a point of the field falls on the texel Phaser draws there, a flipped figure included', () => {
  // Phaser's own drawing (TransformerImage): a texel u stands at -displayOriginX + u, plus -width + 2 × displayOriginX
  // when flipped, then scaled by -scale; an opponent's origin is mirrored (figureGeometry), so its ground stays home.
  const width = 1536, height = 1024, ground = [520, 980], scale = .09;
  for (const flipped of [false, true]) {
    const originX = flipped ? 1 - ground[0] / width : ground[0] / width, originY = ground[1] / height, origin = originX * width;
    for (const [u, v] of [[0, 0], [ground[0], ground[1]], [300, 400], [1400, 1000]]) {
      const local = -origin + u + (flipped ? -width + 2 * origin : 0);
      const dx = local * scale * (flipped ? -1 : 1), dy = (v - originY * height) * scale;
      const back = textureAt(dx, dy, scale, { originX, originY, width, height, flipped });
      assert.ok(Math.abs(back.u - u) < 1e-6 && Math.abs(back.v - v) < 1e-6, `${flipped ? 'flipped' : 'upright'} texel ${u},${v}: ${back.u},${back.v}`);
    }
    // The feet: the art's own ground, upright or flipped.
    assert.ok(Math.abs(textureAt(0, 0, scale, { originX, originY, width, height, flipped }).u - ground[0]) < 1e-9);
  }
});

test('a plaque over a creature at the field\'s edge is shifted the least that keeps it whole inside the field', () => {
  assert.equal(insideShift(-12, 121, 0, 320), 16, 'cut by the left edge: 4 px inside it');
  assert.equal(insideShift(0, 132, 0, 390), 4);
  assert.equal(insideShift(300, 330, 0, 320), -14, 'and by the right one');
  assert.equal(insideShift(450, 587, 0, 1440), 0, 'inside: not moved');
  // Wider than the field: its start stays readable.
  assert.equal(insideShift(-40, 400, 0, 320), 44);
});

// #1366: on a short phone the front row's plaques lay on the row above's health and stats.
test('a plaque that would lie on another creature\'s caption comes down onto its own creature\'s head, clear of it', () => {
  const field = { left: 0, right: 390 }, plaque = { left: 10, top: 150, right: 130, bottom: 170 };
  const above = { left: 0, top: 120, right: 125, bottom: 176 }, beside = { left: 135, top: 120, right: 255, bottom: 176 };
  // Down to 2 px under the caption above: a slide could not clear a caption as wide as the plaque.
  assert.deepEqual(plaqueClearance(plaque, [above, beside], 400, field), { dx: 0, dy: 176 + 2 - 150 });
  // A caption that does not reach the plaque, or that stands wholly over or under it, moves nothing.
  assert.deepEqual(plaqueClearance(plaque, [beside], 400, field), { dx: 0, dy: 0 });
  assert.deepEqual(plaqueClearance(plaque, [{ ...above, top: 100, bottom: 140 }], 400, field), { dx: 0, dy: 0 });
  assert.deepEqual(plaqueClearance(plaque, [{ ...above, top: 180, bottom: 200 }], 400, field), { dx: 0, dy: 0 });
  assert.deepEqual(plaqueClearance(plaque, [], 400, field), { dx: 0, dy: 0 });
});

test('a plaque slides aside when a neighbour\'s caption reaches only its edge, and comes down no further than over its own name', () => {
  const field = { left: 0, right: 844 }, plaque = { left: 235, top: 198, right: 370, bottom: 218 };
  // The row behind's stats end at 240, and its own name starts at 222: no room down, 7 px aside.
  const stats = { left: 208, top: 190, right: 240, bottom: 210 };
  assert.deepEqual(plaqueClearance(plaque, [stats], 222, field), { dx: 7, dy: 0 });
  // A slide is a quarter of the plaque at most, and stays inside the field: past that it comes down as far as it may.
  const wide = { left: 150, top: 190, right: 300, bottom: 210 };
  assert.deepEqual(plaqueClearance(plaque, [wide], 222, field), { dx: 0, dy: 2 });
  assert.deepEqual(plaqueClearance(plaque, [stats], 222, { left: 0, right: 372 }), { dx: 0, dy: 2 });
});

// #1375: the crests stood on the slot's top, not the head: on a wide field among the back row's captions, and pushed
// by the receipt onto their own names at 320 px.
test('a mutation\'s crest stands just over its creature\'s head, under the receipt, off every caption', () => {
  const field = { width: 700, height: 500 }, crest = { width: 140, height: 50 };
  const home = { x: 300, y: 400, size: 200, head: 260 };
  // The tip 4 px over the head, centred: 256 is its bottom.
  assert.deepEqual(crestSpot(home, crest, 1, field, 0), { x: 300, y: 256 - 25, scale: 1 });
  // Never past the field's side.
  assert.equal(crestSpot({ ...home, x: 20 }, crest, 1, field, 0).x, 74);
  // Under the receipt: its top 2 px under the inset.
  assert.equal(crestSpot(home, crest, 1, field, 240).y, 242 + 25);
  // A caption of the row behind where it would stand: it comes down onto its own creature, clear of it.
  const behind = { left: 250, top: 190, right: 380, bottom: 240 };
  const clear = crestSpot(home, crest, 1, field, 0, { own: { left: 250, top: 400, right: 350, bottom: 440 }, others: [behind] });
  assert.equal(clear.y - 25, 242);
});

test('a mutation\'s crest the receipt pushes onto its own name shrinks to fit over it, never under its words\' floor', () => {
  const field = { width: 320, height: 336 }, crest = { width: 140, height: 50 };
  const home = { x: 160, y: 140, size: 90, head: 70 }, own = { left: 120, top: 112, right: 200, bottom: 150 };
  // The receipt ends at 60: 48 px left between it and the name, the crest 50 tall.
  const spot = crestSpot(home, crest, 1, field, 60, { own, others: [] });
  assert.equal(spot.scale, (112 - 2 - 62) / 50);
  assert.ok(spot.y + 50 * spot.scale / 2 <= 112 - 2 + 1e-9, 'over its own name');
  // Never under the floor, where its smallest word, the one-line crest's numeral (12 px), is drawn at 11 px (#1398):
  // there it lies on its own name.
  assert.equal(CREST_FLOOR * 12, 11);
  assert.equal(crestSpot(home, crest, 1, field, 90, { own, others: [] }).scale, CREST_FLOOR, 'never under the floor');
  // A crest already drawn smaller than that keeps its size.
  assert.equal(crestSpot(home, crest, .6, field, 90, { own, others: [] }).scale, .6);
  // With room, it keeps its size.
  assert.equal(crestSpot({ ...home, y: 300, head: 220 }, crest, 1, field, 70, { own: { ...own, top: 280 } }).scale, 1);
});

// #1410: a docked card's parts stacked take their sum; side by side on one row, held sideways, the taller one's room.
test('a docked card reserves what its parts span together, stacked or side by side', () => {
  assert.equal(dockSpan([{ top: 0, height: 60 }, { top: 60, height: 50 }]), 110);
  assert.equal(dockSpan([{ top: 0, height: 85 }, { top: 18, height: 50 }]), 85);
  assert.equal(dockSpan([{ top: 10, height: 20 }, { top: 0, height: 40 }]), 40);
  assert.equal(dockSpan([]), 0);
});

// #1410: held sideways (568 by 320) the field's top holds a back row's plaque on its own name, and the front row's at
// the same height; a plaque with no room over its own caption stands on its own name, which the page hides.
test('a plaque the field\'s top holds on its own caption stands on its own name, over its badges and inside the field', () => {
  const name = { left: 100, top: 109, right: 170, bottom: 125 };
  // A front-row plaque pinned at the field's top, on its name: it comes down to the name's line.
  assert.deepEqual(onOwnName({ left: 113, top: 90, right: 157, bottom: 109 }, { top: 109, name, badges: 131 }, 90), { dy: 17.5, limit: 131, under: true });
  // A taller plaque rises off its badges: its foot 2 px over them.
  const tall = onOwnName({ left: 90, top: 90, right: 180, bottom: 118 }, { top: 109, name, badges: 130 }, 90);
  assert.equal(90 + tall.dy + 28, 128);
  // The name's line above the field's top: the plaque stays at the field's top.
  assert.equal(onOwnName({ left: 109, top: 90, right: 153, bottom: 109 }, { top: 81, name: { left: 100, top: 81, right: 170, bottom: 97 }, badges: 99 }, 90).dy, 0);
  // A plaque 2 px or more over its own caption keeps its place; with a tag, the tag's top is the caption's.
  assert.equal(onOwnName({ left: 113, top: 80, right: 157, bottom: 99 }, { top: 109, name, badges: 127 }, 60), null);
  assert.notEqual(onOwnName({ left: 113, top: 80, right: 157, bottom: 99 }, { top: 98, name, badges: 127 }, 60), null);
});

test('places in the order that cross another creature\'s plaque show their rank alone; words that only touch do not', () => {
  const at = (left, top, order = true) => ({ order, chips: [{ left, top, right: left + 95, bottom: top + 28 }] });
  assert.equal(placesCross([at(24, 92), at(109, 90)]), true);
  assert.equal(placesCross([at(24, 92), at(200, 90)]), false);
  assert.equal(placesCross([at(24, 92, false), at(109, 90, false)]), false);
  assert.equal(placesCross([at(24, 92), at(119, 92)]), true);
  assert.equal(placesCross([at(24, 92), at(122, 92)]), false);
});
