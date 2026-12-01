import test from 'node:test';
import assert from 'node:assert/strict';
import { isPortrait, placements, strikeApproach, calloutSpot } from './battle-layout.js';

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

// The word's storyboard (docs/art/storyboards/movement.md, "A critical's word").
test('a caster\'s Crit! is sized on its figure and stands clear of the acting rim, still under the field\'s top', () => {
  const field = 400;
  // The type: 13% of the figure, never under 14 px nor over 20.
  assert.deepEqual([96, 117, 154, 300].map(size => calloutSpot({ x: 200, y: 300, size }, 0, field).type), [14, 15, 20, 20]);
  // The plate's bottom edge stands 6 px above the rim's top: the figure's height at rest, grown as the outer rim is.
  const spot = calloutSpot({ x: 200, y: 300, size: 100 }, 50, field, { rise: 113, wordsHeight: 20 });
  assert.equal(spot.y + 20 / 2, 300 - 113 - 6);
  // A figure near the field's top with no width measured keeps the word inside it, as before.
  const high = calloutSpot({ x: 200, y: 60, size: 100 }, 50, field, { rise: 113, wordsHeight: 20 });
  assert.equal(high.y, high.size * .7); assert.equal(high.beside, false);
  // With no figure measured, the word keeps the place it had beside the head.
  assert.equal(calloutSpot({ x: 200, y: 300, size: 100 }, 50, field).y, 300 - 100 * .92);
});

// M2 (docs/art/match-frame-follow-ups-plan.md, question 1): on a short stage the word cannot stand above the rim
// without leaving the field, so it stands beside the head, its plate's top level with the rim's, clear of its side.
test('a caster\'s Crit! stands beside the head when the field leaves no room above the rim', () => {
  const field = 390, head = { rise: 113, wordsHeight: 20, halfWidth: 60 };
  // Room above: above, as before, and not beside.
  const above = calloutSpot({ x: 200, y: 300, size: 100 }, 44, field, head);
  assert.equal(above.beside, false); assert.equal(above.y + 10, 300 - 113 - 6);
  // Above, the word stays over its own rim, short of a neighbour's name: its right edge at the rim's side at most.
  assert.equal(calloutSpot({ x: 200, y: 300, size: 100 }, 44, field, { ...head, halfWidth: 50 }).x + 22, 250);
  // No room above: on the rim's right, 6 px clear of its side, the plate's top level with the rim's top.
  const right = calloutSpot({ x: 120, y: 140, size: 100 }, 44, field, head);
  assert.equal(right.beside, true);
  assert.equal(right.x - 44 / 2, 120 + 60 + 6);
  assert.equal(right.y - 10, 140 - 113);
  // At the field's right edge the right side would leave the field: on the left, as clear.
  const left = calloutSpot({ x: 330, y: 140, size: 100 }, 44, field, head);
  assert.equal(left.beside, true); assert.equal(left.x + 44 / 2, 330 - 60 - 6);
  // Never above the field's top limit, even beside.
  const top = calloutSpot({ x: 120, y: 100, size: 100 }, 44, field, head);
  assert.equal(top.y, top.size * .7);
  // A field too narrow for either side keeps the word whole inside it.
  const narrow = calloutSpot({ x: 60, y: 140, size: 100 }, 44, 130, head);
  assert.ok(narrow.x - 22 >= 0 && narrow.x + 22 <= 130);
});
