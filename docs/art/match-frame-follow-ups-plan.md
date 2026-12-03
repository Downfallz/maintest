# Plan: the match's frame after F6

Status: accepted, 2026-12-01 (the owner settled the questions at the end). M1 to M7 are built. M7's seven issues are settled; the sideways faults it found are tracked in #1389 to #1392.

## What the owner asked for

Translated from French: the match's frame after F6. The Crit! word and the round's end plaque (#1313), the order of
play with a mouse (#1319), the spell named twice in the dock (#1320), the result labels far from their creature
(#1323), the menu and the bell over Help and Settings at 1280 by 480 (#1324), what the second reading of F3 and F4
left (#1325, the owner's choices in its comment), and the walk without `aNetworkAway` (#1337, to take out).

Every item comes from `docs/tabletop/first-playtest-plan.md` (built) and its films. That plan is closed, and the
craft plans (`docs/art/ux-craft-plan.md`, `docs/art/battle-craft-plan.md`) are built, so this is a new plan. It
uses their tools: `/ux-pass`, `/battle-pass`, `scripts/ux/journey.mjs`, `scripts/battle/filmstrip.mjs`.

## What exists today

| Concern | What the code and the docs hold |
| --- | --- |
| The walk's network delay (#1337) | `aNetworkAway` (`scripts/ux/play.mjs`, `NETWORK_MS = 120`) holds the walk's requests; `roundEnd` in `scripts/ux/journeys.mjs` calls it. #1331 fixed the page it covered for (`dockMoved`, `battle/src/live.ts`). The owner chose on 2026-12-01: take it out. |
| The F6 bar words, never filmed (#1325, comment) | `START` and `END` (`ROUND START`, `ROUND END` from 760 px) are held by `battle-pacing`, `battle-density`, `battle-upkeep` and `battle-playback`. No film of `upkeep`, `round-end` or `second-round` at 320, 390 or 1280 px since. |
| The Crit! word (#1313) | `battle/src/crit-mark.ts` draws it at depth 2000, placed by `calloutSpot` (`table/battle-layout.js`). On a short stage it covers the top row's rim (about 12 px at 390 by 568). A melee caster in the middle of a row passes under it near 1160 ms. The craft book (`docs/art/battle-craft.md`) has no entry for a word on the field. |
| A round's end plaque (#1313) | At 320 px the plaque over a row's leftmost creature (`Defense Buff ends`) crosses the screen's left edge. |
| The result labels at 1280 px (#1323) | `.creature-effect` (`table/battle.css`, lines 144 and 1592) stands 100 to 160 px over its creature's head on the wide field, level with the back row; the tempo badges too. The round's end shifts the frame 0.26 at 1280 px, against the aim of 0.1 met on a phone (`docs/art/journeys/match.md`, "The match at 1280 px"). |
| The order of play (#1319) | `#timeline` scrolls sideways with its scrollbar hidden (`table/battle.css`, line 12). A mouse without a sideways wheel cannot reach a hidden card. At 1280 px the sixth card is cut; beside a docked sheet three of six are out of reach. The Order button opens the whole order. |
| The dock while targeting (#1320) | From 760 px the target estimate titled with the spell (`battle/src/target-preview.ts`) stands beside the heading `Creature 2 · Brace` over `0 selected · choose 1` (`battle/src/combat.ts`, line 98). |
| The short landscape header (#1324) | `@media (orientation: landscape) and (max-height: 500px) and (max-width: 1306px)` (`table/battle.css`, line 799) keeps `padding-right: 104px` for the menu and the account; with the bell the three take about 166 px. `battle-density.spec.js` reads 1280 by 480 docked only. |
| The spell detail's choices (#1325) | Settled by the owner on 2026-12-01: five kept, one change, drop the face's `title = spell.name` (`battle/src/spellbook.ts`, line 21). |
| The reviewers' leftovers (#1325) | `firstLine` (`table/battle-mutations.js`) does not read `followingEvolutionRound === null`. The (i) may lie over a compact card's second row. `.spell-availability:last-child` does not keep clear of it. "Learned from" is built twice (`learnedFrom` in `table/battle-spellbook.js`, `sources` in `table/battle-inspection.js`). The detail's close listener runs after the family's. `#aebbb4` is written 11 times in `table/battle.css` where `--muted` exists. |
| Zero picks (#1325) | `RuleSet.Create` accepted `evolutionPicksPerOpportunity = 0` (`src/DownfallArena.Domain/Matches/RuleSet.cs`, line 95); `PlayerBoardStateProjection.MutationRounds` names the rounds from the schedule alone. No shipped rule set has zero picks. Refused since M6. |
| The rulebook and the words (#1325) | `rules/fr/03-the-round.md`, line 110, says "un par créature"; the English says "each for a different creature". "round de mutation" is in a paragraph of `docs/domain/player-terminology.md`, not in its table. |
| The briefs' style (#1325) | First person in `docs/art/journeys/windows.md` and `match.md`, three sentences over forty words. |
| The reads not done (#1325) | The `ux-designer` has not read the phones' film of `mutation-pick`, `mutation-tree`, `mutation-followed`. The spell detail was not filmed again after the critique. 620 to 759 px is held by specs, filmed nowhere. |
| The walk's tools (#1325) | `scripts/ux/access.mjs` reads rectangles, not what covers what. The unsteady lines (`~ `) are not printed by the walk. The idle crit chip's hint fails AAA contrast (AA passes). Two Sonar findings (`javascript:S9382`) wait for the owner to accept them in Sonar. |

Measured for this plan: nothing new; the numbers above are the issues' and the films'. Not measured: the frame's
shift on the round's end at 1280 px since F6, because the walk will change in M1 and every later stage films it.

## The shape

Seven stages. The walk changes first, since every later stage films with it and reads against its baseline.

- **The walk.** `aNetworkAway` goes. The match is walked several times at 320 and 390 px (the access walk, the
  motion walk, the baseline's measures), and the lists and the baseline follow what the walk now films. The F6
  words are filmed in the same stage, at 320, 390 and 1280 px.
- **The words on the field.** One `/battle-pass`: a craft book entry for a word over a figure first, then the
  storyboard of the critical's word and the turnover's plaques (`docs/art/storyboards/movement.md`), then the build.
- **The labels at 1280 px.** Where a creature's head is belongs to the battle view: the field publishes its heads'
  positions and `.creature-effect` stands on them. Then a strip of the round's end at 1280 px says what shifts.
- **The bar and the dock at 1280 px.** The order of play gets a way to scroll with a mouse; the dock stops naming
  the spell twice. One `/ux-pass` on the match at 1280 px, `order-of-play`, `spell-choice` and `targets`.
- **The short landscape header.** The room the bar keeps at 1280 by 480, then `battle-density.spec.js` reads that
  window at rest, the site's buttons included.
- **The detail and the reviewers' leftovers.** The owner's change to the detail, the fixes that are code, the
  rule text and the words, the briefs' style.
- **The reads and the tools.** The phones' film read by the `ux-designer`, the detail filmed again, 620 to 759 px
  filmed once, `access.mjs` and the unsteady lines.

## Where the code goes

| Stage | Files |
| --- | --- |
| M1 | `scripts/ux/play.mjs`, `scripts/ux/journeys.mjs`, the walk's lists under `scripts/ux/`, `docs/art/journeys/baseline.md`, `docs/art/journeys/match.md`. |
| M2 | `docs/art/battle-craft.md`, `docs/art/storyboards/movement.md`, `battle/src/crit-mark.ts`, the plaque's source in `battle/src`, `table/battle-layout.js`, `studio/browser/battle-playback.spec.js`. |
| M3 | `battle/src/scene.ts` or `battle/src/live.ts` (the heads), `table/battle.css`, `docs/art/journeys/match.md`. |
| M4 | `table/battle.css`, `battle/src/order.ts`, `battle/src/combat.ts`, `battle/src/target-preview.ts`, `docs/art/journeys/match.md`, a browser spec. |
| M5 | `table/battle.css` (line 799), `studio/browser/battle-density.spec.js`. |
| M6 | `battle/src/spellbook.ts`, `table/battle-mutations.js`, `table/battle-spellbook.js`, `table/battle-inspection.js`, `battle/src/spell-detail.ts`, `table/battle.css`, `rules/fr/03-the-round.md`, `docs/domain/player-terminology.md`, the briefs; the domain for zero picks. |
| M7 | `scripts/ux/access.mjs`, `scripts/ux/journey.mjs`, `docs/art/journeys/windows.md`. |

## Stages

1. **M1, the walk without a network away.** Take `aNetworkAway` and its call in `roundEnd` out (#1337). Walk the match
   five times at 320 and 390 px; a line that differs between walks is marked unsteady, not cut. Bring the access list,
   the motion list and the baseline in line. Film `upkeep`, `round-end` and `second-round` at 320, 390 and 1280 px and
   read them against `match.md`, `second-round` (#1325, comment). Tests: `node --test` on `scripts/ux`, the walks' own
   checks, `battle-pacing.spec.js`.

   *Built (2026-12-01)*: `aNetworkAway` and its call in `roundEnd` are gone, and `ux-journey.test.js` refuses a network
   held in the walk's scripts. The match was walked five times at each of 320 and 390 px: the access walk, the walk
   under less motion and the measures. Every walk started from `main` at `87559ec`, reached all thirteen screens and
   pressed nothing by script, Settings at 320 included.

   The access walk found the same lines five times, exactly the list's: none was added, cut or marked unsteady. The
   unsteady lines stay as they were (some met in no walk, some in all five). Nothing travelled under less motion. The
   measures agree, but the shift differs by a hundredth. The baseline's match section is the second walk.

   `upkeep`, `round-end` and `second-round` were filmed at 320, 390 and 1280 px and read against `match.md` by the
   session, not the `ux-designer`. F6's words are as the table says; the countdown and the toast at 1280 are filmed
   for the first time. What the film left is under `round-end`'s **Left** in
   [`match.md`](journeys/match.md#a-rounds-end-read-round-end): a target under 44 px (#1352), and the plaques, which are M2's and M3's.
2. **M2, the words on the field.** `/battle-pass` on the critical's word and a turnover's plaques (#1313): the craft
   book entry, the storyboard (questions 1 and 2), the build, the film strip at 320 and 390 by 568, the bench's short
   field and the middle of a row. Tests: `battle-playback.spec.js` reads the word clear of every rim and the plaque
   inside the field at 320 px; `table/battle-layout.js` tests for the new spot.

   *Built (2026-12-01)*: one `/battle-pass`. The craft book has its entry, "A word over a figure". "A critical's word"
   is restaged by questions 1 and 2, and a new storyboard, "A turnover's plaques", stages the chips over a creature.
   On a short stage the `Crit!` word stays at the field's top limit and slides sideways, 4 px at a time, to the
   nearest place its plate covers no figure's rim. A quarter of the plate stays over its caster's column, so it is
   never read as a neighbour's. `src/rim-cover.ts` reads each picture's alpha once, at an eighth of its size. While
   its caster is away from home, the word is drawn under it. A round's end plaque over a creature at the field's edge
   is shifted inside the field, 4 px clear (`insideShift`).

   On a 568 px screen the live page's short field is 336 px tall. At 390 px the word stood on the top-right opponent's
   spikes; it now stands beside its head. At 320 px it was already clear. At 320 px the plaque started at −12 px, and
   at 390 px at 0. It now starts at 4 px at both. `battle-playback.spec.js` reads the word against every figure's rim, on the pictures' alpha,
   at 320 and 390 by 336, at the projects' sizes, and at 1440. It also reads the word's depth on a melee return, and
   the plaques at 320, 390 and 1440.

   Left open: the bench's film never reaches the "beside" place, since its field at 390 by 700 lays the figures out too
   small. The word's open side is the right of every figure, whichever way it faces: for an opponent it stands over
   the hind end. That rule is older than this stage. The plaques' height over the head is M3's. The `ux-designer`
   has not walked `round-end` again since the shift.
3. **M3, the labels on their creature.** The field gives each creature's head; `.creature-effect` and the tempo badges
   stand on it at every width (#1323, part 1). A strip of the round's end at 1280 px, and the shift brought to the aim
   or the reason it cannot be written in `match.md` (#1323, part 2). Tests: a browser spec that reads a label within a
   fixed distance of its creature's head at 390 and 1280 px.

   *Built (2026-12-01)*: the scene gives each creature's head with its place in `onLayout`: `figureHead`
   (`table/battle-art.js`) is the picture's opaque top at the scale it is drawn. `placeHitTargets` writes it on the button
   as `--head`, and writes the button's place in the field as `--top`. `.creature-effect` stands 4 px over the head, or
   at the field's top where the stage is too short. This limit to the field's top replaces the rules for a docked sheet
   and for widths under 360 px. The plaques, the results and the tempo badges stand on their own creature at every
   width; at 1280 px they no longer sit over the back row. Only a transform moves, so the labels add no layout shift.
   `battle-playback.spec.js` reads the plaques of a round's end 2 to 12 px over their creature's head at 320, 390 and
   1280 px, the head worked out in the runner from the layout and the pictures' bounds. Before, they stood 29 px off at
   390 px and 100 px off at 1280 px. `battle-art.test.js` holds `figureHead` to the pictures' bounds.

   No strip was filmed. The round's end at 1280 px was read from the walk's layout-shift entries and their sources,
   which are the same on `main` and on this branch. The shift comes from the side sheet docking and leaving without a
   click (the header and the captions' names move, about 0.05 a dock, #1363) and from the reading card's detail (0.03
   a result, #1364). It is not brought to 0.1: the reason is in [`match.md`](journeys/match.md), "The match at 1280
   px", "The round's end shifts the frame at 1280". The `battle-designer` did not stage the labels' height. It is a
   layout, and the session read it on the walk's film at 1280 px.
4. **M4, the bar and the dock at 1280 px.** The order of play scrolled with a mouse (#1319), and the dock's repeat
   removed (#1320), by the owner's answers (questions 3 and 4). `/ux-pass` on the three screens at 1280 px. Tests: a
   spec that reaches the sixth card with a mouse beside a docked sheet; a spec that finds the spell's name once on
   `targets` from 760 px, and the estimate still titled on a phone.

   *Built (2026-12-01)*: with a mouse (a fine pointer that hovers), from 620 px and while it overflows, the order row has an
   arrow at each end, 44 px, the one at an end muted and disabled (`#timeline-back`, `#timeline-forward`). A press
   moves the row by most of its width; an arrow spent under the keyboard hands its focus to the other. A vertical
   wheel over the row scrolls it sideways with `scrollBy`, since the row's snap points pull a direct `scrollLeft`
   change back, until its end, then scrolls the page again. A touch screen keeps its swipe and no arrows. The row
   centres the acting creature when its turn comes; where it has its arrows, it centres it again when its width
   changes and the creature no longer stands whole, as when a sheet docks. Under 620 px the arrows would leave one
   card, and the access walk reads a card scrolled out of a narrowed row as overlapping Order (M7): the wheel alone.
   While targets are chosen, the heading shows the caster alone from 620 px, not 760: the estimate already stands
   beside it from 620 px. The spell is clipped out of sight there, so a screen reader still hears it.

   `battle-order.spec.js` reaches the sixth card at 1280 px beside the docked spell choice, by the arrows and by
   wheel notches of 53 and 100 px, holds the keyboard's focus at the row's end, keeps a middle actor whole as the
   row narrows, and a phone shows no arrows. `battle-targets.spec.js` reads the spell drawn once at 620 to 1440 px and
   twice at 619, 390 and 320. One `/ux-pass` at 1280 px on `order-of-play`, `spell-choice` and `targets`: the
   `ux-designer` wrote the brief in [`match.md`](journeys/match.md) after the build, from the before and after films,
   and its one change (the actor's entry cut beside the docked sheet) is built. Left: the arrows' smooth step and
   the wheel were not seen on a real mouse or trackpad, only in specs.
5. **M5, the short landscape header.** The menu, the bell and the account fit at 1280 by 480 (#1324), by the owner's
   answer (question 5). Tests: `battle-density.spec.js` reads 1280 by 480 at rest, and the site's buttons at 44 px
   in a window at most 500 px tall.

   *Built (2026-12-01)*: in the short landscape header (a window 500 px tall at most, up to 1306 px wide) the bell
   joins the site menu as it does under 420 px: its count on the menu's button, its Notifications entry in the menu.
   The bar keeps its 104 px. The header's 12 px padding and 14 px gap made the menu and the account 128 px wide
   together, so the menu lay on Settings even without the bell. They are now 44 px each, 4 px apart and 4 px from
   each end: 100 px in all. A tutorial hides the bell's entry and count in the menu, as it hides the bell.
   `battle-density.spec.js` reads 1280 by 480 at rest and docked, holds the site's buttons to 44 px at every height,
   counts two buttons where the header is short, opens the bell from the menu there and reads the tutorial's menu.
   Left: no phone held sideways has been filmed. Its header follows the same rule, which the specs check.
6. **M6, the detail and the leftovers.** Drop `title = spell.name` (#1325, the owner's change). `firstLine` on the
   last mutation round. The (i) clear of a compact card's rows and of a last availability row, with a fixture with no
   effect lines. "Learned from" built once. The detail's close listener first. `#aebbb4` becomes `--muted`. The French
   Mutation card and the terminology table. Zero picks refused by `RuleSet.Create` (question 6), and
   `docs/domain/game-rules.md` says so. The briefs in the docs' voice. Tests: one per fix in
   `battle-spellbook.spec.js`, `battle-mutations` and the node tests; a Domain or Application test for zero picks; the
   `rules-keeper` and the `copy-editor` on the diff.

   *Built (2026-12-02)*: a face of the spell choice no longer carries the spell's name as its `title`, so a resting
   mouse gets the detail alone. On the last mutation round (the board's `followingEvolutionRound` is null) the pick's
   first line says `This is the last mutation round.`, and its label `Last mutation round`, instead of promising
   another in two rounds. A face without effect lines ends on its availability, which now keeps clear of the (i). On
   a compact card the row under the head keeps clear of it too: it ran 22 px under the drawing on a mutation's preview
   and on the Tempo sheet's reference, at every width, a short targeting line included. "Learned from" is built once,
   by `learnedFrom`, which the inspection now calls. The detail's close listener is caught on the way down, so it
   runs before the family's; no walk or spec found a focus a player sees move without it, so the spec holds the order
   alone. `#aebbb4` is `--muted` in `table/battle.css`, which lifts the idle crit chip's hint to AAA: its line is cut
   from the access list at 320 and 390 px (question 8 kept it at AA; the token settled it); the mutation reveal's canvas keeps it in
   `battle/src/mutation-reveal.ts`, since a canvas reads no CSS variable.

   `RuleSet.Create` refuses a rule set without a pick, and `docs/domain/game-rules.md` says so. The French Mutation
   card says the picks go to different creatures. `mutation round` and `round de mutation` are a row of the
   terminology's table, in lower case: `terminology.test.js` accepts a lower-case term at the start of a label (`Mutation
   round every 2 rounds`), but not a capital inside one. The briefs' first person is gone, and three long sentences are
   cut. A table recorded with zero picks, which no shipped rule set or scenario has, is now refused when it is read
   (`RecordedRules`, `ScenarioFile`), as any other invalid rule set. Tests: `RuleSetTests`, `battle-mutations.test.js`, `battle-inspection.test.js`, `terminology.test.js`;
   `battle-spellbook.spec.js` (no title, the close's order, the last row clear), `battle-tempo.spec.js` and
   `battle-mutations.spec.js` (the row under a compact head clear).
7. **M7, the reads and the tools.** The `ux-designer` reads the phones' film of the mutation windows against F3's
   briefs; the spell detail filmed again at 390 and 1280 px; one walk at 700 px. `access.mjs` learns what covers what
   (question 7); the walk prints the unsteady lines it met, so the nightly's log names them. Tests: `node --test` on
   `scripts/ux`.

   *Built (2026-12-02)*: `access.mjs` reads what covers what. Two controls overlap where both are drawn. A control is
   cut by each ancestor that clips what overflows it and does not contain the other control. So a card scrolled out
   of the order row no longer meets Order, while two controls of one list scrolled out of view still meet. A stuck
   sticky box can cover a control. Where the box contains the other control of the pair and covers this one at
   every point the two share, the covered control cannot be pressed there and is not counted: the Tempo sheet's
   (i) under its head (question 7). A sticky box at rest, or one that contains neither control, excuses nothing.
   A fixture in `table.access.js` holds the six cases. The access walk at 320 and 390 px found nothing new and 67
   lines gone, all overlaps of a clipped or covered control: they are cut from `access-known.json`. Each walk prints
   the unsteady lines it met (`unsteadyMet`); this walk met 6 of the 52 listed. `--width 700` walks the `match` and
   the `windows` journeys at 700 by 900, touched (`BETWEEN`).

   The `ux-designer` read three films taken on the branch: the phones' `windows`, the same at 1280 px, and `match` and
   `windows` at 700 px. Its readings are under each screen's **Left** in [`windows.md`](journeys/windows.md) and in
   [`match.md`](journeys/match.md) ("M7, the match at 700 by 900"). F3 is met on the phones, except the Mutation
   Tree's line, which wraps inside its count at 390 (#1374). The spell detail agrees at 320, 390 and 1280. The crests
   lie over the captions at 320 and 700 (#1375, the `battle-designer`'s). At 700 px the docked captions wrap and
   collide and the target estimate is cut (#1376), the inspection breaks two words (#1377), and the round's end
   shifts the frame past 0.1 (#1378). The contrast measure does not name what it counts (#1379). These are filed
   as issues and are not part of this stage. Left over: re-centring the actor at every width, now that the walk
   reads clipping (#1380).

   *After M7 (2026-12-03)*: one `/ux-pass` settled #1374, #1376, #1377, #1378, #1364, #1380 and #1371. The Mutation
   Tree's line wraps between its parts, each number held to its noun. A tablet held upright now uses a phone's compact
   captions, and a short, narrow field keeps its figures to the size that clears a back row's name
   (`formationRoom`, `table/battle-layout.js`). From 620 to 900 px the targets dock is 200 px tall. The inspection's
   tiles go two a row under 720 px of its body, and a spell's name is written whole. The order row starts at its
   left at every width and re-centres the actor at every width. `#reading-detail` keeps one display, its sentence
   clamped in a child: the browser counted the rebuilt box as moved from the page's corner. The round's end now
   shifts 0.05 at 700, 0.01 at 320, 0.00 at 390 and 0.22 at 1280; at 1280 what remains comes from the side sheet
   (#1363). The walk
   takes a phone held sideways (`--width 844`, `--width 568`, `--strip site-menu`). In the folded menu, Notifications
   is the first entry: at 568 by 320 it lay under the menu's fold.

The owner's hand, outside the stages: accept the two `javascript:S9382` findings in Sonar.

## Questions the owner settled (2026-12-01)

1. The Crit! word on a short stage: beside the head when it cannot stand above it, the `battle-designer`'s
   direction.
2. The Crit! word under a returning caster: drawn under a figure while it is away from home.
3. The order of play with a mouse: arrows at the row's ends, and a vertical wheel turned sideways.
4. The spell named twice in the dock: the heading drops the spell where the estimate stands beside it; a phone
   keeps both.
5. The short landscape header: the bell joins the menu, as under 420 px; the bar keeps its 104 px.
6. A rule set with zero picks: refused by `RuleSet.Create`.
7. An (i) scrolled under the Tempo sheet's pinned head: `access.mjs` learns what covers what; the page does not
   change.
8. The idle crit chip's hint: stays at AA, the pages' standard. The line stays listed, not fixed.
