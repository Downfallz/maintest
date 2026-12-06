import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NAME_ROOM, isPortrait, placements, drawnNameRooms, strikeApproach, calloutSpot, insideShift, drawnPart, besideHead, plaqueClearance, plaquesApart, plaquesTouching, crestSpot, CREST_FLOOR, rimColumn, textureAt } from './battle-layout.js';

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
// in front of them. A name under its figure's feet is clear of a flank figure across or below it. #1400: a name is
// not always about 70 px: a long one reached the flank figure. Wherever the flank figure is not clear below, the
// back row carries the room across its name (`nameRoom`), and the page cuts the name there.
// Elsewhere a name of any width clears it below.
test('a back row\'s name of any length stays clear of the flank figure in front of it', () => {
  const clear = (width, height) => {
    const placed = placements(width, height);
    return [[placed[2], placed[1], placed[0]], [placed[5], placed[4], placed[3]]].every(([back, ...front]) => front.every(one => {
      const half = (back.nameRoom ?? 1e6) / 2;
      const name = { left: back.x - half, right: back.x + half, top: back.y + back.lift, bottom: back.y + back.lift + 42 };
      const figure = { left: one.x - one.size * .4, right: one.x + one.size * .4, top: one.y - one.size, bottom: one.y };
      return name.right <= figure.left + 1e-6 || figure.right <= name.left + 1e-6 || name.bottom <= figure.top + 1e-6 || figure.bottom <= name.top + 1e-6;
    }));
  };
  for (const [width, height] of [[700, 300], [620, 300], [759, 320], [700, 456], [800, 338], [700, 674], [1280, 660], [1280, 300], [568, 144], [844, 214]]) {
    assert.ok(clear(width, height), `${width}x${height}`);
  }
  // A desktop's field keeps its figures' size: the cap is met only where the stage is short and narrow.
  assert.equal(placements(1280, 660)[0].size, 1280 * .205);
});

test('only the back row keeps its name to a room, a name about 70 px at least on a phone\'s or a tablet\'s field', () => {
  for (const [width, height] of [[700, 300], [620, 300], [800, 338]]) {
    const placed = placements(width, height);
    assert.deepEqual(placed.map(one => one.nameRoom !== undefined), [false, false, true, false, false, true], `${width}x${height}`);
    assert.ok(placed[2].nameRoom >= NAME_ROOM - 1e-6 && placed[2].nameRoom === placed[5].nameRoom, `${width}x${height}`);
  }
  // A tall field stands the flank figure clear below every name: no room is kept.
  assert.ok(placements(700, 674).every(one => one.nameRoom === undefined));
  assert.ok(placements(...sizes.phone).every(one => one.nameRoom === undefined), 'portrait rows have no flank');
});

// #1410: held sideways at 568 by 320 the field is 144 px tall, and a back row's caption reached its top: its plaque lay
// on its own name. A short field (a floor of 120 px or less) opens each side into three columns, the back row's and
// the flank's badges on one row (docs/art/storyboards/movement.md, "The formation on a short field").
test('a short landscape field stands each side in three columns, the back row low enough for its plaque', () => {
  const placed = placements(568, 144);
  assert.deepEqual(placed.map(one => Math.round(one.x * 10) / 10), [230, 51.1, 150.5, 338, 516.9, 417.5]);
  assert.deepEqual(placed.slice(0, 3).map(one => Math.round(one.y + one.lift)), [96, 72, 61]);
  assert.deepEqual(placed.map(one => one.badgesRow === true), [false, true, true, false, true, true]);
  // #1430: every place says the field is short (an order's place is its disc alone), and the back row's disc stands beside its head.
  assert.deepEqual(placed.map(one => [one.shortField === true, one.besideHead === true]), [[true, false], [true, false], [true, true], [true, false], [true, false], [true, true]]);
  // A one-row caption's name starts about 28 px over the figure's unlifted foot (the storyboard's box model, read on the
  // page by battle-playback.spec.js): 32 px at least under the field's top, the tallest plaque's 30 and 2 to spare.
  const back = placed[2];
  assert.ok(back.y + back.lift - 28 >= 32, 'room for the tallest plaque over the back row\'s name');
  // The flank's head rises past the back row's name: the name keeps to the room between the flank and the front.
  assert.ok(back.nameRoom >= NAME_ROOM && placed[5].nameRoom === back.nameRoom);
});

