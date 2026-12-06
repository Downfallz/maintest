# Storyboards: the movement

The body and camera language every action shares, whatever its spell: how a figure loads, strikes, is struck, falls,
rests, how the view answers a hit, the word a critical leaves on its caster, where a turnover's plaques stand over a creature, where the formation stands on a short field, and where a mutation's crest
stands over the creature that took it. It is BC5 of
[the battle's craft plan](../battle-craft-plan.md). It stages no spell: BC6 to BC8 place each spell's own beats on
top of these, and [Strike](base-actions.md) already names which of its beats are this file's. The numbers here are the defaults a staging does not repeat.

The weight of a blow is read from the host's confirmed outcome, `cue.changes`: the health each recipient lost, in
points. The scene does not know a creature's maximum health, so the scale is in absolute points (*house*). In
`data/`, a creature has 30 base health, Strike deals 3 and Pummel 2, and the damage amounts of the spells run from 1
to 11, most of them between 2 and 7.

| Weight | Health lost by the figure | Examples |
| --- | --- | --- |
| light | 0 to 3, or contact with no change | Strike (3), Pummel (2), Quill (3) |
| medium | 4 to 6 | most family spells |
| heavy | 7 or more, or a defeat | the capstones, any killing blow |

The blow's weight, which decides the anticipation and the hit stop, is the heaviest among the figures it struck. Each
struck figure's own loss decides its flash, its recoil and what it adds to the camera.

## A melee blow

### Intent

The player reads who struck whom and how hard, from the body alone: a light blow is a jab, a heavy one is wound up,
lands with a stop and throws its target back. Every melee action plays it, so it is a grammar and not a show: it
takes no more attention than the blow's weight earns, and the spell's own beats (BC6) sit on top of it.

### Today

Filmed at `7ddc6a9`, 390 by 844, 1×, a1 on b1, no health change given: Strike and Pummel, each a whole action (12
frames every 240 ms) and a contact (24 frames every 60 ms).

- Strike and Pummel give the same sheets, frame for frame: Pummel's "Hammer with a huge front paw" is staged exactly
  as the base attack. Nothing in the body says which blow is heavier.
- 0 to 180 ms: a pale arc on a1's body, the cast's gather, on a melee blow.
- 0 to 240 ms: the draw back is not seen; a1 stays on its ground ring.
- 240 to 840 ms: the strike, `Cubic.In`. At 540 ms a1 has barely left its ring, at 660 ms it is a quarter of the way,
  at 720 ms half. At 840 ms a1 covers b1's feet and lower body; b1's head stays clear.
- 900 ms: the strokes appear on b1. No flash at any frame, no hit stop: a1 starts back at 960 ms.
- 840 to 1400 ms: b1's recoil (12 px and 4°, out and back) cannot be told from b1 standing still on either sheet.
- 1380 ms: a1 is home. 1680 to 2640 ms: the same frame five times.

### Beats

The rows are the heavy blow, the one that leans hardest on the windows. A light and a medium blow keep the same
beats on shorter numbers, listed under the table.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 0 | 240 | windup | the caster | Draw back 32 px away from the target and lean back 12° (*house*), eased `Cubic.Out`, so it slows as it loads. | [Anticipation](../battle-craft.md#anticipation), [Easing families](../battle-craft.md#easing-families) |
| 240 | 80 | windup | the caster | Held at the far end of the draw back, 80 ms (*house*): the heavy blow is wound up before it goes. | [Anticipation](../battle-craft.md#anticipation) |
| 320 | 520 | windup | the caster | The strike to the approach point (`strikeApproach`), eased `Cubic.In`, leaning 9° into the blow. Shorter than a light strike's 600 ms over a longer way, so it arrives faster. | [Contact and follow-through](../battle-craft.md#contact-and-follow-through) |
| 720 | 120 | windup | the caster | Stretch 8% (*house*, the book's ceiling) along the main axis of the travel (up and down on a phone held upright, across on a wide screen), the other axis narrowed to keep the volume, about the feet: the image's origin is already its ground anchor. | [Squash and stretch](../battle-craft.md#squash-and-stretch) |
| 840 | 120 | impact | the caster and the target | Hit stop, 120 ms (*house*). The caster holds at contact, stretched; the target trembles ±2 px across the line of the blow, 30 ms a swing (*house*). Made of the two figures' tween delays, not the global time scale: the spell's motif and burst play through the stop. | [Hit stop](../battle-craft.md#hit-stop) |
| 840 | 80 | impact | the target | Hit flash: the target filled flat in bone (`--bone`), 80 ms, then its tint cleared. Only on a figure that lost health, and not when the spell's own staging flashes it. | [Hit flash](../battle-craft.md#hit-flash), [Flash limits](../battle-craft.md#flash-limits) |
| 840 | 264 | impact | the camera | The target's loss adds 0.55 to the trauma, which falls by 0.25 every 120 ms: still by 1104 ms. See "The camera" below. | [Shake from trauma](../battle-craft.md#shake-from-trauma) |
| 960 | 80 | impact | the caster | The stretch released to rest, eased `Quad.Out`. | [Squash and stretch](../battle-craft.md#squash-and-stretch) |
| 960 | 640 | impact | the target | Recoil after the stop: 26 px and 8° (*house*) along the line from the caster's home to the target's, 280 ms out eased `Quad.Out`, held 80 ms, 280 ms back. | [Recoil](../battle-craft.md#recoil) |
| 1020 | 720 | impact | the caster | The return home, eased `Back.Out` with an overshoot of 1.2 (*house*): past home by a few pixels, then still. | [Contact and follow-through](../battle-craft.md#contact-and-follow-through), [Easing families](../battle-craft.md#easing-families) |
| 1740 | 800 | impact | the field | Nothing new. Both figures at home and breathing again. The result is read here. | [The hold before the number](../battle-craft.md#the-hold-before-the-number), [Breath at rest](../battle-craft.md#breath-at-rest) |

The scale, light / medium / heavy (all *house*):

- Draw back: 20 px and 8° / 26 px and 10° / 32 px and 12°, over 240 ms. Hold: none / 40 ms / 80 ms. Strike: 600 ms
  from 240 / 560 ms from 280 / 520 ms from 320. The windup ends at 840 ms in all three.
- Stretch from 720 ms: 5% / 6.5% / 8%.
- Hit stop from 840 ms: 60 / 90 / 120 ms. Tremor ±2 px in all three.
- Hit flash: 80 ms in all three: it says "lost health", not how much. None when the figure lost nothing.
- Stretch released at the end of the stop: 900 / 930 / 960 ms, over 80 ms.
- Recoil from the end of the stop: 12 px and 4° / 18 px and 6° / 26 px and 8°; held 0 / 40 / 80 ms; 280 ms out and
  280 ms back. It ends at 1460 / 1530 / 1600 ms. A figure struck with no loss recoils as a light one.
- Return home 60 ms after the stop: from 960 / 990 / 1020 ms, 720 ms: home at 1680 / 1710 / 1740 ms.
- Trauma added: 0.25 / 0.40 / 0.55.

The light column is Strike's storyboard to the millisecond. A blow that strikes several figures stops once, for its
heaviest, and each figure recoils and flashes for its own loss. A blow that defeats its target plays "A death" for
that target instead of the recoil.

### Reduced motion

Nothing. The frame after the action is shown at once for 650 ms with the result text, as today: no draw back, no
stretch, no stop, no flash, no recoil, no shake.

### Cost

- Objects: none. Every beat is a tween of the two figures' position, angle, scale or tint: no draw call, no particle.
- Tweens at the peak: three on the caster (or one chain, `Phaser.Tweens.TweenManager#chain`), two on each struck
  figure (the tremor, the recoil). The flash is a tint.
- The cancel path (`clearMotion`) gains, for every figure: the scale back to the figure's own (from
  `figureGeometry`), the tint cleared, as it already sets the position home and the angle to 0. The stop is made of
  tween delays, so `killAll` already ends it: no time scale to restore, no timer to remove. A skip during the flash,
  the stop or the stretch leaves each figure home, at its scale, untinted.
- The breath (below) must not write the scale of a figure a tween holds.
- Built by BC5: the weight read from `cue.changes`, the scaled draw back and hold, the stretch, the stop, the scene's
  own hit flash (the scene's, not the kit's: it must play before the kit has loaded), the recoil after the stop, the
  `Back.Out` return. The laboratory's sample, which has no `visual`, is played by the same beats; its 14 sparks drawn
  by hand become the kit's burst. BC6 places Strike's and Pummel's own beats on top.

### On the film strip

Filmed at 390 by 844, 1×, a1 on b1, from the repository with the bundle built, the sheets written outside it:

```bash
node scripts/battle/filmstrip.mjs spell:heavy_strike:v1 --actor a1 --targets b1 --damage 3 --out <folder>/light.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 5 --out <folder>/medium.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 8 --out <folder>/heavy.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 8 \
  --frames 24 --interval 60 --columns 6 --out <folder>/heavy-contact.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 0 \
  --frames 24 --interval 60 --columns 6 --out <folder>/nothing-lost-contact.png
```

- Light sheet: the frames Strike's storyboard lists, with its gather left to BC6.
- Heavy, 240 ms: a1 plainly below its ground ring, further than on the light sheet at 240 ms, leaning away from b1.
- Heavy contact, 240 and 300 ms: a1 in the same place on both frames (the hold).
- Heavy contact, 480 ms: a1 still within a tenth of the way to b1. 720 ms: about halfway.
- Heavy contact, 840 and 900 ms: a1's silhouette touches b1's and does not cover b1's head. b1 filled flat in bone
  at 840 and 900 ms and on no other frame. a1 at the same place on both frames.
- Heavy contact, 960 ms: b1 no longer filled; a1 still touching b1 (the stop ends here).
- Heavy contact, 1080 ms: a1 has left b1. b1 off its ring, away from a1, further than on the light sheet at 1080 ms.
- Heavy contact, 1260 and 1320 ms: b1 at the same place, the far end of its recoil (the hold: out from 960 ms for
  280 ms, held from 1240 to 1320 ms).
- Heavy sheet, 1680 ms: b1 home. a1 within a few pixels of its ring, past it or on it.
- Heavy sheet, 1920 ms: both figures home. Nothing else on the field but the spell's own motif, if it still fades.
- Medium sheet, 1200 ms: b1's recoil visibly shorter than the heavy's and longer than the light's.
- Nothing lost, 840 to 960 ms: no frame with b1 filled; b1 still recoils, as on the light sheet.

The sheets cannot show the 8% stretch on a figure 130 px tall (about 10 px), the 2 px tremor, the shake, the
`Back.Out` overshoot or the feel at full speed: do not judge them from a sheet.

### Left

- The weight is read in absolute points, 0 to 3, 4 to 6, 7 and up. A creature's maximum health would make it a share,
  but the scene frame does not carry it; if it ever does, the scale should become one.
- The anticipation is scaled by the outcome the host confirmed, before the number is shown. It shows nothing the
  frame does not already hold (ADR 0131). Settled by the owner, 2026-11-19: kept.
- A heavy blow holds 80 ms at the end of its draw back and strikes in 520 ms: the windup stays 840 ms, so
  `table/battle-timing.js` does not move. The draw back and the strike are no longer `DRAW_MS` and `STRIKE_MS`
  for a medium or heavy blow; the code keeps their sum.
- A figure that loses nothing is not flashed: the flash says "lost health". This settles the question Strike's
  storyboard left. It still recoils, as a light blow: contact happened (ADR 0131).
- The recoil is in pixels, as today, whatever the figure's size on the screen. On a wide screen 26 px is a smaller
  share of a larger figure; scaling it by `home.size` is a choice for the film to make.
- The hit stop is two delays, not a frozen clock. The book's `setGlobalTimeScale` route would freeze the motif and the
  burst too, and the book itself warns against it for that.
- At 2× a light stop is 30 ms, under two frames: a film at `--speed 2` says whether it still reads.

## A cast and a projectile

### Intent

A caster who does not move still acts: its body loads during the windup and lets go at the moment its spell leaves
or lands, so the eye knows who cast before the motif arrives. A figure harmed from a distance reacts as a struck one
does, a little less, so the player sees who was hurt without reading.

### Today

Filmed at `7ddc6a9`, 390 by 844, 1×: Quill (`spell:throwing_star:v1`, a projectile, a1 on b1) and Overdrive
(`spell:adrenaline_tonic:v1`, a cast, a1 on a2), each a whole action and a contact, no health change given.

- Overdrive, 0 to 180 ms: a pale arc on a1, fading by 240 ms. From 0 to 2640 ms a1 does not move at all, nor a2.
  900 to 1380 ms: the spores rise on a2 and fade. Nothing on a1 says it cast, except its halo.
- Quill, 0 to 540 ms: the quill stands upright on a1's body, still, as if part of it. 600 ms: at a1's back. 660 to
  780 ms: across the field. 840 ms: gone, and no motif yet. 900 ms: the strokes on b1, in the biological green.
- Quill: a1 does not move. b1 does not move: only a melee target recoils today. a1's dorsal quills, the approved
  execution ("Detachable dorsal bone quills projected toward up to two foes"), are not seen to throw.

### Beats

The rows are a heavy hit from a distance; the reaction keeps the melee scale (light / medium / heavy) on a shorter
stop. "The caster (cast)" and "the caster (projectile)" are two forms of one beat: a spell plays one.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 0 | 600 | windup | the caster (cast) | The body loads: a squash of 4% (*house*) about the feet, the width widened to keep the volume, eased `Sine.InOut`. No move. | [Anticipation](../battle-craft.md#anticipation), [Squash and stretch](../battle-craft.md#squash-and-stretch) |
| 600 | 240 | windup | the caster (cast) | The rise: from the squash to a stretch of 4% upward (*house*), eased `Cubic.In`, at its peak on the contact frame. | [Squash and stretch](../battle-craft.md#squash-and-stretch), [Contact and follow-through](../battle-craft.md#contact-and-follow-through) |
| 840 | 360 | impact | the caster (cast) | The release: back to rest, eased `Back.Out` with an overshoot of 1.2 (*house*). | [Contact and follow-through](../battle-craft.md#contact-and-follow-through), [Easing families](../battle-craft.md#easing-families) |
| 0 | 240 | windup | the caster (projectile) | The load: 8 px away from the target and a squash of 4% (*house*), eased `Cubic.Out`. | [Anticipation](../battle-craft.md#anticipation) |
| 240 | 120 | windup | the caster (projectile) | The throw, as the projectile leaves: to 6 px past home toward the target and a stretch of 4% along the throw (*house*), eased `Quad.Out`. Never further than 6 px from home: no lunge. | [Contact and follow-through](../battle-craft.md#contact-and-follow-through), [Squash and stretch](../battle-craft.md#squash-and-stretch) |
| 360 | 480 | windup | the caster (projectile) | Back home and to rest, eased `Sine.InOut`, before the projectile lands. | [Easing families](../battle-craft.md#easing-families) |
| 840 | 80 | impact | the target | Hit flash in bone, 80 ms, on each figure that lost health. | [Hit flash](../battle-craft.md#hit-flash), [Flash limits](../battle-craft.md#flash-limits) |
| 840 | 60 | impact | the target | Hit stop on the target alone, half the melee's: 30 / 45 / 60 ms by its loss (*house*), a tremor of ±1 px. | [Hit stop](../battle-craft.md#hit-stop) |
| 840 | 264 | impact | the camera | The loss adds to the trauma as a melee loss does (0.25 / 0.40 / 0.55). | [Shake from trauma](../battle-craft.md#shake-from-trauma) |
| 900 | 640 | impact | the target | Recoil along the line from the caster's home to the target's (`Phaser.Math.Angle.Between`), on the melee scale: here 26 px and 8°, 280 ms out, held 80 ms, 280 ms back. | [Recoil](../battle-craft.md#recoil), [An impact that keeps the direction](../battle-craft.md#an-impact-that-keeps-the-direction) |
| 1540 | 1000 | impact | the field | Nothing new. Every figure home. The result is read here. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |

A figure that receives without losing health (Overdrive's ally, a heal, a ward) does not react: no flash, no
recoil, no stop. Several recipients react together, on the contact frame, each by its own loss: the host gives one
contact. A caster who pays in blood does not react to its own cost: its wound is the spell's (BC8).

### Reduced motion

Nothing. The frame after the action at once, for 650 ms: no load, no throw, no flash, no recoil.

### Cost

- Objects: none. Tweens of the caster's scale and position, the target's position and angle, and a tint.
- The cancel path: the same lines as the melee blow (scale back to the figure's own, tint cleared, position home,
  angle 0). A skip during the load leaves the caster at rest.
- Built by BC5: the load and release of a cast, the throw of a projectile caster, the hit reaction from a distance
  (today `spellImpact` recoils a target only when the delivery is melee). BC7 gave the quill its arc; its trail
  is Paralyzing Barb's.

### On the film strip

Filmed at 390 by 844, 1×, from the repository with the bundle built, the sheets written outside it:

```bash
node scripts/battle/filmstrip.mjs spell:adrenaline_tonic:v1 --actor a1 --targets a2 \
  --frames 24 --interval 60 --columns 6 --out <folder>/cast-contact.png
node scripts/battle/filmstrip.mjs spell:throwing_star:v1 --actor a1 --targets b1 --damage 3 \
  --frames 24 --interval 60 --columns 6 --out <folder>/projectile-contact.png
node scripts/battle/filmstrip.mjs spell:engulfing_flames:v1 --actor a1 --targets b1 --damage 8 \
  --out <folder>/cast-heavy.png
```

- Overdrive, 480 and 540 ms: a1 lower at its top than at 0 ms, its feet on the same line.
- Overdrive, 840 ms: a1 taller than at 0 ms, its feet on the same line, not moved sideways.
- Overdrive, 1200 to 1380 ms: a1 the same as at 0 ms. a2 does not move on any frame.
- Quill, 180 and 240 ms: a1 a few pixels below its home, away from b1. 360 and 420 ms: a few pixels above it,
  toward b1 (at 300 ms the throw has only brought it back to its ring). 840 ms: a1 at home. On no frame is a1 more
  than 8 px from home.
- Quill, 840 and 900 ms: b1 filled flat in bone (the flash is 80 ms), at home; 960 ms: not filled.
- Quill, 1080 to 1200 ms: b1 off its ring away from a1 (light: 12 px). 1500 ms: b1 home.
- Incinerate (`spell:engulfing_flames:v1`, the cast sheet with 8 lost), 1200 ms: b1 at the far end of a recoil as
  long as the heavy melee's, away from a1.

The 4% squash is about 5 px on a figure 130 px tall: the critique compares the top of a1's silhouette between
frames, and does not judge the feel.

### Left

- A cast loads in the body and gathers no particle by default: the windup's pale arc (the motif's charge in
  `spell-effects.ts`) stays until BC6 to BC8 decide each spell's windup. The two may read twice as "cast".
- The projectile caster releases at the throw (240 ms), not at contact: the body lets go when the quill leaves it.
  A cast releases at contact because nothing leaves it before.
- The distant recoil keeps the melee's distances: damage is damage. Only the stop is halved, as the book's source
  gives less hit stop to a projectile. The owner may want a smaller push from afar.
- Settled in BC7 (#909): the quill is not drawn while a1 loads, leaves just over a1's head with the toss at
  240 ms and flies at an even pace to the contact, on a low arc when thrown across the field (`FLIGHT` in
  `table/battle-motion.js`, [Quill](biological.md#quill-spellthrowing_starv1)). `THROW` did not move.

## A death

### Intent

The killing blow pays off and the body stays: the player sees which figure fell, at the moment it fell, and the field
keeps it, faded, where it stood. A death is rare and decisive, so it is the one hit that may take the camera.

### Today

Not filmed at `7ddc6a9`, before the bench had `--defeat`. From the code (`battle/src/scene.ts`, `present`): a creature
the frame gives as not alive is drawn at 20% alpha and its shadow at 20% the moment the impact frame arrives. So at
840 ms the defeated figure drops to 20% in one frame, and its recoil, if melee, plays on a figure already faded. Its
auras go at once. The settled frame, which this storyboard keeps: the figure at home, unscaled, untinted, at 20%,
its shadow at 20%.

### Beats

A defeat is a heavy blow for the stop and the camera, whatever the health lost. The rows are a melee death; from a
distance the recoil starts at 900 ms, after the target's 60 ms stop, and every later row is the same.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 840 | 80 | impact | the fallen | Hit flash in bone, 80 ms: its one flash. The figure is at full alpha: the scene holds the frame's 20% until the fall gives it. | [Hit flash](../battle-craft.md#hit-flash), [Flash limits](../battle-craft.md#flash-limits) |
| 840 | 120 | impact | the fallen and the caster | Hit stop, 120 ms, the heavy one, tremor ±2 px. | [Hit stop](../battle-craft.md#hit-stop) |
| 840 | 200 | impact | the camera | Punch zoom: 3% in at contact, back over 200 ms (*house*, the book's), eased `Quad.Out`. Only on a defeat, or a critical hit that took health. | [Punch zoom](../battle-craft.md#punch-zoom) |
| 960 | 320 | impact | the fallen | Recoil with no return: 26 px and 8° along the line of the blow, eased `Quad.Out`, and it stays there. | [Recoil](../battle-craft.md#recoil), [Death](../battle-craft.md#death) |
| 1280 | 160 | impact | the fallen | Held at the far end: the blow landed. | [Death](../battle-craft.md#death) |
| 1440 | 760 | impact | the fallen | The fall: it slumps about its feet (height to 90%, width to 105%, *house*), tips 6° further along the blow, and sinks back onto its own ground spot (`Sine.InOut`) while its alpha falls to 20% (`Sine.In`) and its shadow from 55% to 20%. | [Death](../battle-craft.md#death), [Easing families](../battle-craft.md#easing-families) |
| 1440 | 760 | impact | the fallen | The colour drained: a multiply tint from white to the palette's cold grey, `--brand-line` (`0x52636b`), through `Phaser.Display.Color.Interpolate.ColorWithColor` on a counter. No filter. | [Death](../battle-craft.md#death), [Colour matrix](../battle-craft.md#colour-matrix) |
| 2200 | 200 | impact | the fallen | At 20%, the slump and the tip ease out to scale 1 and 0°; the tint is cleared at 2400 ms. This is today's settled frame. | [Death](../battle-craft.md#death) |
| 2400 | 140 | impact | the field | Nothing new. The fallen does not breathe. The result is read here. | [The hold before the number](../battle-craft.md#the-hold-before-the-number), [Breath at rest](../battle-craft.md#breath-at-rest) |

The caster of a melee death plays the heavy blow's beats: draw back, hold, strike, stretch, return. A caster felled
by its own blood cost has no blow to follow: no recoil, the rest from 1440 ms.

### Reduced motion

The settled frame at once: the figure at home at 20%, its shadow at 20%, untinted, for 650 ms with the result text.
No flash, no stop, no zoom, no fall.

### Cost

- Objects: none. Tweens of the fallen's position, angle, scale and alpha, the shadow's alpha, and one counter for the
  tint. The camera's zoom is the camera's.
- Why a tint and not the colour matrix: the filter costs the fallen a framebuffer and a pass each frame for the
  760 ms of the fall, on a phone, where a tint is a vertex attribute and costs nothing. A multiply tint darkens toward
  grey rather than taking the colour out, but the figure is fading to 20% at the same time: by the time the
  difference could be seen, there is too little figure left to see it in. The book's own rule is "a tint comes first".
- `present` sets a defeated figure to 20% on every frame it receives: while the fall plays, it must leave that figure's
  alpha and its shadow's to the fall.
- The cancel path gains: the alpha and the shadow's alpha set to the frame's (20% for the fallen), the tint cleared,
  the scale back to the figure's own, the position home and the angle 0, the zoom put back as below. A skip mid-death
  leaves exactly the settled frame.
- Built by BC5: the death's beats and the punch zoom.

### On the film strip

Filmed at 390 by 844, 1×, a1 on b1, from the repository with the bundle built, the sheets written outside it:

```bash
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 8 --defeat \
  --frames 14 --interval 240 --out <folder>/death.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 8 --defeat \
  --frames 24 --interval 60 --columns 6 --out <folder>/death-contact.png
node scripts/battle/filmstrip.mjs spell:throwing_star:v1 --actor a1 --targets b1 --damage 8 --defeat \
  --frames 14 --interval 240 --out <folder>/death-ranged.png
```

- Contact, 840 and 900 ms: b1 filled flat in bone, at full alpha. 960 ms: not filled, at full alpha.
- Contact, 900 ms: every figure on the field drawn a little larger than at 780 ms (the zoom). 1080 ms: the same size
  as at 780 ms.
- Death, 1200 ms: b1 off its ring, away from a1, at full alpha and in its own colours.
- Death, 1440 ms: b1 at the same place as at 1200 ms.
- Death, 1680 and 1920 ms: b1 fainter at each frame, greyer, lower at its top, tipped away from a1, and closer to its
  ring than at 1440 ms.
- Death, 2640 ms onward (2640, 2880, 3120): b1 the same on every frame, on its ring, at 20%, upright, and its
  colour as on today's settled frame: no grey left. Its shadow faint. The tint is cleared at 2400 ms, so a frame
  there still shows the last of it, on a figure already at 20% and upright.
- Death-ranged, 1200 ms: b1 off its ring away from a1, with a1 at home; from 2400 ms, the same settled frame.

The sheets cannot show the stop's tremor or the feel of the zoom at full speed.

### Left

- The body does not stay where it fell: it sinks back onto its own spot while it fades, because the settled frame,
  which replays and reloads also show, has it at home. A body that stays where the blow sent it would need the
  settled frame to change, which reaches `arrange` and every replay. Settled by the owner, 2026-11-19: kept.
- No colour matrix: a tint, for the reason under Cost. The book's Death entry asks for the filter during the fall;
  it should say the tint comes first, and the filter only if a film shows the tint does not read.
- The punch zoom moves the labels and dice drawn in the scene for 200 ms, and the page's own labels over the canvas
  do not follow it: about 6 px at the edge of a phone. The film says whether that is seen.
- A critical hit that does not kill gets the punch zoom too, as the book allows; nothing else of it is staged here.

## The breath at rest

### Intent

A standing figure is alive between two actions: a slow rise and fall, too small to be read as movement, that keeps
the field from looking like a picture. It must never compete with an action, and it is gone when a figure falls.

### Today

Filmed at `7ddc6a9`: on every sheet, from 1680 ms to 2640 ms, the frames are the same but for the halos. Between
actions the creatures stand still (`battle/src/scene.ts`, `update`: "Creatures stand still between actions"), as
`docs/art/battle-polish.md` asked. The owner asked for the breath back (question 4 of the plan).

### Beats

The breath is not an action's: it plays in every window, on every figure no action moves.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 0 | 840 | windup | every standing figure | Each figure the action does not move breathes: its height rises and falls by 1.5% from top to bottom (±0.75% about its own scale, *house*), about the feet, once every 3600 ms (*house*), a sine of the scene's ambient clock. A figure a tween holds does not breathe. | [Breath at rest](../battle-craft.md#breath-at-rest) |
| 840 | 1700 | impact | every standing figure | The same. A figure starts again once the last tween that held it is done (`Phaser.Tweens.TweenManager#isTweening`), from where its sine stands: a jump under 1 px. A fallen figure never breathes. | [Breath at rest](../battle-craft.md#breath-at-rest) |
| 2540 | 500 | settle | every standing figure | Every standing figure breathes, the caster and the targets included. | [Breath at rest](../battle-craft.md#breath-at-rest) |

- Out of phase: each figure's breath starts at its own place in the cycle, the figure's place in the roster times
  0.37 of a cycle (*house*), so no two of six figures rise together. The same figures give the same breath on every
  film.
- Computed in `Phaser.Scene#update`, on the clock the halos, the motes and the auras already read (`ambient`), as the
  book asks: not a tween, so `killAll` does not end it and a skip does not stop it.
- It plays at the resting rate: since #842 a still field is drawn one frame in four, about 15 a second, and the
  breath is not counted as movement in `busy()`. On a phone it is ±1 px and moves at most 0.12 px a frame, which
  the eye cannot tell from 60 frames a second. Counting it as movement would keep every field at 60 frames a second
  and undo #842 for a pixel.

### Reduced motion

Off: every figure stands at its own scale, as today.

### Cost

- Objects: none. One sine per standing figure per drawn frame, applied to its scale. The mutation cues follow the
  image's scale, so they breathe with it.
- The resting loop: nothing added to `busy()`. A field at rest stays at 15 frames a second.
- The figure's own scale (from `figureGeometry`, set in `arrange`) is kept on the figure, and the breath multiplies
  it: a resize does not compound it.
- The cancel path: the scale back to the figure's own. The next drawn frame breathes again.
- Built by BC5, with the amendment of `docs/art/battle-polish.md`, which says creatures stand still.

### On the film strip

Filmed at 390 by 844, 1×, a1 casting on a2, so a3, b1, b2 and b3 stand apart from the action:

```bash
node scripts/battle/filmstrip.mjs spell:adrenaline_tonic:v1 --actor a1 --targets a2 \
  --frames 16 --interval 240 --columns 4 --scale 2 --out <folder>/breath.png
```

- At 0 and 3600 ms each standing figure's top is at one height (the period); between them it reaches a height
  about 1 px away (2 px on the sheet at `--scale 2`), and its feet do not move. Its height scale stays within
  0.9925 and 1.0075 of its own.
- b1 and b2 are not at the top of their breath at the same frame.
- From 2640 ms the sheet is not five identical frames.

A sheet cannot show ±1 px reliably. With `--motion` the bench writes, beside the sheet, each figure's height scale at each
frame (one line a frame, the figures by id): the critique then checks the period, the amplitude, the phases, that a1
and a2 do not breathe while their tweens play, and that a fallen figure (`--defeat`) holds still.

### Left

- The breath plays at the resting rate, for the reason above. If the owner sees it step on a phone, BC10 measures
  what counting it as movement costs.
- 1.5% of height and 3600 ms are the book's figures; on a phone that is a pixel, which may be too little to see. The
  film decides; doubling it would still be under 2 px.
- Only the height breathes, as the book says; the width does not narrow with it.
- The breath stops only while a tween holds a figure, not for the whole action: a figure the action never moves
  breathes through it.

## The camera

### Intent

The view trembles in proportion to the harm done: a jab is felt rather than seen, a killing blow is seen. One value,
trauma, replaces the two fixed shakes, so two hits in one action add up instead of fighting, and a blood cost, a heal
or a ward never moves the view.

### Today

Read in `battle/src/scene.ts` and `battle/src/fx/shake.ts`, at `7ddc6a9`, since a sheet cannot show a shake:

- A physical spell whose contact struck someone: `Phaser.Cameras.Scene2D.Camera#shake`, 240 ms at 0.0015 (about
  0.6 px across and 1.3 px up and down on a 390 by 844 view), at a fixed strength, whatever the damage.
- An action the host served no `visual` for: 320 ms at 0.003, with the hand-drawn sparks.
- The kit's `shake` beat: a camera shake of `lasts` (120 ms by default) at `strength` × 0.01 of the view, decaying
  squared. A staging that shakes replaces the physical tremor.
- Every one of them draws from `Math.random`, which the bench pins for a film.

### Beats

The rows are the heaviest case: a defeat, which reaches the ceiling.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 840 | 288 | impact | the camera | Trauma rises at contact by the sum of what the harmed figures add, to a ceiling of 0.6 (*house*), and falls by 0.25 every 120 ms (*house*): from 0.6, still by 1128 ms. The view's offset is 5% of its shorter side (*house*; 2.5% until the owner asked for more tremor, 2026-11-19) × trauma² × a smooth wander on two axes, two sines an axis of the action's clock (`wander`, `table/battle-motion.js`). No rotation. | [Shake from trauma](../battle-craft.md#shake-from-trauma) |
| 840 | 200 | impact | the camera | Punch zoom on a defeat or a critical hit only: 3% in, back over 200 ms. | [Punch zoom](../battle-craft.md#punch-zoom) |
| 1128 | 1412 | impact | the camera | Still. Nothing bright starts after 960 ms, and nothing bright remains after 1160 ms. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |

What each harmed figure adds, by the health it lost: light 0.25, medium 0.40, heavy 0.55; a defeat adds 0.10 more.
Squared, the shake is 6%, 16%, 30% and, at the ceiling, 36% of its full reach: on a phone 390 px wide, about 1.2 px,
3.1 px, 5.9 px and 7.0 px (`TRAUMA.reach` 0.05 in `table/battle-motion.js`). The light one is twice the old physical
tremor across. Still by 120 ms, 192 ms, 264 ms and 288 ms after
it rose.

- What adds: a recipient other than the caster that lost health, in any family and any delivery. A blood cost, a
  heal, a ward, a figure struck with no loss, and a fizzle add nothing.
- The kit's `shake` beat adds its `strength` to the same trauma at its `at`, under the same ceiling. It does not start
  a shake of its own: the decay is the trauma's, so its `lasts` no longer sets how long the view moves. A staging
  shakes more than its damage, never less: the damage's share is always there.
- The punch zoom plays once an action, however many fall.

The rule of the bright beats. [The craft book](../battle-craft.md) says the flash, the burst and the shake end within
120 ms of contact. The kit gave its burst 320 ms, because a 120 ms burst is two frames and reads as a flicker (BC4).
The kit's number stands. What the hold needs is that nothing bright starts after contact has passed, and that what is
bright fades from its first frame: the flash is 80 ms, the burst's particles fade as they fly, the trauma falls from
its peak. So every bright beat starts within 120 ms of contact and is gone within 320 ms of it, and the camera's
ceiling (288 ms) fits inside that.

### Reduced motion

Nothing. The camera does not move or zoom; trauma is never added.

### Cost

- Objects: none. One number, and an offset and a zoom on the camera.
- Computed in `Phaser.Scene#update` from the scene's time, not from `Math.random`: two films of one hit give the same
  frames without pinning anything, and the shake is no longer `Phaser.Cameras.Scene2D.Camera#shake`.
- `busy()` counts trauma above 0 and a punch of the zoom still easing back, so the camera plays
  at the full rate.
- The cancel path gains: trauma set to 0 and the camera centred again as `fitCamera` places it; the zoom set back to the
  fitted zoom, which is not 1: `fitCamera` zooms by the ratio of the canvas's pixels to its CSS size. The punch is
  laid over the fitted zoom from `update`, not a zoom effect, so there is no effect to reset.
- The offset is applied on top of the fitted scroll, never written into it: a resize during a shake does not keep it.
- Built by BC5: the trauma, its decay and noise, what each loss adds, the kit's `shake` beat changed to add to it,
  the punch zoom. The two fixed shakes in `scene.ts` go.

### On the film strip

A sheet cannot show a tremor of a few pixels, nor tell it from the figures' own motion. With `--motion` the bench writes
beside the sheet, at each frame, the trauma, the camera's offset in pixels and its zoom. Then, with the films of
"A melee blow" and "A death":

```bash
node scripts/battle/filmstrip.mjs spell:heavy_strike:v1 --actor a1 --targets b1 --damage 3 \
  --frames 24 --interval 60 --columns 6 --out <folder>/camera-light.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --actor a1 --targets b1 --damage 8 --defeat \
  --frames 24 --interval 60 --columns 6 --out <folder>/camera-defeat.png
node scripts/battle/filmstrip.mjs spell:bone_ward:v1 --actor a1 --targets a1 --wound \
  --frames 24 --interval 60 --columns 6 --out <folder>/camera-blood.png
```

- Light: trauma 0.25 at 840 ms, 0 at 960 ms; offset under 1.5 px at every frame; zoom unchanged.
- Defeat: trauma 0.6 at 840 ms, about 0.35 at 960 ms, 0 by 1140 ms; offset under 8 px (on a phone at most 7 px; on the bench, 2.6 px at 880 ms); zoom 3% above its fitted
  value at 840 ms, back by 1080 ms.
- Blood cost (Bonewall, the caster's own ward paid in blood): trauma 0 and offset 0 at every frame.
- Every sheet, from 1200 ms: the camera exactly where it was at 0 ms.

### Left

- No rotation. The book allows an angle; on a phone the page's own labels sit over the canvas and would not turn
  with it, and an angle is what the reduced-motion guidance names first. The offset alone, a few pixels, keeps them
  close enough.
- Every family shakes by damage, not only the physical one. Damage is the weight; a heavy fireball should be felt as
  a heavy paw. `docs/art/spell-vfx.md` now says that health lost by another creature, in any family, moves the
  view. Settled by the owner, 2026-11-19: kept.
- The kit's `shake` beat changes meaning: its `strength` is trauma added, its `lasts` is no longer used. ADR 0196
  names the `shake` beat and no more, so it stands; `battle/README.md` says what the beat does now.
- The scale of the offset is 5% of the shorter side (doubled from 2.5% on the owner's word, 2026-11-19, for more
  tremor; the breath is unchanged), so a desktop shakes more pixels than a phone, the same share.
- The book's rule changed: under "The hold before the number", **Here**, the bright beats now start within 120 ms
  of contact and are gone within 320 ms of it.

## A critical's word

### Intent

The player reads which caster's cast crit, on the caster, as the blow lands: one word, `Crit!`, standing over the
caster's place until the result leaves (ADR 0208). It is the caption the die used to carry, not an effect: it does
not move, glow or flash, and it takes less of the eye than the blow it labels. A critical comes a few times a game,
on any spell that can crit, so the word must read on every family without becoming one. It covers no figure: not its
caster's, not a neighbour's, and not the caster coming home through it ([A word over a figure](../battle-craft.md#a-word-over-a-figure)).

### Today

Two pictures, and the measures of this session (M2 of `docs/art/match-frame-follow-ups-plan.md`, on `main` at
`f183b92`).

The first picture, at `97aea83`, from `studio/browser/battle-playback.spec.js` ("a cast that crit says Crit! beside
the caster as it lands…"): creature 3, at the right edge of the ally row, strikes creature 4 for 7 with a critical;
the picture is taken about 300 ms after the word was first drawn, near 1160 ms.

- 320 by 740 and 390 by 844: `Crit!` on the labels' dark plate at the field's right edge, above and to the right of
  creature 3, clamped to the edge; its bottom edge just touches the top of the gold rim's spikes.
- From the code (`battle/src/crit-mark.ts`): it settles in over 200 ms, `Cubic.Out` (scale .8 to 1, alpha .4 to 1),
  ivory on the dark plate; it stands over the caster's home, not its image, so it does not follow a lunge; it is
  drawn at depth 2000, over every figure; it is gone when the frame's `crit` is.

Measured on the direct scene (`studio/browser/battle-spell-scene.js`, each of the six creatures the caster in turn,
the word at rest). The live page's short field is 336 px tall at 320 by 568 and at 390 by 568 (the canvas starts 88
px down). A plate covers a figure where a point of a 2 px grid inside it falls on that figure's outer rim at rest: the
figure's own image grown 1.13 about its feet, as `battle/src/acting-halo.ts` draws it, read in its texture's alpha.

- 390 by 336: the word covers the top-right opponent's own rim (creature 6: about 11 points, some 44 px²) and creature
  4's slightly (2 points). This is the short stage: the top limit brings the word down onto the rim.
- 320 by 336: clear for all six casters. 390 by 844 and 1440 by 700: clear for all six.
- The word is 42 by 22 px at 320, 44 by 23 at 390, 55 by 29 at 1440.
- The rims' boxes tile a row's width (at 390: 2 to 130, 131 to 259, 260 to 388), so a box test says every place is
  covered: only the silhouette can say a place is clear.
- The bench's own film of a melee caster in the middle of a row (`--actor a2 --targets b2`) showed the plate over the
  returning figure's head near 1160 ms, for part of the 720 ms return: the word is drawn above the figures.

Filmed again on `main` at `0ded69b` (2026-12-03, #1361 and #1362), with the bench's new `--field 336`, the live page's
short field:

- An opponent is drawn flipped and faces left, but `calloutSpot` put the word at `home.x + size × .42`, the figure's
  right, whatever way it faced. At 390 by 844 with b2 the caster (`--actor b2 --targets a2`), from 1160 to 3000 ms the
  plate stands over b2's hind end, the right of its back, its head bare on the left.
- At 320 and 390 by 568, field 336, b1 and b3 the casters: the word at the top limit, right of the figure each time. b3
  at 320: the plate at x about 272 to 316, at the field's right edge, over the rump; its head, at the figure's left,
  carries nothing.
- The old bench short stage (390 by 700) never put the word beside: its field is tall enough for the place above.

The draft of #1361 filmed by this storyboard's writer on the same commands (the bundle built from the session's tree,
2026-12-03), at 1800 ms:

- b1 at 320: the plate at the field's left edge, x about 4 to 46, at the top limit, on b1's head's side, clear of its
  rim.
- b1 at 390: the plate at x about 96 to 132, right of b1's centre, over its back: at the top limit b1's spiked head
  reaches the plate's height on the head's side, so the nearest clear x is on the other. It stood there before the
  change too.
- b3 at 320: the plate at x about 200 to 239, left of b3's centre, over its head's side.
- b3 at 390: the plate at x about 232 to 276, left of b3, a third of it over b3's column (260 to 388), the rest in the
  gap before b2; clear of both rims.

### Beats

The rows are a melee critical that took health (the spec's Strike, 7 lost, a heavy blow): the caster is at its target
at 840 ms and back home by 1740 ms ("A melee blow"). A cast or a projectile keeps the same rows; its caster is home
throughout.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 840 | 200 | impact | the word | `Crit!` enters on the contact frame, on the first frame the scene draws it, over the caster's home, in the place computed below: scale .8 to 1 and alpha .4 to 1 over 200 ms (*house*), eased `Cubic.Out`, so it arrives fast and lands softly. No travel: it grows where it stays. The caster is at its target, away from home, so the word is drawn just under it. | [Easing families](../battle-craft.md#easing-families), [A word over a figure](../battle-craft.md#a-word-over-a-figure) |
| 840 | 200 | impact | the camera | The punch zoom of "The camera" (3% in, back over 200 ms), not repeated here: the word is drawn in the world and rides it, and the shake with it (1 to 4 px on the film, gone by 1040 ms), and its entry ends with the punch, so the two land as one arrival. | [Punch zoom](../battle-craft.md#punch-zoom) |
| 1040 | 1500 | impact | the word | Still, at scale 1 and alpha 1. It does not breathe, pulse, glow or follow the caster's image. On a melee blow the caster returns home over it (1020 to 1740 ms): where the figure passes through the word's place, the figure is seen and the word under it, so the return leads the eye from the target's number to the word without hiding the figure. Once the caster is home the word is drawn over the field again (depth 2000). The result is read here. | [A word over a figure](../battle-craft.md#a-word-over-a-figure), [The hold before the number](../battle-craft.md#the-hold-before-the-number) |
| 2540 | 500 | settle | the word | Still. It leaves with the result in one frame, no fade, when the playback leaves the action: at 3040 ms when the next action starts, later when an opponent's action waits for its OK. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |

The numbers:

- Size: the type is `clamp(14, round(home.size × .13), 20)` px (*house*), bold, on the plate (padding 6 by 2). At
  320 px (`home.size` about 96) it is 14 px, one step above the creature's name (13 px); at 390 (about 117), 15 px;
  at 1440 by 1000 the figures are past 154 px, so 20 px, against a 16 px name. The text is drawn at twice its size
  and drawn again only when the size changes.
- Place, above: across, as `calloutSpot` places it (`home.x + facing × home.size × .42`, kept whole inside the
  field).
- `facing` is the way the figure looks: 1 for a figure drawn as its picture is, an ally, facing right; −1 for
  one drawn flipped (`image.flipX`), an opponent, facing left. The open side is the head's side, the one it faces
  (#1361): a word over the hind end reads as the creature's back, not its cry.
- Up: the plate's bottom edge stands 6 px (*house*) above the outer rim's top at rest, which is
  the figure's height above its feet at its own scale (`image.displayHeight × image.originY`, from `figureGeometry`'s
  scale, never the breathed or stretched one) × 1.13. This is the word's place whenever that place is under the
  field's top limit (`calloutSpot`: the plate's centre at least `size × .7` from the field's top).
- Place, beside (the owner, 2026-12-01, question 1): where the place above would cross that limit, the word stands at
  the limit's height and is tried first at the same x. If its plate covers no figure's outer rim it stays there.
  Otherwise it slides sideways at that height, in 4 px steps (*house*), outward from that x, and takes the nearest x
  that covers no rim; on a tie, the side the word stands on first: the head's side, unless the field's edge pushed the
  word past the head to the other (`Math.sign(x − home.x)`, then `facing` when the word stands on the centre). Only a
  tie: where the head's side is covered and the other side is nearer, the word takes the other side (b1 at 390 by 336). The plate stays whole inside the field, and at least a quarter of its width (*house*) stays over the caster's
  own column (the span across of the caster's outer rim box, which is its share of the row): a word slid over a
  neighbour reads as the neighbour's. If no x there is clear, the word takes the least covered one. The word
  never moves up or down while it slides, and never stands higher than the limit. On a short stage the head is near
  the field's top, so beside it is the only place left.
- Covered: a point of a 2 px grid (*house*) inside the plate lies on a live figure's outer rim at rest, where that
  figure's texture's alpha is over 40 of 255 (*house*). Every figure counts, the caster too. Only the figure's box is
  tested first; the box alone cannot say clear, since the boxes tile the row.
- Computed once per word and per layout (a resize, a rotation, a figure fallen), never per frame: the figures are
  measured at rest, so a lunge, a breath or a recoil does not move the word.
- Colour: ivory (`--ink`, `#ece9dc`) on the dark plate (`#0b1519d9`), not gold. Gold stays the acting and target
  marker's (`docs/art/creature-art-direction.md`, "Reserve bright warm gold"); the word on its plate carries the
  meaning by its shape.
- Depth (the owner, 2026-12-01, question 2): 2000, over the figures and the motif, while the caster is home. While
  the caster's image is away from its home (more than 0.5 px, *house*: the lunge and its return), the word is drawn
  just under the caster's image and its rims (the image's depth less a hair, under the outer rim's
  `image.depth − .0005` and over any figure behind it in the row), and back at 2000 on the first frame the caster
  stands home. Only the caster passes under: a struck figure's recoil does not reach the word's place.

Flashes and light: none. The entry's alpha rise is one change, not a pair, on an area far under the book's limit; the
word adds no light and no shake. The blow keeps its own one flash on the target.

### Reduced motion

The word is there, at scale 1 and alpha 1, on the frame the reduced playback shows after the action, in the
same place and size, above or beside as the field allows, and gone with the result: that frame's 650 ms
(`REDUCED_MS`) and the settle that holds the result after it (`SETTLE_MS`, 500 ms), 1150 ms in all, since the page
says the word while the action's cue is on the field (`live.ts`). No entry, no punch, no slide. No caster lunges, so
the word stays at depth 2000.

### Cost

- Objects: one `Phaser.GameObjects.Text`. Draw calls: one (its own texture; on a phone each texture is its own batch).
  Particles: none. Tweens: none; the entry is computed in `follow` from the scene's time, so `killAll` has nothing of
  it to end.
- The place: at most a few hundred x tried, each sampling the plate on a 2 px grid that reaches one step past its edges
  (about 26 by 14 points at 390, a figure each), once per word and layout. The figures' alpha is read from a mask
  (`battle/src/rim-cover.ts`): each picture drawn once to a canvas at an eighth of its size and read back, a few
  hundred kilobytes for the three creature pictures. The search itself was not measured with
  `node scripts/battle/frametime.mjs`: it runs once, when the word appears, not on the frames the record reads.
- The depth: one comparison of the caster's image with its home, and one `setDepth`, per drawn frame while the word
  is shown, as the acting rims set theirs.
- The resting loop: `settling` keeps the field at its full rate for the 200 ms of the entry only; a word at rest does
  not count in `busy()`.
- The cancel path: the word is the frame's, so a skip to a board with no `crit` removes it. A skip that lands on the
  same action's result while the word still enters leaves it settled (`clearMotion` sets it to its settled scale and
  alpha). `killAll` puts the caster home, so the next frame puts the word back at 2000.
- What changes: `calloutSpot` in `table/battle-layout.js` (the place beside; its `facing`, #1361), `battle/src/crit-mark.ts`
  (the coverage and the facing it hands `calloutSpot`, the depth). No primitive of `docs/art/battle-craft-plan.md` is needed: M2 of
  `docs/art/match-frame-follow-ups-plan.md` builds it (#1313).

### On the film strip

The bench plays a critical, and its sheet's twelve frames are the times below, with 0 and 600 ms (the windup, no
word), 840 (the contact) and 3040 (the result leaves):

```bash
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor a3 --targets b1 --motion
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor a3 --targets b1 --viewport 320x740
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor a3 --targets b1 --viewport 1440x1000 --columns 3
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor b2 --targets a2 --viewport 390x844
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor a2 --targets b2 --viewport 390x844
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor b1 --targets a3 --viewport 320x568 --field 336
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor b1 --targets a3 --viewport 390x568 --field 336
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor b3 --targets a1 --viewport 320x568 --field 336
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7 --actor b3 --targets a1 --viewport 390x568 --field 336
```

a3 stands at the right edge of your row on a phone, and b1 across the field; b1 and b3 are an opponent's casters at
the two ends of the top row, b2 one in its middle, a2 a caster in the middle of your row. Every opponent is drawn
flipped and faces left: its head is on its left. `--field 336` films the live page's short field (a 568 px phone at
320 and 390, the bench's controls pushed out of the picture), where the top limit sends the word beside (#1362);
it replaces the bench's old short stage at 390 by 700, whose field held the place above.

The times are in ms from the start of the action at 1×:

- 860 ms: the word is there over the caster's home, visibly smaller and fainter than at 1160 ms. On the bench a3 is
  at b1, not under the word.
- 900 ms: the word nearly opaque and still smaller than at 1160 ms. The punch is about 1% there (`view.zoom` 1.011 in
  the bench's `--motion` log, 1.024 at 840 ms): read it in the log, not on the picture.
- 1040 ms and 1160 ms: the word at its full size and alpha, the same place on both. At 320 px its type is 14 px, at
  390 px 15 px, at 1440 px 20 px. Ivory on the dark plate, never gold.
- 1160 ms, every sheet: the plate covers no part of any figure (its own caster's outline and its rim, a neighbour's,
  the row above's), is whole inside the field, and at least a quarter of it is over the caster's own column.
- 1160 ms, `--actor b2 --targets a2` at 390 by 844: the word above b2's head, the plate's centre left of b2's own
  centre (about `size × .42`, some 49 px, at 390), over the head; nothing over the right of its back.
- 1160 ms, `--actor a2 --targets b2` at 390 by 844: where a2's returning image meets the plate, a2 is whole and the
  plate is hidden under it; no frame shows the plate over a2's head.
- 1160 ms and 1800 ms, the four `--field 336` sheets: the plate at the field's top limit, its top at or under the
  field's top, the same y on all four at one width; it covers no rim (the caster's, its neighbour's), is whole inside
  the field, and at least a quarter of its width is over the caster's column.
  - b1 at 320: on the head's side, the plate's centre left of b1's centre, against the field's left edge (x 4 or more).
  - b1 at 390: beside. Its head's side is covered at the top limit, so the plate stands at the nearest clear x, which
    the film puts right of b1's centre, over its back (about x 96 to 132). Read it as a check of the rule, not
    of the place: a plate left of b1's centre and clear would be better, a plate on b1's rim is wrong.
  - b3 at 320 and 390: on the head's side, the plate's centre left of b3's centre; at 390 part of it may stand past
    b3's column's left edge, in the gap before b2, a quarter at least still over the column; never on b2's rim.
- 1800 ms: the caster home; the word whole, where it was at 1160 ms, over the field.
- 2600 ms and 3000 ms: the same word, the same place.
- 3100 ms, or the spec's last wait: no word on the field, and `#battle` has no `data-crit`.

`studio/browser/battle-playback.spec.js`:

- "Crit! stands clear of every figure's rim, above its caster's head or beside it, on a short field and a tall one",
  on the scene alone (`battle-spell-scene.js`) in the `desktop` project, at 320 and 390 by 336 (the live page's field
  on a 568 px screen), 320 by 740, 390 by 844 and 1440 by 1000: each of the six creatures as the caster; the plate
  covers no point of any rim, is whole inside the field, starts at or under its top, and has at least a quarter of
  its width over the column the scene searched within, which is its caster's.
- "Crit! is drawn under its caster while the caster is away from home, and over the field once it is back", on the
  scene alone: 320 ms after the contact (1160 ms) the caster is away and the word's depth is under the caster's and
  under both acting rims'; after the impact the caster is home and the word is at 2000.
- "Crit! is pictured beside an opponent's caster on a short screen" (the live page, 568 px tall, on `small-phone` and
  `phone`): a picture to read, not a measure; the plate should stand beside creature 6's head at the field's top
  limit, on its head's side (its left: an opponent faces left), clear of its rim and of creature 5's, whole inside
  the field.
- With reduced motion ("with less motion Crit! is there on the frame after the action…"): the word at full size and
  alpha on the first frame after the action, in the same place, and gone with that frame.

A picture cannot show the ease or the feel at full speed; the critique compares sizes between frames only.

### Left

- Settled by the owner on 2026-11-27, and built (#1309): the target's chip drops its `CRIT` while the action plays and
  says the number alone (`fieldChips`, `table/battle-playback.js`); the caster's word says the critical on the field
  (ADR 0208), and the dock's card keeps its `CRIT` beside the number. The chip keeps its mark where no word is drawn.
- Settled by the owner on 2026-11-27: ivory, not gold, for the word. The chip's and the card's gold badges are the
  pages' question.
- Settled by the owner on 2026-12-01, and staged above: beside the head when the word cannot stand above it
  (question 1), and drawn under its caster while the caster is away from home (question 2).
- Settled by #1361: the open side is the side the figure
  faces (`facing`, from `image.flipX`), so an opponent's word stands on its left, over its head, no longer over its
  hind end. On a short stage the tie in the sideways search goes to the side the word stands on, the head's.
- Where the head's side is covered at the top limit and the other side is nearer (b1 at 390 by 336), the word stands
  over the back. This storyboard keeps the nearest clear place, as for every other caster: the word is the caster's
  by its column and its lit rim, not by its side. A person could ask instead for a head's side preferred up to some
  distance (say a plate's width, *house*) before the other side is taken; the film of b1 at 390 decides.
- The slide stops where less than a quarter of the plate would stay over the caster's own column. That is this
  storyboard's choice, not the owner's answer: a word over a neighbour says something false. The first draft kept the
  plate's centre over the column; the build measured that at 390 by 336 the top-right opponent (a Warped, its spikes
  up to the field's top) has no clear place there, and that a clear place stands just past the column's left edge,
  about 40% of the plate still over the column, against the Warped's lit rim (the session, 2026-12-01). The gold rim says
  whose turn it is, so the plate beside it is read as its caster's. A person may weigh it the other way.
- When no place the plate may take is clear, the least covered place does not ask whose rim it covers: the caster's own
  shoulder and a neighbour's count alike. None of the measured layouts reaches it.
- The word leaves in one frame, no fade: the scene cannot know when a held action's OK comes, and at 3040 ms the
  next action moves the halo on the same frame. A fade over the settle is a choice the film could ask for later.
- The depth under a caster away from home is set by distance (0.5 px), not by the return's tween: the return's
  `Back.Out` overshoot crosses home once, and on that frame the word may go back to 2000 for one frame. The caster is
  then at home, clear of the word, so nothing is seen.
- At 1440 the 20 px ceiling gives a plate about a quarter of a figure wide; at 320 the 14 px floor about half. The
  size rule stands until a person finds the desktop word too slight.

## A turnover's plaques

### Intent

At a round's start or end the page reads what the turnover did to each creature on a plaque over it (`Def+ off`,
`+2 EN`). A plaque is what the player sees; on the page it is one row of chips (`.effect-chip`) in a holder
(`.creature-effect`) over the creature's hit area. The player must read every plaque whole and on its own creature,
and read every other creature's caption whole beside it: a plaque cut by the screen's edge says half a word, and a
plaque on the row above's health hides the number the turnover just changed. A turnover is read twice a round, so the
plaque takes no more of the eye than today: the fix is its place, not its look, and its place moves only where the
stage leaves no other.

### Today

Measured on the live page (`main` at `f183b92`), round 3's end as the match walk reads it. The plaques are HTML over
the canvas, not the scene's: a `.creature-effect` holder on each creature (`table/battle.css`, the holder and its
chips, and `#battle .creature > .creature-effect`), filled by `effectChips` in `battle/src/live.ts`. The holder is
centred over the creature's hit area and 24 px wider on each side; its chips are a centred row.

- 320 by 740: the `Defense Buff ends` chip over creature 1 and over creature 4, each the leftmost of its row, spanned x
  −12 to 121: its first 12 px off the screen's left edge, the first letter cut. Built since (M2, `insideShift`):
  shifted right to 4 px.
- Since M3 (#1323) the holder's bottom stands 2 to 12 px over its own creature's head as the scene draws it
  (`figureHead`), not over the slot.
- The chip enters with `chip-in` (320 ms: opacity 0 to 1, up 6 px, scale .8 to 1, an overshooting curve) and stays
  while the turnover is read: 3500 ms, or until Next in Step. Under less motion it is there.

Filmed on `main` at `0ded69b` (2026-12-03, #1366), round 2's end, six plaques, by the spec below:

- 390 by 520 and 320 by 480: the front row's plaques (creatures 1, 2, 3) lie on the row above's health bar and its
  `♥` and energy chips: over creature 4's, 5's and 6's numbers, the turnover's own result hidden.
- 844 by 390: no plaque touches what a caption draws. Creature 1's plaque ends at y 154, left of x 236; creature 3's
  name ends at x 219 and its chips start at y 162. Creature 4's plaque and creature 6's caption stand as far apart. Only
  the box that wraps all of a caption's parts reaches the plaque's corner, where nothing is drawn (corrected after the
  film: the first draft of this section said the plaque reached the health bar).
- 320 by 568: the front row's plaques clear the row above's chips by about 4 px; 390 by 844 by far more.
- 320 by 480 and 320 by 568: the three plaques of one row overlap each other, each chip cut by its right neighbour
  (`Defense Buf`): a chip wider than its column. Not this issue's; see **Left**.

Measured on `main` at `714a4fc` (2026-12-05, #1416), mock host, the chips' page boxes [left, top, right, bottom]:

- Round end, six `Regen off` plaques (the widest short word since #1396): no plaque on another at 568 by 320, 320 by
  568, 320 by 480, 390 by 520 and 844 by 390. `Defense Buff ends` no longer shows on a plaque (`Def+ off`).
- `order-of-play`, an order's place a creature (its number's disc and its tempo word, `5 Precision`, 86 to 96 px wide,
  30 tall): at 568 by 320, creature 3's [103,90,199,120] and creature 1's [187,102,273,132] lie on each other by 12 px
  across, and creature 4's [295,102,381,132] and creature 6's [369,90,465,120] by 12; creature 2's [8,90,94,120] and
  creature 5's [467,90,563,120] stand clear, 5's 2 px from 6's and already at the field's margin; the two front
  places 22 px apart at the centre. At 844 by 390, creature 6's [602,90,698,120] and creature 5's [695,117,791,147]
  by 3 px each way. At 320 by 568, 320 by 480 and 390 by 520, none.

### Beats

A turnover is not an action: it has no windup and no contact, and the page shows it as a result at once (`resolved`
in `table/battle-playback.js`). The rows put its own clock on the action's windows, 0 being the frame the plaques
appear; the windows' names say nothing here but the time. From 3040 ms the plaques hold on, unchanged, to 3500 ms or
until Next.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 0 | 320 | windup | the page | The plaques appear as today (`chip-in`, 320 ms). Each holder already stands at its place, set before its first paint: sideways inside the field, then, where it touches another creature's caption, the least move that clears it, then apart from the plaques beside it, sideways only; an order's row that still does not fit shows each place's disc alone (below). Never animated: the place is set, and the chip's own entry is the only motion. | [A word over a figure](../battle-craft.md#a-word-over-a-figure), [Easing families](../battle-craft.md#easing-families) |
| 320 | 520 | windup | the page | Still. The turnover is read here: each plaque whole, over its own creature, every caption beside it whole. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |
| 840 | 1700 | impact | the page | Still. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |
| 2540 | 500 | settle | the page | Still; it holds on past this row to 3500 ms or until Next, and leaves with the reading in one frame, as today. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |

The numbers:

- Inside the field (M2, built): the chips' extent (from the first chip's left edge to the last one's right edge, not
  the holder's box: a chip wider than its holder overflows it on both sides) is compared with the field's left and
  right edges. Past the left edge less 4 px (*house*), the holder moves right by the difference; past the right edge,
  left. A row wider than the field less its margins keeps its start readable: its left edge at 4 px.
- Clear of the other captions (#1366, `plaqueClearance` in `table/battle-layout.js`): what each other creature's
  caption draws is read, part by part (its name, its badges, its health bar, its health and stat chips; a part only a
  reader hears draws nothing), as the box its contents draw, never the part's block, which is as wide as the column.
  Each part is its own box: one box around a whole caption has empty corners (beside the name, over the chips), and a
  plaque that only reaches a corner does not move. A plaque whose chips come within 2 px (*house*) of any part moves, the least move that clears every one with 2 px:
  - down, onto its own creature's head, never nearer its own caption's top than 2 px;
  - or aside, by at most a quarter of the plaque's width (*house*: three quarters of its width stay over its own creature),
    its chips staying 4 px inside the field;
  - the smaller of the two; on a tie, down. With no clear place, down as far as it may (to its own name less 2 px),
    and aside as well if a slide at that depth clears.
- Apart from each other (#1416, `plaquesApart` in `table/battle-layout.js`, called by `keepPlaquesInside` after each
  plaque's own place above): the plaques of the whole field are laid out together, sideways only, never down. The
  front row's name stands under its plaque. Shorter words were already taken (#1396), and an order's place has none
  shorter to give.
  - Two plaques are near when their chips come within 2 px (*house*) of each other down. Two near plaques stand with
    their chips 2 px or more apart across.
  - A plaque may move only within its bounds: its centre within a quarter of its width of its own creature's x, and its
    chips 4 px inside the field. The quarter is the same as a slide off a caption's, counted from the creature, not from
    where the slide left it.
  - The method: one pair at a time, every near pair in turn. Two plaques too close move apart by what they lack, the
    left one left by half, or less where its bounds stop it, and the right one right by the rest, or less where its own
    bounds stop it. The pass is repeated until nothing moves by a hundredth of a pixel, at most 100 passes. At 568 by
    320 a place pushed into a neighbour already at its bound is given back a smaller step each pass, so the row needs
    tens of passes, not a few.
  - Where the plaques cannot stand apart inside their bounds (a row wider than the field less its margins, or plaques
    held by their quarters), they stand as close as the bounds allow, and some still lie on each other. `plaquesTouching`
    (`table/battle-layout.js`) lists those pairs.
  - The 2 px are between the chips themselves. The boxes `keepPlaquesInside` reads are already a pixel wider on each
    side, for the offsets' rounding, so the same gap reads as 0 px between boxes that do not touch: `plaquesApart` and
    `plaquesTouching` are called with a margin of 0.
  - Whole pixels: a plaque's move inside and off a caption is rounded to the nearest before the move apart, so the
    plaques part from the places they are drawn at; a plaque moved apart then rounds away from its neighbour (up when
    it moved right, down when it moved left). A plaque pushed by both neighbours may still lose under a pixel towards
    one of them.
  - The caption clearance above is not undone: a move apart is small (14 px at most on the cases measured). The order
    spec reads every place against every caption part after it.
- **The disc alone, only when needed** (the owner's choice, #1416): an order's place keeps its word (`5 Precision`)
  wherever the row fits. Where it does not, and only there, every order's place shows its numbered disc alone, coloured
  by its tempo (gold for Instinct, blue for Precision); the word stays in the card under the field and in the order
  strip. The plaques are hidden from a screen reader (`aria-hidden`), which reads the card and the strip.
  - `keepPlaquesInside` clears `data-places` on `#actor-layer` and lays the plaques out with their words. If two
    plaques, one of them an order's place, still lie on each other once moved apart, it sets
    `#actor-layer[data-places="disc"]` and lays them out again. Under that attribute an order chip's `.chip-label` is `display: none` and its padding 3 px on
    every side (`table/battle.css`): a disc of about 30 px.
  - The attribute is cleared on the next layout and once the order is read: a turnover's plaques never lose a word.
  - On a short field (568 by 320) the places are discs from the first, without the first layout, and the disc keeps
    1 px of padding (26 px): the back row's stands beside its head ([the formation on a short field](#the-formation-on-a-short-field), #1430).
  - Why the disc and not two heights or shorter words: the number is the order, the colour the tempo, and both are
    already the disc's. The tempo's word is read in the card.
- Expected, on the boxes measured at `714a4fc` (above):
  - In Inter at 568 by 320 on `order-of-play` the six places are near each other, words kept: 546 px of chips plus five
    gaps of 2 in the 558 px the margins leave. They stand at creature 2's 7 to 93 (1 px left), 3's 95 to 191 (8 left),
    1's 193 to 279 (6 right), 4's 281 to 367 (14 left), 6's 369 to 465 and 5's 467 to 563 (unmoved: 5 is at the field's
    margin and 6 is 2 px from it). Every gap is 2 px, and the two front places 2 px apart at the centre. Every centre is
    within its quarter: 4's, the farthest, 14 px from its creature's x where 21.5 are allowed.
  - In the runner's DejaVu Sans at 568 by 320 the six places are 92 to 102 px: the row does not fit, even moved apart,
    and three pairs stay on each other. Each place shows its disc alone, about 30 px, over its own creature, apart.
  - At 844 by 390, in either font, words kept: creature 6's place 2 or 3 px left and 5's 3 or 2 right, 2 px apart
    across; no other moves.
  - At a round's end, at every size measured, no plaque moves: they already stand 2 px or more apart.
- Filmed on the build (round 3 of the pass, 2026-12-03, a box a caption part): at 390 by 520 and 320 by 480 the front
  row's plaques come down onto their own heads, 5 px or more under the row above's chips. At 320 by 568 they come down
  about 5 px: they stood within the 2 px of the row above's chips, and now stand clear, still over their heads. At 844
  by 390 creature 1's and creature 4's do not move; creature 2's slides 3 to 4 px left, off creature 3's name, and
  creature 5's 2 to 3 px right, off creature 6's, each having stood within the 2 px of that name. At 390 by 844
  nothing moves.
- Measured on the layout boxes (`offsetLeft`, `offsetTop`, `offsetWidth`, `offsetHeight` of the chips), with this
  holder's own shift taken out, never while a chip's `chip-in` scales it: a chip at .8 measures smaller, and the move
  would come out short.
- Applied through the holder's `translate` only (`--inside` across, `--clear` down), never its `transform`, which
  carries the lift over the head (`translateY(-100%)`, `-35%` when docked). Rounded to whole pixels: across to the
  nearest, down up to the next.
- Computed after each layout (the creatures placed, a resize, a rotation, a sheet docked or undocked) and after the
  chips change, before the next paint, every box read before any is written, so a plaque is never seen in one place
  and then moved.
- A docked sheet never stands with the plaques: the mutation sheet docks once the round's end is read, and the
  plaques leave with that reading.
- The rule holds for every row the holder carries, a spell's outcome and the order's place as well as a turnover's
  plaques: it is one holder.

### Reduced motion

The plaques are there (`animation: none`, as today), already at their place. The place is not a motion, so less
motion keeps it.

### Cost

- Canvas: nothing. No object, no draw call, no particle.
- The page: one read of each holder's chips and of each creature's caption parts (six creatures at most, a `Range` a
  part), then one style write per holder that moves, after a layout or a change of chips. It is done before paint, so
  it adds no layout shift of its own to the screen's measure. Not measured on a frame: it runs on a change, not per
  frame.
- The cancel path: none of the scene's; the holder empties with the reading, as today, and a hidden holder is not
  measured.
- No primitive of `docs/art/battle-craft-plan.md` is needed: M2 of `docs/art/match-frame-follow-ups-plan.md` built the
  shift (`insideShift`), and #1366 adds `plaqueClearance` to the same call in `battle/src/live.ts`
  (`keepPlaquesInside`). #1416 adds `plaquesApart` after it: a pure function on the boxes already read (six plaques
  at most, a pair at a time, at most 100 passes), no extra read of the page, and the same one style write per holder
  that moves. Where an order's row does not fit, one attribute on `#actor-layer` and a second layout and read of the
  same boxes, on that change only.

### On the film strip

The live page, a round's end with a plaque over each of the six creatures:

- `studio/browser/battle-playback.spec.js`, "a round's end plaque covers no other creature's caption at W by H, and
  none stays over a docked sheet's field", in the `desktop` project at 390 by 520, 320 by 480, 844 by 390, 320 by 568
  and 390 by 844 (its picture `round-end-plaques-WxH.jpg`);
- the same spec's "a round's end plaques stand just over their own creature's head" and "a round's end plaque over a
  creature at the field's edge stands whole inside the field"; its "a round's end plaque covers no other creature's
  caption" also reads plaque against plaque (#1416), at the same five sizes;
- `studio/browser/battle-order.spec.js`, "an order's places stand apart from each other at W by H", at 568 by 320,
  844 by 390, 320 by 568 and 390 by 520, `order-of-play` with an order's place over each of the six creatures: apart,
  on no caption part, and the words kept at every size but 568 by 320;
- the same spec's "an order's places too wide for the row show their disc alone at 568 by 320": the places widened by
  a style, so the test does not hang on the font; the disc shown and the word hidden, the word still heard and in the
  card, the places apart, and `data-places` gone once the order is read;
- `studio/browser/battle-pacing.spec.js`, "Step reads the closing attack, aftermath and upkeep…", on `small-phone`
  (320 by 740), `phone` (390 by 844) and `desktop`; and the match walk, screen `round-end`:

```bash
node scripts/ux/journey.mjs match --width 320
node scripts/ux/journey.mjs match --width 390
```

What each picture shows, 400 ms after the plaques appear (the entry done):

- Every size: no chip on any part of another creature's caption (name, badges, health bar, health and stat chips),
  and none on its own; every chip whole inside the field with 4 px; each plaque's centre over its own creature's
  column. The spec reads an overlap; the 2 px the build keeps is read on the picture.
- 390 by 520 and 320 by 480: the front row's plaques (1, 2, 3) lower than the back row's are over theirs: on their
  own creature's head, the top of its picture under the chip, its name whole under it; creature 4's, 5's and 6's
  health and energy whole above.
- 844 by 390: creature 1's and creature 4's plaques where they stood; creature 2's 3 to 4 px left and creature 5's 2
  to 3 px right, clear of creature 3's and creature 6's names; nothing down; every caption whole.
- 320 by 568: the front row's plaques about 5 px lower than on `main`, clear of the row above's chips, still over their
  own creature's head.
- 390 by 844: no plaque moved; every plaque 2 to 12 px over its own creature's head.
- Plaque to plaque, every size, a round's end and `order-of-play`: no chip within 2 px of another plaque's chip where
  the two stand in one row (their chips within 2 px down); each plaque's centre within a quarter of its width of its own
  creature's x; none lower than its own place above (apart is sideways only).
- A round's end, the five sizes: every plaque where it stood before #1416 (none was too close); the playback spec
  holds it as a guard.
- `order-of-play` at 568 by 320 in Inter: the six places near each other, each 2 px or more from the next, creature
  2's starting at x 7 and creature 5's ending at 563; every tempo word whole and its disc's number whole; the two front
  places 2 px apart at the centre, each still over its own creature.
- `order-of-play` at 568 by 320 in DejaVu Sans: every place a disc alone, about 30 px, no word; each disc over its own
  creature, gold for Instinct and blue for Precision, its number whole; no disc within 2 px of another; the card under
  the field still says each tempo. Filmed (sheet `order-568x320-dejavu.jpg` of the pass): agrees.
- `order-of-play` at 844 by 390, in either font: every word kept; creature 6's and 5's places 2 px apart across, the
  others where they stood. Filmed in DejaVu Sans (`order-844x390-dejavu.jpg`): agrees. At 320 by 568 and 390 by 520: no
  place moved, words kept.
- A turnover's plaques never show a disc alone: the attribute reads an order's chip only.
- After Next, the sheet docked: no chip on the field.
- The match walk at 320: the leftmost chip over creature 1 starts at x 4 or more; at 390, at 4, not 0.
- No frame of the walk's `round-end` strip shows a plaque in one place and then moved.
- With less motion (`node scripts/ux/journey.mjs match --less-motion`): the same places.

A sheet cannot show when the place was set within a frame; the spec reads the chip's box, the sheet its place.

### Left

- A plaque that comes down onto its own creature's head covers the top of that creature's picture, which
  [A word over a figure](../battle-craft.md#a-word-over-a-figure) forbids for a label on the canvas. This storyboard
  chooses it on a short stage only: the row above's health is a number the turnover may just have changed, and a
  plaque over its own creature's head is still read as its own. A person may prefer the plaque narrowed, or on one
  line with the name, instead.
- On a tie the plaque goes down, not aside: down keeps it centred over its creature. *House*, as are the
  2 px margin off a caption and the quarter.
- The three plaques of one row overlapped each other at 320 (by 480, 568 and 740: `Defense Buff ends` was wider than
  a column): `plaqueClearance` reads the captions, not the other plaques. The owner chose shorter words over a
  staggered row (#1396): a plaque says the short word the host serves with the condition's cue and `off` (`Def+ off`), from
  the terminology's "Plaques" table. At 320 by 740 the widest, `Regen off`, repeated along a row stands
  about 13 px apart in the runner's DejaVu Sans; at 390 about 36 (`battle-playback.spec.js`, "stand apart", holds
  2 px at least). `Regen ends` stood 10 px apart in Inter and overlapped in DejaVu Sans. An order's places still lay
  on each other at 568 by 320 and 844 by 390; #1416 lays the plaques out together (**Numbers**, "Apart from each
  other"), built (#1416).
- An order's row at 568 by 320 had 2 px of slack in Inter (546 px of chips plus five gaps of 2, in 558) and none in
  the runner's DejaVu Sans. Settled by the owner's choice: where the row does not fit, each place shows its disc alone
  (**Numbers**, "The disc alone, only when needed"). A person may still prefer two heights on the short field; the
  disc keeps one height and every number over its creature.
- The disc alone drops the tempo's word from the field: its colour says it there, and the card under the field and a
  order strip say it in words. A player who does not yet know the two colours reads the card.
- A move apart may still bring a plaque within 2 px of a caption: the rule does not take the captions as bounds. The
  order spec now reads every place against every caption part after the move, at its four sizes, and none comes
  near; a turnover's plaques do not move apart on any size measured. If a film shows one, the rule takes the captions
  as bounds too.
- Laid out together, a plaque may stand off its own creature's centre: at 568 in Inter, creature 4's order place 14 px
  towards the centre. Three quarters of its width stay over its creature; a person may find the place reads as the next
  creature's. The film decides: the disc's number is the creature's order, not its name.
- Two plaques are paired when near, whatever stands between them; a plaque pushed by one neighbour into another is
  pushed back on the next pass. Not seen to fail on any size measured; the 100 passes bound it.
- The 4 px margin inside the field is *house*; the plaque could take the field's 8 px gutter instead.
- Where the plaques stand over their creature at 1280 px is built (M3, #1323): 2 to 12 px over the head.
- A shift that brings a plaque over the next creature's column is possible only for a plaque wider than its creature
  plus a gutter; at 320 `Defense Buff ends` was (above), and no short word is.

## The formation on a short field

### Intent

Held sideways on the smallest phone (568 by 320), the field is 568 by 144 on `order-of-play` and at a round's end.
At `upkeep` the dock leaves about 134 px (floor about 90, read on the build's sheet). There the player reads, for each of six creatures, a plaque over it (`+2`, `6 Precision`,
`Def+ off`) and its caption under it (name, badges, health, stats), and today the back row's plaque lies on
the back row's own name: what the turnover or the order says covers whose it is (#1410). The fix is where the figures
stand and how tall the back row's captions are. It changes no word and no shade. On a short field the
formation opens into three columns a side, the back row and the flank carry their badges on one row, and the top of
the field is left to the plaques. Nothing moves to get there: it is a place, set before the first paint.

On `order-of-play` the plaque is a place in the order, and on a short field six of them do not fit side by side
with their words: they lie on each other, and the back row's lies on its own figure. The owner's answer (#1430,
2026-12-05): keep the three columns, and keep the back figure readable. So on a short field an
order's place is its number's disc alone, and the back row's disc stands beside its figure's head, not over it. The
order strip at the top, the card at the foot and the disc's colour already say the tempo; the page's words do not
change, and a reader still hears them.

### Today

Measured on the live page (mock host, `studio/browser` fixtures) at 568 by 320, `main` at `e56eb85`;
the field's top is at page y 90, its left at x 0. `placements(568, 144)` (`table/battle-layout.js`): floor 100,
figure 58 (`floor × .58`); front row (creatures 1 and 4) x 204 and 364, y 76 (lifted from .90 of the floor), size 58;
flank (2 and 5) x 68 and 500, y 66 (from .78), size 49; back row (3 and 6) x 131 and 437, y 44 (from .47), size 44.
A creature's button is its figure and 42 px (`CAPTION`); its bottom stands at the unlifted y + 42.

- The caption hangs from the button's bottom and is far taller than the 42 px kept for it: about 96 px. The name is
  15 px; the badges (`.creature-badges`: initiative, a shield for defense, a condition) wrap onto two rows, 43 px,
  because the caption is only about 52 px wide; then the health track and the stats (23 px tall, 95 px wide, wider
  than the column). So the caption's top is the unlifted y − 51, and the back row's name stands at field y −4 to 11:
  partly above the field.
- The plaque (`.creature-effect`, 20 px for a turnover's chips, about 30 for an order's place with its number's disc,
  *measured on the sheet, to be read by the spec*) stands 4 px over its own creature's head, never above the field's
  top (`#battle .creature > .creature-effect`, `--head`, `--top`). The back row's head is near the top, so its plaque
  is clamped to y 0 to 20, on its own name: the `+2` at `upkeep`, `6 Precision` and `3 Precision` at
  `order-of-play` (the journey's screens 1 and 5).
- Round end, page px: creature 1's name 174,129 to 233,144, badges 187,147 to 221,189, track 184,194 to 224,198,
  stats 156,201 to 251,225; creature 2's name 38,117 to 97,132, badges 51,135 to 84,178, stats 20,190 to 115,213;
  creature 3's name 101,86 to 160,101, badges 114,104 to 147,147, track 111,152 to 150,156, stats 83,159 to 178,182.
  Plaques: 1 at 150,106 to 283,125; 2 at 4,99 to 137,118, on its own name by a pixel; 3 at 64,89 to 197,109, on its
  own name.
- The captions interleave at their limit: the back row's stats 1 px over the flank's track and 1 px beside the flank's
  badges.
- One-row badges alone do not fix it (tried in this change): the back name comes down to 109, still under its plaque's
  bottom, and the front row's name and badges then lie on the back row's stats.
- `upkeep` also shows a dark band of about 40 px under the scene's painting at 844 and 568: `battle/src/upkeep.ts`
  reserves `header.offsetHeight + tools.offsetHeight + 12`, but held sideways the card is one row (#1406), header and
  tools side by side, so the reserve counts the row twice. Fixed in the same change: the reserve is the
  row's own height, the union of the two boxes. This storyboard does not stage it. It is recorded so the film can check it.

Measured again with the columns built, `main` at `f6c841f` (mock host, Chromium, page px, field top at page y 90,
field 568 by 144; heads from the scene's `--head`: front 136, flank 117, back 106):

- `order-of-play`: an order's place (`.effect-chip[data-kind=order]`, a 22 px disc and the tempo's word, `Instinct`
  or `Precision`) is 30 px tall and 86 to 96 px wide. Creature 1 at 187..273 x 102..132, 2 at 8..94 x 90..120, 3 at
  103..199 x 90..120, 4 at 295..381 x 102..132, 5 at 467..563 x 90..120, 6 at 369..465 x 90..120. Creature 3's lies on
  1's by 12 px, 6's on 4's by 12 px, 6's on 5's by 2 px. The back row's figure shows 3 px between its plaque's foot
  (120) and its name's top (123): nothing of it can be read (the sheet's creatures 3 and 6). #1416 and #1430 name
  this.
- A round's end, with the short words of #1396 (`Regen off`, the widest, `Def+ off`), in DejaVu Sans: creature 3's
  chip at 105..197 x 90..109, 1's at 184..277 x 112..132: 13 px across in common, 3 px apart down, so no chip lies on
  another; at 320 by 740, 14 px apart. The round-end half of #1416 no longer holds: only the order's places do.
- The short field in field px: back figure x 151 (hit 129..173), head y 16, name 33..48; flank x 51 (hit 29..73),
  head 27; front x 230 (hit 207..253), head 46. The enemies mirror them (338, 517, 417). Between the back and the
  front, on the side the back figure faces, 34 px (173..207); on its outer side, 56 px (73..129).
- The tempo is said three times besides the plaque: the order strip at the top (`You · Instinct`), the card at the
  foot (`Your team: 2 Instinct · 1 Precision`), and the chip's colour (`data-tempo="Quick"` `#eac88e`, Standard
  `#8fc3ef`). The chip's `.unseen` words (`Turn 2 · Instinct · Tie settled at random`) are what a reader hears.
- #1435: the clearance reckoned a back row's name cut with an ellipsis (#1400) at the width of its whole text:
  `captionParts` (`battle/src/live.ts`) measures a part's words with `range.selectNodeContents`, which spans the
  hidden text too. A cut part's words box is now clamped to the part's own box (`drawnPart`, `table/battle-layout.js`);
  a part that is not cut keeps its words' box, as stats wider than their caption do. Measured on the page: at 568 by
  320 with two long back names, creature 1's disc came down 1 px off words that are not drawn.

### Beats

A formation is not an action: it has no windup and no contact. The rows put a turnover's clock on the windows, as
[a turnover's plaques](#a-turnovers-plaques) does, 0 being the frame the field is laid out at this size; the windows'
names say nothing here but the time.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 0 | 840 | windup | the field and the page | The six figures stand at the short field's places (below), the back row's and the flank's badges on one row, before the first paint. No figure walks or slides to its place: a resize or a rotation sets the new places in one frame, as today. | [A word over a figure](../battle-craft.md#a-word-over-a-figure) |
| 840 | 1700 | impact | the page | The plaques appear as today (`chip-in`), at the place the turnover's rules give (head, field's top, clearance), now with room: the top band of the field is theirs, every name under it. On `order-of-play` each place is its number's disc alone (26 by 26, *house*); the flank's and the front's stand over their heads, the back row's beside its head, in the band over its name, its figure seen from head to name. | [A word over a figure](../battle-craft.md#a-word-over-a-figure), [The hold before the number](../battle-craft.md#the-hold-before-the-number) |
| 2540 | 500 | settle | the page | Still; the places hold for as long as the field keeps this size. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |

The numbers (all *house*, found on a model of the measured boxes above and to be held by the film):

- **A short field**: a landscape stage (`isPortrait` false) whose floor (`max(60, height − 44)`) is 120 or less, that
  is a field 164 px tall or less. 568 by 320 (field 144, floor 100) is one; 844 by 390 is not. Every other stage keeps
  today's formation, figure for figure. Chosen at 120 because the places below were checked from floor 99 to 120 at
  widths 568 to 740; past it the figures grow (`floor × .58`) and the model no longer holds. The build's film adds
  `upkeep` at 568 by 320: once the dock reserves its one row, the field is about 134 (floor about 90), under the
  model's 99, and a turnover's 20 px plaques still stand 7 px over the back row's names (field y 27, figures 52).
- **The places**, x as parts of the width and y as parts of the floor, allies first (enemies mirrored, `1 − x`); the
  figures' scales unchanged (1, .84, .76):

  - front (creatures 1 and 4): x .405 and .595, y .96 (today .36 and .64, at .90);
  - flank (2 and 5): x .09 and .91, y .72 (today .12 and .88, at .78);
  - back (3 and 6): x .265 and .735, y .61 (today .23 and .77, at .47).

  At 568 by 144 this is x 230, 51, 151 (and 338, 517, 417), unlifted y 96, 72, 61, sizes 58, 48.7, 44.1, lifts 13.9,
  11.7, 10.6 (`lifted`, unchanged), buttons' bottoms at 138, 114 and 103. Why columns: on 284 px a side, three
  95 px captions cannot interleave in depth and still leave the top band to the plaques. Side by side they can. The
  flank stands at the field's edge, its stats 3.6 px inside it; the back row stands between it and the front, each
  column's stats 4 px clear of the next. The front row stands lowest and nearest the centre, the flank and the back
  higher, so the depth still reads front, flank, back. The old wedge cannot hold the plaques at this height.
- **One-row badges**: on a short field the back row's and the flank's `.creature-badges` keep one row (no wrap), centred
  on the column and allowed past the caption's sides, as the stats already are. Their caption is then about 73 px
  tall: name at the unlifted y − 28, badges − 10 to + 10, track + 15 to + 19, stats + 22 to + 45. The front row keeps
  today's badges, which wrap when they are wider than the caption: one row would bring them 2 px over the back row's
  stats. With two rows of badges (initiative, a shield, a condition) the front's caption is 22 px taller, so the front
  stands at .96 of the floor (its stats end at about 140 of 144) and its name at about 45. A plaque that lies on its
  own name rises 2 px over it, never above the field's top (`plaqueClearance`): two stacked chips at 0 to 41 stand
  about 4 px over the front's name.
- **`formationRoom`** reads the formation it places: on a short field its flank's and back's x and y (`aside` .175,
  `below` .11), not the tall formation's. At 568 by 144 across gives 192 and below nothing, so the figure stays at
  `floor × .58` = 58, as today; the rule of #1376 (a flank figure never grows over the back name) still holds, and
  trivially: the flank and the back no longer share a column.
- **The back row's name room** (`nameRoom`, #1400, built in the same change): a back row's name is cut at the room the
  figures either side leave it (`--name-room`, `table/battle.css`). The build takes the lesser of the flank's and the
  front's clearance, not the flank's alone as this storyboard first assumed: in columns the front figure is the nearer
  one. At 568 by 144 the room is 112 px (the front's: 2 × (568 × .14 − .8 × 58 / 2)); at `upkeep`'s field, about
  117. A name of the fixtures (about 67 px) is not cut at either. The layout's figure is a box `size` tall, higher
  than most art: the scene keeps the room only where a drawn head of the same side rises past the back row's name
  (`drawnNameRooms`). Without it a desktop with a sheet docked beside the field (768 by 670) cut `Gloom Stalker`.
- **The plaques** keep their rules ([a turnover's plaques](#a-turnovers-plaques)): 4 px over the head, never above the
  field's top, then the least move that clears every caption by 2 px, then apart from each other, sideways (#1416).
- Expected at 568 by 320 (field y; heads read from the art, so ± a few px): the back row's plaque at 0 to 20 (a
  turnover; an order's disc stands beside its head, below); the flank's 2 to 22; the front's about 17 to 37 (built at
  .96).
- A turnover's plaque wide enough to reach the back row's name slides towards the centre to clear it, within its
  quarter: `Defense Buff ends` (133 px, before #1396 made it `Def+ off`) slid about 19 px by the model, 24 (± 2) on the
  build's film (page x 188 to 320 over creature 1 at 230). No short word is that wide, and no turnover's plaque moves
  apart on any size measured.
- An order's place does not slide off a caption; it moves apart ([a turnover's plaques](#a-turnovers-plaques), "Apart
  from each other" and "The disc alone, only when needed"). On a short field it is a disc from the first (below).
- **The band**: the back row's name stands at y 33 to 48: 13 px under a turnover's 20 px plaque. An order's 30 px plaque
  stood 3 px over it, on the whole figure; its disc now stands beside the head (below).
- **An order's place on a short field** (#1430, the owner, 2026-12-05: keep the three columns, keep the back figure
  readable), on the same test as the formation (landscape, floor 120 or less; `placements` marks every place
  `shortField` and the back row `besideHead`, written as `data-field="short"` and `data-beside="head"`):
  - The places are discs from the first (`#actor-layer[data-places="disc"]`), not only when the row does not fit: in
    Inter the row fits once moved apart, and the back row's place, words and all, lay on its own figure. The chip is
    26 by 26 (*house*: the 22 px disc, 1 px of padding and 1 px of border each side; 28 at most on the film): a
    short field's disc keeps 1 px of padding where a wider stage's keeps 3, so the back row's fits beside its head.
  - The flank and the front keep the turnover's rule: 4 px over the head, never above the field's top. At 568 by
    144 the flank's disc stands at x 38..64, y 0..26 (head 27: clamped, 1 px clear of the head), the front's at
    217..243, 16..42 (3 px over its name at 45). The enemies mirror them: 504..530 and 325..351.
  - The back row's disc stands beside its head, not over it. Down: its top at the head's height less half the disc
    (y 16 − 13 = 3), never above the field's top, so 3..29, 4 px over its name (33).
  - Across: 2 px past its own figure's hit box on the side the figure faces (allies right, toward the centre;
    enemies left), 175..201 for creature 3, 367..393 for creature 6, if the disc and 2 px each side fit there, 4 px
    inside the field, clear of any other hit box and plaque at its height. Else the outer side, 2 px past the hit
    box (101..127 and 441..467). If neither fits, the side with more room, kept 4 px inside the field.
  - At 568 by 144 the facing side has 33.6 px for the 30 it needs: the disc stands 6 px from the front's hit box
    (207) and 16 from the front's disc. A 30 px disc (3 px of padding) would need 34 there and go outside. At a field
    164 px tall (floor 120, the short field's limit) the front grows to a 55.7 px hit box, the facing side has 29 px,
    and the disc stands on the outer side, which has 54.
    Why the facing side first: the disc then stands where the eye finds the figure's head; its centre is nearer its own
    creature (37 px) than the front (42).
  - The clearance of captions (`plaqueClearance`) still runs on the disc once it stands beside the head: a caption
    part that spills past its button (the stats) moves it, as it would any plaque, unless that move brings it onto a
    hit box or a plaque it stood clear of; then it keeps beside the head (`besideHead`, its unit tests). The room on
    a side ends at any box that reaches past the figure's edge, one astride it included. Then it is laid out with the
    other plaques (`plaquesApart`), its anchor where it stands, so the move apart keeps it beside the head.
  - No two order discs then lie within 2 px of each other: the nearest, the back's and the front's of a side, are
    16 px apart across.

### Reduced motion

The same places: they are not a motion. The plaques appear as their own section says (`animation: none`).

### Cost

- Canvas: nothing added. Six figures placed elsewhere, the same objects, draw calls and textures; no particle.
- The page: one attribute or class saying the field is short (or which row a creature stands in), read by one CSS
  rule for the badges; `keepPlaquesInside` already runs after each layout. No layout shift of its own: set before
  paint. An order's disc on a short field: one CSS rule (the word hidden, the padding), and the back row's side read
  from the boxes `keepPlaquesInside` already reads (the hit boxes, the plaques, `--head`), written as one offset.
- The cancel path: none; a resize out of the short field gives today's places in the same frame.
- No primitive of `docs/art/battle-craft-plan.md` is needed: `placements` and `formationRoom` in
  `table/battle-layout.js`, a rule in `table/battle.css`.

### On the film strip

The live page at 568 by 320 (mock host, `studio/browser` fixtures), at a round's start (`upkeep`), on
`order-of-play`, and at a round's end with a plaque over each of the six creatures; and the match walk:

```bash
node scripts/ux/journey.mjs match --width 568
```

What each picture shows, 400 ms after the plaques appear:

- `placements(568, 144)`: x 230.0, 51.1, 150.5, 338.0, 516.9, 417.5; unlifted y 96, 72, 61 (lifted 82.1, 60.3,
  50.4); sizes 58, 48.7, 44.1; hit widths 46.4, 44, 44. `placements` at any field over 164 px tall, and any portrait
  stage, equal today's.
- Every plaque chip at least 2 px from every caption part (name, badges, health track, stats) of every creature, its
  own included, on all three screens. The spec reads the chips' boxes and the parts' boxes as `keepPlaquesInside`
  does.
- No caption part within 2 px of another creature's caption part (the model gives 4 px at least: the flank's stats
  beside the back row's).
- Every caption part inside the field: left 0 or more, right 568 or less, bottom 142 or less (field y).
- The back row's and the flank's badges one row: their box 21 px tall or less. The front row's as today.
- The back row's name top at field y 32 or more (page 122). A turnover's plaque over it, centred on its column.
- The journey's round end (creature 1, a front figure, with two conditions ended and its badges on two rows): its
  chips (`Def+ off`, two of them; two stacked chips stood at field y 0 to 41 when they read `Defense Buff ends`) 2 px
  or more over its name's box.
- No plaque chip within 2 px of another plaque's chip in its row, on all three screens (#1416): at `order-of-play`
  the six places discs, apart (`battle-order.spec.js`, "an order's places stand apart from each other at 568 by 320"
  and "an order's places too wide for the row show their disc alone at 568 by 320"); at a round's end, six
  `Regen off`, none moved (`battle-playback.spec.js`, "a round's end plaque covers no other creature's caption at 568
  by 320").
- Each plaque's centre within a quarter of its width of its own creature's x, but the back row's order disc on a short
  field, which is nearer its own creature than any other.
- `order-of-play` at 568 by 320, read by `studio/browser/battle-order.spec.js`, "on a short field the order's places
  stand apart and leave the back row's figure seen":
  - each order chip 28 px wide and tall at most, its tempo's word not drawn;
  - no two order chips within 2 px of each other;
  - each back row's disc at least 2 px clear of its own figure's drawn box, from the head's top to the name's top,
    and of every caption part (#1435's clamped boxes); expected at field 175..201 x 3..29 (creature 3) and 367..393
    x 3..29 (creature 6), ± 2;
  - each disc's centre nearer its own creature's x than any other creature's (creature 3's: 37 px from its own,
    42 from creature 1);
  - on the sheet, the back row's figure seen from its head to its name, nothing on it, its disc beside its head.
- `studio/browser/battle-order.spec.js`, "on a short field a back row's cut name moves no place off the words it does
  not draw" (#1435): at 568 by 320 with two long back names, cut, the front's discs carry no `--inside` and no
  `--clear`. It reads what the page writes; it fails when the cut part is reckoned at its whole text: the name's
  whole text (about 350 px) then crosses the front's disc, which comes down as far as it may, 1 px to its own name.
- At `upkeep`, no dark band under the painting: the scene's painting reaches the field's foot (fixed in the same change).
- 844 by 390, 390 by 844, 320 by 568 and 390 by 520: the pictures of [a turnover's plaques](#a-turnovers-plaques)
  unchanged.
- With less motion (`node scripts/ux/journey.mjs match --width 568 --less-motion`): the same places.

A sheet cannot show the frame the places were set in; the spec reads the boxes, the sheet the reading.

### Left

- The plaques of one side lay on each other where a plaque was wider than a column (#1416): `Defense Buff ends`
  (133 px), settled by the short words (#1396; six `Regen off` stand clear at `714a4fc`), and an order's place (86 to
  96 px) over the back and the front by 12 px on each side. Built (#1416): the plaques laid out together, sideways,
  and where an order's row still does not fit (the runner's DejaVu Sans), each place a disc alone
  ([a turnover's plaques](#a-turnovers-plaques), "Apart from each other" and "The disc alone, only when needed"). On a
  short field the places are discs from the first (#1430).
- Settled here (#1430): the back row's order place no longer covers its figure: it is a disc beside its head.
- Choices the owner may refuse: on a short field the plaque says the tempo by its disc's colour alone, its word only
  in the strip and the card (the number, not the colour, carries the plaque's meaning; the strip carries the tempo).
  A player who cannot tell the two colours apart reads the tempo in the strip and the card. The back row's disc stands
  beside the head on the side the figure faces first, and only then outside; the outer side has more room and a wider
  margin of nearness (37 px from its own, 63 from the flank) but stands by the figure's back, away from its head. The
  build's film (568 by 320, `order-of-play`) read the facing side as the back's: its disc at the head's shoulder, 13 px
  higher than the front's, which stands squarely over its own figure. The facing side stays.
- Seen on the film, not this pass's: the front row's figure is almost hidden under its own caption (head at field y
  46, name at about 45), before the change and after; only its legs show between the name, the badges and the
  shield. No line here asks for the front figure to be seen. Asked next, with its own film.
- Still open: a turnover's plaque on a short field (20 px, at the field's top) still covers the top of the back row's
  head, about 4 px, and about 13 px of the figure is seen under it: the exception
  [A word over a figure](../battle-craft.md#a-word-over-a-figure) allows on a short stage, chosen over a plaque on a
  name. The owner's answer named the order's place; whether a turnover's chip stands beside the head too is asked
  next, with its film.
- Not measured: a back row with an order's place and another chip in one plaque. The rule above places the plaque
  beside the head only when it is the disc alone; otherwise it keeps the turnover's rule.
- The acting creature's tag (`.creature-tag`, `ACTING`) stands 6 px over its caption and is not a caption part: the
  clearance does not read it, and an order's plaque may lie on it. On the build's film (`order-of-play`, the flank's)
  it stood just under the 30 px plaque, touching it, and readable; the 26 px disc should leave it 4 px more. The
  film says.
- A back-row creature with more than one condition widens its one row of badges (about 19 px each): past two, its row
  reaches the front row's name. Measured only for one.
- A landscape field under 568 px wide, or with a floor under 99 (a field under 143 px), is not held: the columns touch,
  or the band is shorter than an order's plaque. None is known on a phone held sideways; a docked sheet never stands
  with the plaques.
- The outer side at a field 164 px tall (the short field's limit) is reckoned, not filmed: no spec runs that size, and
  `besideHead`'s unit tests hold the choice of side on boxes, not on the page.
- 640 by 360, 667 by 375 and 740 by 360 (floors about 130 to 155) keep today's formation; the model says the short
  formation would clear them too. Film them before raising the threshold.
- The craft book has no entry for where a formation stands or how tall a caption is: they are the page's layout, not a
  pattern of motion. If the next pass needs one, the book gains it first.

## A mutation's crest

### Intent

When the mutations of a round are revealed (`PurchasesRevealed`), the field writes over each creature that mutated a
crest: one line, its mutation's name and its Stage (`Brute I`), the name in its family's colour, a small pointer under
it towards the creature. The player reads which creature took which mutation at a glance, on that creature, every
letter at the pages' 11 px or more: the receipt over the field and See's sheet say what it bought. A reveal comes
every other round at most, and the crest stands while the receipt is read, so it may take the eye for that time, but it covers no other
creature's caption, never stands on the wrong creature, and stays readable at the smallest phone.

### Today

`battle/src/mutation-reveal.ts`: one Phaser container a crest (its plate and pointer drawn by one `Graphics`, three
`Text`s), at depth 2150, as wide as the creature's own target plus 12 px at most (*house*, changed below) and never taller than 30% of the field
(`scale`, here `most`). It stands centred at the slot's top (`home.y − size × .98`), clamped under the receipt
(`inset`, the receipt's settled bottom, `crestInset`) and inside the field. It enters over 260 ms (alpha 0 to 1,
scale .82 to 1, `Back.Out`) and is gone when the reveal is read (Continue, See then Close, or Team tempos).

Filmed on `main` at `0ded69b` (2026-12-03, #1375), the windows walk, screen 3, `mutation-followed`:

- 320 by 568: the receipt covers the field's top to about y 174. The opponent's crests (`Brute` over creature 4,
  `Warped` over creature 6), pushed down by it, lie on their own names. The team's (`Brute` over creatures 1 and 2)
  stand at their slots' top, on the opponent row's health and energy chips, 35 px and more over their own heads.
- 700 by 900: every crest stands 40 to 90 px over its creature's head, at the slot's top. Creature 2's lies under
  creature 3's health and energy.

The draft of #1375 (`crestSpot` in `table/battle-layout.js`), walked by this storyboard's writer at 320 on the
session's tree (2026-12-03):

- The team's crests come down onto their creatures' heads, under the opponent row's chips, at full size. Creature 1's
  and creature 2's touch, edge to edge.
- The opponent's crests shrink to half of their `scale` (about .4 of their drawn size: the name about 6 px, the gain
  about 5) to fit between the receipt and their own names: their words cannot be read. The rule below changes that.
- With the floor at three quarters (the build, 2026-12-03): the opponent's crests read in size but lie on their own
  names, and the page's name is drawn over them (`Creature 4` across `+ Pummel + Brace`). The team's crests overlap by
  2 or 3 px at 320 and touch at 390. At 700 by 900 every pointer stands just over its head and creature 2's crest clears
  creature 3's health.
- Round 3 (2026-12-03: the name hidden, the width cap, a box a caption part), at 320 by 568: the opponent's crests read
  whole, their own names not drawn, the pointer of creature 6's on its `↑ 7` badge's top edge; the team's crests on
  their heads, 6 px under the opponent row's chips, 10 px or more apart. At 390 by 844 and 700 by 900 every pointer just
  over its head, every crest clear of every caption, every name drawn.
- The crest's text as built: the name in Georgia 16 px, `STAGE n` in system-ui bold 10 px beside it, the gains in 12
  px under them; pad 10, bar 4, gap 6; the plate the two lines plus 10. At 320 by 568 the width cap (the target, 92.8
  px, less 4) scales it to well under 1: the `STAGE` line and the gains are drawn under the pages' 11 px floor. The
  owner settled it on 2026-12-04 (#1398): one line, the mutation and its Stage, no gains.

### Beats

A reveal is not an action. The rows put its own clock on the action's windows, 0 being the frame the crests are first
drawn; from 3040 ms they hold on, unchanged, until the reveal is read.

| At | Lasts | Window | Layer | Beat | Pattern |
| --- | --- | --- | --- | --- | --- |
| 0 | 260 | windup | the crest | Each crest enters at its place, as today: alpha 0 to 1 and scale .82 to 1 of its own size over 260 ms, `Back.Out`. No travel: it grows where it stays, its place set before it is drawn. | [Easing families](../battle-craft.md#easing-families), [A word over a figure](../battle-craft.md#a-word-over-a-figure) |
| 260 | 580 | windup | the crest | Still. Which creature took which mutation is read here, each crest over its own creature. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |
| 840 | 1700 | impact | the crest | Still. It does not breathe, pulse or glow. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |
| 2540 | 500 | settle | the crest | Still; it holds on past this row until the reveal is read, and leaves with it in one frame, as today. | [The hold before the number](../battle-craft.md#the-hold-before-the-number) |

The numbers (`crestSpot`, called by `battle/src/mutation-reveal.ts` for each crest on each layout):

- The line (#1398): the mutation's name in Georgia 13 px, in its family's colour; then, 4 px after it, its Stage as
  its numeral alone (`I`, `II`, `III`, `IV`: `stageNumeral` in `table/terms.js`, the numeral of the pages' `Stage II`),
  in the name's face (Georgia) at 12 px, `#aebbb4`, centred on the name's line. No gains, no fallback line: the crest has two
  `Text`s. A mutation with no Stage shows its name alone. The plate: the bar 3 px, 6 px each side of the text, 4 px
  over and under it (*house*), so the line's height plus 8: about 24 px, the pointer's 6 under it.
- The floor: the crest is never drawn under 11/12 of its size, where its smallest text, the numeral, is 11 px and the
  name 11.9 (`CREST_FLOOR` becomes this text floor, not .75). Every scale below (the width cap, 30% of the field's
  height, the receipt's push) stops at it.
- Its width at scale 1 (measured in the session's Chromium on `Georgia, serif` as it resolves there, which may be a
  fallback serif; the build reads its own): `Brute I` 51 px, `Warped I` 63, `Soulreaver III` 85, `Deathstalker III`
  95, `Deathmarked II` 96, `Transcendent III` 99, `Blightweaver III` 99, the longest.
- Across: centred on its creature (`home.x`), kept whole inside the field with 4 px (*house*).
- Wide: as wide as its creature's target less 4 px at most (`max(hitWidth, size) − 4`, *house*), no longer plus 12:
  the targets
  tile the row, and at plus 12 the film shows creature 1's and creature 2's crests overlapping by 2 or 3 px at 320 and
  touching at 390. At less 4, two neighbours keep 4 px between them. At 320 by 568 the cap is 88.8 px: `Brute`,
  `Warped` and `Soulreaver` stand at scale 1; `Deathstalker III` at .94 and `Deathmarked II` at .93, at the cap;
  `Transcendent III` and `Blightweaver III` reach the floor first, and stand about 2 px wider than the cap (1.7 and 2.1). At 390
  by 844 (cap 109) and wider, every crest stands at scale 1.
- A line too long at the floor: the crest stands wider than its cap by what it needs, centred on its creature, never
  cut and never smaller. A mutation's name cut short (`Blightwea…`) is misread for another, and smaller breaks the
  floor. By the cap's arithmetic two such neighbours keep 2 px between them. The film shows 10 px or more between
  crests at the cap, so about 8 px here.
- Down: the pointer's tip 4 px (*house*) over the creature's head as the scene reads it from the picture at rest
  (`figureHead`, the `head` of each place the scene lays out), not the slot's top.
- Under the receipt: the crest's top at least 2 px (*house*) under the receipt's settled bottom (`inset`).
- Pushed by the receipt: where the tip's place would put the crest's top above that line, the crest stands under the
  line, and, if it would then reach its own name (its own caption's top less 2 px), it shrinks to fit between the
  two. It never shrinks under the text floor (11/12), or under `scale` where the width already sets it smaller (as at
  320 for the longest names), nor grows past `scale` (`max(min(scale, floor), fits)`, capped at `scale`); where the
  floor does not fit, it stands at the floor under the receipt and lies on its own name. The push keeps a role, a
  small one: the line is about 30 px tall with its pointer, against about 50 for the two lines, and the floor lets it
  give back about 2.5 px of it. A floor at half of `scale` is refused: the words at 5 and 6 px say nothing.
- Its own name under it: the caption is the page's, drawn over the canvas, so a crest on its own name is struck through
  by the name's letters (the film at 320 by 568: `Creature 4` across `+ Pummel + Brace`), and neither reads. Where a
  crest covers its own name, the page draws that name transparent (`opacity: 0`, its words kept for a screen reader)
  for as long as the crest stands, and shows it again with the reveal's end (`data-under-crest` on the creature, set
  where the crest's box meets its own name's). Only the name: the badges and the health
  stay drawn, and the crest's bottom stays over them (its pointer may touch the first badge's top, 2 px at most).
- Off the other captions: then the crest moves as a plaque does (`plaqueClearance`, "A turnover's plaques"), against
  what each other creature's caption draws (the page hands their boxes in `reveal.captions`, the field's own pixels):
  down onto its own creature, no nearer its own name than 2 px, or aside by a quarter of its width at most, inside the
  field with 4 px.
- The container is placed by its plate's centre: the pointer's 6 px hang under the plate, so the place is the box's
  centre less 3 px times the scale.
- Computed on each layout (the creatures placed, a resize, the receipt settling, a caption changing); the inset and the
  captions move a crest, they never rebuild it, so the entry plays once.
- Colour: the family's colour on the bar and the name, the numeral in `#aebbb4` on the dark plate. The gains' gold
  leaves the crest with the gains: it stays the receipt's and the sheet's mark of a gain.

Flashes and light: none. The entry's rise is one change per crest, on a plate far under the book's limit.

### Reduced motion

The crests are there at their size and place on the first frame, no entry (as today: the tween is not added), and
leave with the reveal.

### Cost

- Objects: one container a crest, holding one `Graphics` and two `Text`s (one fewer since #1398); six crests at most
  (both teams' full picks), 24 objects. Draw calls: about three a crest (each text its own texture, the plate one), 18
  at most: not
  measured with `node scripts/battle/frametime.mjs`, and the reveal plays no action, so nothing else is drawn
  with it but the figures. Particles: none. Tweens: one a crest, 260 ms.
- The place: one `crestSpot` a crest a layout, a few comparisons and a slide of a quarter of its width at most; the
  page reads each caption's parts once a render while the reveal stands (`captionDrawn`, a `Range` a part).
- The cancel path: a new reveal or none kills each crest's tween (`killTweensOf`) and destroys the crests; a crest whose
  creature has no place is hidden. A skip leaves no crest past its reveal.
- No primitive of `docs/art/battle-craft-plan.md` is needed: `crestSpot` and the page's `reveal.captions` (#1375) are
  the whole change, with `figureHead` from M3.

### On the film strip

The windows walk, screen 3, `mutation-followed` (the team's last pick confirmed against the bot, both teams' picks
revealed at once):

```bash
node scripts/ux/journey.mjs windows
node scripts/ux/journey.mjs windows --width 700
```

The walk photographs the screen settled, after the crests' entry; a sheet cannot show the 260 ms.

- 320 by 568, the team's crests (`Brute` over creatures 1 and 2): each centred on its creature, its pointer on or
  over its own creature's head; its top 2 px or more under the opponent row's health and energy chips; its bottom 2 px
  or more over its own name. At full size (`scale`); creature 1's crest whole inside the field.
- 320 by 568, the opponent's crests (`Brute` over creature 4, `Warped` over creature 6): their top 2 px or more under
  the receipt; at 11/12 of their full size or more; on their own name at most, never on another creature's caption;
  the name they cover not drawn, so no letter crosses the crest's. The other creatures' names (`Creature 5`, the
  team's) drawn.
- Every crest, every size: one line, `Brute I` (the name, then its numeral), no gains and no gold on it; read on the
  picture as one plate about 24 px tall over its pointer. `studio/browser/battle-growth.spec.js`, "a crest is one line
  whose words stay at 11 px or more at 320 by 568", reads each crest's box (`data-crest`): about 30 px tall with its
  pointer at 390 by 844, and at 320 by 568 no less than 11/12 of that height, so its numeral is drawn at 11 px or more.
- A name too long for its target at 320 by 568: the same spec's "a crest whose name is too long for its target at 320
  stands at its words' floor, never under it" reveals a mutation named `Transcendent Blightweaver`, Stage III, over a
  creature of the team: its crest at 11/12 of its height at 390 or more, wider than its target less 4, the name whole,
  no `…`. A real name (`Blightweaver III`) overflows its cap by about 2 px; the spec's longer one shows the floor
  holds where the cap would draw it at a fraction of its size.
- 390 by 844: every crest's pointer 4 px over its creature's head (2 to 8 px read on the sheet), whole inside the
  field, under the receipt, at full size; no crest on any caption.
- 700 by 900: every crest's pointer 4 px over its creature's head, no longer 40 to 90 px over it; creature 2's crest
  clear of creature 3's health and energy by 2 px or more; creature 6's under the receipt.
- Every sheet: no two crests overlap or touch, 4 px at least between neighbours; each crest over its own creature's column; nothing of the crests on the screens
  after `mutation-followed`.
- The walk's measure `overlaps` on `mutation-followed`: no higher than on `main` (2 at 320, 1 at 390). It reads the
  page's boxes, not the canvas's crests: the picture is the check here.
- With less motion (`node scripts/ux/journey.mjs windows --less-motion`): the same places.

### Left

- Settled by the owner on 2026-12-03, and built: a crest that stands on its own creature's name hides that name
  until the reveal ends (`#battle .creature[data-under-crest] .creature-name { opacity: 0 }`, the words kept for a
  reader; `battle-growth.spec.js`, "a crest that stands on its own creature's name hides that name until the reveal
  ends"). The floor stayed at three quarters, not half (since 2026-12-04, the one-line crest's text floor, 11/12,
  below): a word read and a name hidden for the reveal's time, rather than a name read and a word not. Filmed at 320 by 568: `Brute` over creature 4 and
  `Warped` over creature 6 read whole, their names not drawn, creature 5's drawn.
- Settled by the owner on 2026-12-04 (#1398): the one-line crest, the mutation and its Stage, the gains left to the
  receipt and See's sheet. This storyboard's choices in it, for the owner to see on the film:
  - The Stage as its numeral alone (`Soulreaver III`), not `Stage III`: the word costs 40 px at 11 px, and at 320 the
    crest has 89, so with it only `Brute` and `Warped` would fit. The numeral is the pages' own (`stageNumeral`); the
    word stays on the receipt and the sheet. `Brute I` may read as a name and a number. A separator (`Brute · I`) costs
    about 7 px and puts two more names over the cap.
  - A name too long at the floor overflows its cap (about 2 px for the longest names) rather than being cut with `…` or the Stage put
    under it: a cut name is misread, and the Stage under it is the second line the owner removed.
  - The numeral in the name's face, not system-ui bold: the film of round 1 (2026-12-04) showed a sans-serif `I` as a
    bare grey bar, `Brute |`, read as a divider. Georgia's `I` keeps its serifs.
  - The name at 13 px, the numeral at 12: the smallest sizes that keep every letter at 11 px or more at the floor
    with the longest names inside 2 px of the cap. All *house*, as are the 6, 4 and 3 px of the plate.
- A crest down on its own creature's head covers the top of its picture, as a plaque does on a short stage: the same
  choice, the same exception to [A word over a figure](../battle-craft.md#a-word-over-a-figure).
- The width cap at the target less 4 px makes every crest some 10 to 15% narrower than at plus 12, at every width
  (filmed with the two lines: about 95 px wide at 320, 112 at 390, against 103 and 128). Neighbours kept 10 px or more
  at 320. The one line keeps the cap, and steps past it only at the floor (above).
- The widths above are measured on the session's Chromium, where `Georgia` may resolve to another serif. A wider
  Georgia on a player's phone puts more names at the floor and over the cap by a few pixels; the spec reads the drawn
  sizes, the sheet the overflow.
- `Back.Out` overshoots: for a few frames of the entry a crest is about 2% larger than its place, and may come within
  the 2 px of a caption it clears. The place is computed on the settled size.
