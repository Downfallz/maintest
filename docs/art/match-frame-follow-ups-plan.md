# Plan: the match's frame after F6

Status: accepted, 2026-12-01 (the owner settled the questions at the end). M1 and M2 are built; M3 to M7 are not.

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
| Zero picks (#1325) | `RuleSet.Create` accepts `evolutionPicksPerOpportunity = 0` (`src/DownfallArena.Domain/Matches/RuleSet.cs`, line 95); `PlayerBoardStateProjection.MutationRounds` names the rounds from the schedule alone. No shipped rule set has zero picks. |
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

   *Built (2026-12-01)*: the craft book has "A word over a figure". `calloutSpot` puts the critical's word beside
   the head when there is no room above the rim inside the field. It stands on the rim's right, or on its left when the
   right would leave the field. Above the head, it no longer reaches past its own rim towards a neighbour's name. The
   field's width it reads is the camera's, in CSS pixels: the canvas's own is two or three times wider on a phone, which
   kept the word off the screen's right edge there (found in review). While the caster is away from home the word is
   drawn just under it, so a returning melee caster passes over it. The round-end plaque on the live page is the HTML
   chip row (`.creature-effect`), not the canvas's. The hit target publishes its room on each side (`--room-left`,
   `--room-right`), so the chips stay whole inside the screen. The canvas's own plaques already fit, so they are
   unchanged. Both storyboards are in `docs/art/storyboards/movement.md`. The `battle-designer` read one film round and
   asked for 2 changes: one is fixed, one is left to M3.

   Left: at 320 px the chips over Creature 1 now cover the heart of the row above's health. They hang from the hit
   target's top, not from the head, which is M3's work. The bench cannot film a 568 px tall phone: its field is a strip,
   so the short stage is pictured by the live spec and the scene tests.
3. **M3, the labels on their creature.** The field gives each creature's head; `.creature-effect` and the tempo badges
   stand on it at every width (#1323, part 1). A strip of the round's end at 1280 px, and the shift brought to the aim
   or the reason it cannot be written in `match.md` (#1323, part 2). Tests: a browser spec that reads a label within a
   fixed distance of its creature's head at 390 and 1280 px.
4. **M4, the bar and the dock at 1280 px.** The order of play scrolled with a mouse (#1319), and the dock's repeat
   removed (#1320), by the owner's answers (questions 3 and 4). `/ux-pass` on the three screens at 1280 px. Tests: a
   spec that reaches the sixth card with a mouse beside a docked sheet; a spec that finds the spell's name once on
   `targets` from 760 px, and the estimate still titled on a phone.
5. **M5, the short landscape header.** The menu, the bell and the account fit at 1280 by 480 (#1324), by the owner's
   answer (question 5). Tests: `battle-density.spec.js` reads 1280 by 480 at rest, and the site's buttons at 44 px
   under 501 px of height.
6. **M6, the detail and the leftovers.** Drop `title = spell.name` (#1325, the owner's change). `firstLine` on the
   last mutation round. The (i) clear of a compact card's rows and of a last availability row, with a fixture with no
   effect lines. "Learned from" built once. The detail's close listener first. `#aebbb4` becomes `--muted`. The French
   Mutation card and the terminology table. Zero picks refused by `RuleSet.Create` (question 6), and
   `docs/domain/game-rules.md` says so. The briefs in the docs' voice. Tests: one per fix in
   `battle-spellbook.spec.js`, `battle-mutations` and the node tests; a Domain or Application test for zero picks; the
   `rules-keeper` and the `copy-editor` on the diff.
7. **M7, the reads and the tools.** The `ux-designer` reads the phones' film of the mutation windows against F3's
   briefs; the spell detail filmed again at 390 and 1280 px; one walk at 700 px. `access.mjs` learns what covers what
   (question 7); the walk prints the unsteady lines it met, so the nightly's log names them. Tests: `node --test` on
   `scripts/ux`.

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