test('a field taller than 164 px, and a portrait stage, keep the wedge they had', () => {
  for (const [width, height] of [[844, 214], [568, 165], [700, 300], [1280, 660]]) {
    const placed = placements(width, height);
    assert.deepEqual(placed.map(one => Math.round(one.x / width * 1e6) / 1e6), [.36, .12, .23, .64, .88, .77], `${width}x${height}`);
    assert.ok(placed.every(one => one.badgesRow === undefined && one.shortField === undefined && one.besideHead === undefined), `${width}x${height}`);
  }
  assert.ok(placements(...sizes.phone).every(one => one.badgesRow === undefined));
  assert.equal(placements(568, 164)[0].x, 568 * .405, 'a floor of 120 is short');
});

// The layout's figure is a box `size` tall: higher than most art stands. On a desktop with a sheet docked beside the field
// (768 by 670) the box reached a back row's name while the flank's drawn head stood far under it, and `Gloom Stalker`
// was cut to `Gloom …` for nothing. The scene, which knows each figure's drawn head, keeps a room only where a figure
// of the same side rises past the back row's name (its foot and the 42 px under it).
const withHeads = (placed, rise = .75) => placed.map(one => ({ ...one, head: one.y - one.size * rise }));
test('a back row keeps its name room only where a drawn figure beside it reaches the name', () => {
  const desk = placements(768, 670);
  assert.ok(desk[2].nameRoom !== undefined, 'the layout\'s box reaches the name');
  assert.ok(drawnNameRooms(withHeads(desk)).every(one => one.nameRoom === undefined), 'the drawn flank stands under it');
  for (const [width, height] of [[700, 300], [568, 144]]) {
    const kept = drawnNameRooms(withHeads(placements(width, height)));
    assert.deepEqual(kept.map(one => one.nameRoom !== undefined), [false, false, true, false, false, true], `${width}x${height}`);
  }
  // A figure whose head is not known yet keeps the layout's room, the safe side.
  assert.deepEqual(drawnNameRooms(placements(700, 300)), placements(700, 300));
  // Each side on its own: a team of two has no back row, and keeps no room.
  assert.ok(drawnNameRooms(withHeads(placements(700, 300, 2, 3))).slice(0, 2).every(one => one.nameRoom === undefined));
});

// The page cuts a name where the formation counts on it: a creature given `--name-room` (placeHitTargets) has its name
// on one line, cut with an ellipsis at that width and centred, but never narrower than its caption lets it be.
test('the page cuts a back row\'s name at the room the formation leaves', () => {
  const sheet = readFileSync(new URL('./battle.css', import.meta.url), 'utf8');
  const rule = sheet.match(/#battle \.creature\[style\*="--name-room"\] \.creature-name \{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /margin-inline: max\(var\(--name-spill, 0px\), calc\(\(100% - var\(--name-room\)\) \/ 2\)\);/);
  for (const part of ['overflow: hidden;', 'white-space: nowrap;', 'text-overflow: ellipsis;']) assert.ok(rule.includes(part), part);
  const targets = readFileSync(new URL('../battle/src/targets.ts', import.meta.url), 'utf8');
  assert.match(targets, /--name-room/);
  // A short field's back row and flank keep their badges on one row, running past the caption's sides as the stats do.
  assert.match(sheet, /#battle \.creature\[data-badges="row"\] \.creature-badges \{[^}]*flex-wrap: nowrap;/);
  assert.match(targets, /dataset\.badges/);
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

// #1410: at 568 by 320 a front creature's two plaques, stacked, reached down onto its own name when its badges took two
// rows. A plaque that lies on its own caption rises clear of it, 2 px over its name, but never above the field's top.
test('a plaque that lies on its own name rises over it, never above the field', () => {
  const plaque = { left: 100, top: 30, right: 230, bottom: 72 };
  assert.deepEqual(plaqueClearance(plaque, [], 66, { left: 0, right: 568, top: 0 }), { dx: 0, dy: 66 - 2 - 72 });
  assert.deepEqual(plaqueClearance(plaque, [], 66, { left: 0, right: 568, top: 26 }), { dx: 0, dy: -4 }, 'up to the field\'s top');
  // Risen, it still keeps off another creature's caption: the rise is where its search starts.
  const neighbour = { left: 0, top: 10, right: 110, bottom: 40 };
  assert.deepEqual(plaqueClearance(plaque, [neighbour], 66, { left: 0, right: 568, top: 0 }), { dx: 12, dy: -8 });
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

// #1435: a back row's long name is cut to its room with an ellipsis; its words' range still spans the whole text. What
// the plaques and the crests clear is what is drawn: across, the words inside the part's own box when the part cuts.
test('a part that cuts its words is drawn only inside its own box across, and a part that lets them spill is drawn whole', () => {
  const words = { left: 40, top: 120, right: 260, bottom: 135 }, block = { left: 95, top: 118, right: 207, bottom: 137 };
  assert.deepEqual(drawnPart(words, block, true), { left: 95, top: 120, right: 207, bottom: 135 });
  assert.deepEqual(drawnPart(words, block, false), words, 'stats wider than their caption are drawn past it');
  const short = { left: 120, top: 120, right: 180, bottom: 135 };
  assert.deepEqual(drawnPart(short, block, true), short, 'words that fit: their own box');
});

// #1430 (the owner, 2026-12-05): on a short field a back row's order place, its number's disc, stands beside its head,
// not over it: half the disc over the head's height, never above the field's top, 2 px past its own hit box on the side
// it faces, or on the other where that side is too narrow (docs/art/storyboards/movement.md, "The formation on a short field").
test('a back row\'s disc stands beside its head on the side it faces, or the other where that one is too narrow', () => {
  const field = { left: 0, top: 90, right: 568 };
  const disc = { left: 138, top: 90, right: 164, bottom: 116 };
  const own = { left: 129, right: 173, head: 106 };
  const front = { left: 207, top: 40, right: 253, bottom: 250 }, flank = { left: 29, top: 60, right: 73, bottom: 250 };
  assert.deepEqual(besideHead(disc, own, 1, [front, flank], field), { dx: 175 - 138, dy: 93 - 90 });
  // An opponent faces left.
  const enemy = { left: 395, right: 439, head: 106 }, theirs = { left: 404, top: 90, right: 430, bottom: 116 };
  assert.deepEqual(besideHead(theirs, enemy, -1, [{ left: 315, top: 40, right: 361, bottom: 250 }], field), { dx: 367 - 404, dy: 3 });
  // The facing side narrower than the disc and 2 px either side: the outer one.
  const near = { ...front, left: 200 };
  assert.deepEqual(besideHead(disc, own, 1, [near, flank], field), { dx: 101 - 138, dy: 3 });
  // Never above the field's top.
  assert.equal(besideHead(disc, { ...own, head: 95 }, 1, [front], field).dy, 0);
  // A neighbour's plaque on the facing side, its figure's box clear: the outer one too.
  assert.deepEqual(besideHead(disc, own, 1, [{ left: 190, top: 92, right: 216, bottom: 118 }, flank], field), { dx: 101 - 138, dy: 3 });
  // Neither side clear: the side with more room, kept 4 px inside the field.
  const tight = { left: 0, top: 90, right: 200 };
  assert.deepEqual(besideHead(disc, own, 1, [{ ...front, left: 180 }, { ...flank, right: 125 }], tight), { dx: 170 - 138, dy: 3 }, 'more room facing');
  assert.equal(besideHead({ left: 10, top: 90, right: 36, bottom: 116 }, { left: 8, right: 52, head: 106 }, -1, [], { left: 0, top: 90, right: 568 }).dx + 10, 54,
    'the facing side would leave the field: the other side');
  // A box astride the figure's edge leaves that side no room: with neither side clear, the other one.
  assert.deepEqual(besideHead(disc, own, 1, [{ left: 170, top: 92, right: 215, bottom: 118 }, { ...flank, right: 110 }], field), { dx: 101 - 138, dy: 3 });
});

// Once beside its head, the disc keeps off every other creature's caption as any plaque does (`plaqueClearance`): a
// front's stats that spill past its button to the disc move it aside. A move that would bring it back onto a figure or
// a plaque it stood clear of is not taken: it keeps beside the head.
test('a back row\'s disc beside its head keeps off a caption that reaches it, unless that brings it onto a figure', () => {
  const field = { left: 0, top: 90, right: 568 };
  const disc = { left: 138, top: 90, right: 164, bottom: 116 }, own = { left: 129, right: 173, head: 106 };
  const front = { left: 207, top: 40, right: 253, bottom: 250 };
  assert.deepEqual(besideHead(disc, own, 1, [front], field, { captions: [{ left: 200, top: 100, right: 260, bottom: 125 }], own: 123 }), { dx: 34, dy: 3 });
  const nearer = { ...front, left: 205 };
  assert.deepEqual(besideHead(disc, own, 1, [nearer], field, { captions: [{ left: 160, top: 100, right: 176, bottom: 125 }], own: 123 }), { dx: 37, dy: 3 });
});

// #1416: at 568 by 320 an order's place over a front creature (`1 Instinct`, about 90 px) lay 12 px over its back row's,
// each place being wider than its column. The plaques of a side are laid out together: two that come within 2 px move
// apart sideways, each its half, within the quarter of its width it may slide off its creature and 4 px inside the field.
test('two plaques that lie on each other move apart sideways, each its half, within the quarter it may slide', () => {
  const field = { left: 0, right: 568 };
  const flank = { left: 8, top: 90, right: 94, bottom: 120, anchor: 51 };
  const back = { left: 103, top: 90, right: 199, bottom: 120, anchor: 151 }, front = { left: 187, top: 102, right: 273, bottom: 132, anchor: 230 };
  // 12 px over each other: 14 to part them with 2 to spare, 7 each; the back's place then stands 2 px from the flank's.
  assert.deepEqual(plaquesApart([flank, back, front], field), [0, -7, 7]);
  // Apart already, by 2 px or more across or down, or alone: nothing moves.
  assert.deepEqual(plaquesApart([flank, { ...back, left: 96, right: 192 }], field), [0, 0]);
  assert.deepEqual(plaquesApart([back, { ...front, top: 122, bottom: 152 }], field), [0, 0]);
  assert.deepEqual(plaquesApart([back], field), [0]);
  assert.deepEqual(plaquesApart([], field), []);
});

test('a plaque that cannot move its half leaves the rest to the other, and neither leaves its quarter', () => {
  const field = { left: 0, right: 568 };
  // The left one already at the field's edge, 4 px in: the right one takes all 14.
  const edge = { left: 4, top: 0, right: 100, bottom: 30, anchor: 52 }, next = { left: 88, top: 0, right: 184, bottom: 30, anchor: 136 };
  assert.deepEqual(plaquesApart([edge, next], field), [0, 14]);
  // The left one already slid its quarter (24 px) off its creature: the right one takes all 14 again.
  assert.deepEqual(plaquesApart([{ ...edge, left: 200, right: 296, anchor: 272 }, { ...next, left: 284, right: 380, anchor: 332 }], field), [0, 14]);
  // Both held at their quarter: they part as far as they may, and no further.
  const held = plaquesApart([{ left: 100, top: 0, right: 200, bottom: 30, anchor: 150 }, { left: 110, top: 0, right: 210, bottom: 30, anchor: 160 }], field);
  assert.deepEqual(held, [-25, 25]);
});

test('three plaques in a row part from the middle out, each kept 2 px from the next', () => {
  const field = { left: 0, right: 568 }, at = (left, anchor) => ({ left, top: 0, right: left + 60, bottom: 20, anchor });
  const moved = plaquesApart([at(100, 130), at(150, 180), at(200, 230)], field);
  const lefts = [100, 150, 200].map((left, i) => left + moved[i]);
  assert.ok(lefts[1] - (lefts[0] + 60) >= 1.9 && lefts[2] - (lefts[1] + 60) >= 1.9, `apart: ${moved}`);
  assert.ok(Math.abs(moved[1]) < .5, `the middle one stays, its neighbours part from it: ${moved}`);
});

// #1416: in the runner's DejaVu Sans the six places of an order (92 to 102 px) do not fit in 568 px, even moved apart.
// Where two still touch, the page shows each place's disc alone (`data-places="disc"`): the owner's choice.
test('two plaques still on each other once moved apart are named, so the page can narrow them', () => {
  const field = { left: 0, right: 568 }, at = (left, width) => ({ left, top: 0, right: left + width, bottom: 30, anchor: left + width / 2 });
  const fits = [at(8, 86), at(103, 96), at(187, 86)];
  assert.deepEqual(plaquesTouching(fits, plaquesApart(fits, field)), []);
  const wide = [at(4, 102), at(60, 102), at(116, 102)];
  // Three 102 px plaques over 112 px of creatures: as far apart as their quarters allow, two still touch.
  assert.deepEqual(plaquesTouching(wide, plaquesApart(wide, field)), [[0, 1]]);
  // Unmoved, and nearer than the margin across and down.
  assert.deepEqual(plaquesTouching([at(0, 50), at(51, 50)]), [[0, 1]]);
  assert.deepEqual(plaquesTouching([at(0, 50), { ...at(51, 50), top: 40, bottom: 60 }]), []);
});
