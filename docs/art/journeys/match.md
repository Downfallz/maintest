# The match

The brief of the match's frame around the canvas: the round's bar (`.hud-top`), the order of play (`.timeline-wrap`,
`#timeline`, `#order-why`), the team labels and the creatures' captions (`#actor-layer`), and the dock
(`.command-dock`, `#playback-pacing`). UX11 of [the pages' craft plan](../ux-craft-plan.md) builds it, with its
paragraph "Make one exchange readable across field and frame". What a phase asks and in what order is
`docs/tabletop/battle-ux-parity-plan.md`'s; inside the canvas is the battle craft's (`docs/art/battle-craft-plan.md`),
and where the frame answers a blow it follows `table/battle-timing.js`. Still a proposal: the owner has not yet
seen the journey's sheets.

Written from the walk `node scripts/ux/journey.mjs match --out <folder>` on `main` at `ab08cbc`. Both contact sheets
were read screen by screen, at 320 by 568 and 390 by 844, with their measures. No strip and no `--paint` were run
for this brief. At 320 the walk could not press `#settings` after `second-round`: the notifications bell covers it.
At 390 the walk films `result-read` before `order-of-play`; at 320 after it.

F3's additions (the mutation round announced) were written from the same walk on `main` at `5608255`,
`node scripts/ux/journey.mjs match --out <folder>` and `node scripts/ux/journey.mjs windows --out <folder>`, both
sheets read at 320 by 568 and 390 by 844 with their measures. No strip, no `--paint`, and no wide film: the walk films
320 and 390 only, so every word this brief gives from 620 or 760 px is read in the code and reckoned from the
room, not seen (F5 walked it at 1280 px since: "The match at 1280 px", below). Round 1 is a mutation round and round 2 the round before
one, so `upkeep` films the mutation round's start receipt and `second-round` the round before.

Critiqued on the build of UX11 (`00e5951`): the same walk, both sheets, and the strip
`node scripts/ux/journey.mjs match --strip exchange` (24 frames, 120 ms apart, from Next on `result-read`). Both
widths were compared with the film before it, on the same machine. "Today" below means `main` before UX11, and
"built" means the build above.

F5 of `docs/tabletop/first-playtest-plan.md` walked the journey wide, `node scripts/ux/journey.mjs match windows
--width 1280 --out <folder>` on `main` at `df32bfb`: 1280 by 800, a mouse and no touch, each screen read with its
measures, before and after. What it found and what was changed is under "The match at 1280 px", before the first
screen below: the `ux-designer` wrote that brief and its critique after the build, from the same two films.

The windows are UX12's, and are named here only for what of the frame shows behind them: `upkeep` and
`phase-tip` (the bar and the order row above a window, the captions behind it), `mutation-tree` and `tempo-sheet`
(a docked sheet: the bar, and the field's compact captions above it, which the rule **Docked captions** below
holds), `settings`, `concede` and `match-result` (the frame dimmed under a backdrop). `spell-choice` and
`second-round` are briefed below for the frame around their docked sheet; the sheet itself is UX12's.

What holds for every screen of the journey:

- The identity is settled: slate, bone and soot, gold for the one filled action, the cut corner. No shade and no
  face is added. Every beat moves `transform` or `opacity`, from the tokens of `docs/art/branding.css`, its travel
  inside `prefers-reduced-motion: no-preference` (the kit of `table/identity.css`). `table/battle.css` takes the
  tokens in place of its numbers for every rule this brief names.
- The host decides; the page shows. Whose turn it is, the order, the outcome and every number are the host's, read
  when its stream says they changed (ADR 0164). The exchange's beats start on the playback queue's own emits
  (`table/battle-playback.js`: windup, impact, resolved), never on a clock of the frame's.
- **The floor of text is 11 px** for everything the frame writes, in `rem`. Today under it: the round's word and
  phase (8 px), the order row's names (9) and side line (7), `OPPONENT` and `YOUR TEAM` (7), every caption badge
  (8: initiative, defense, health, energy), the caption's tag (8, `ACTING`), the dock's eyebrow (9,
  `OPPONENT'S ACTION · 1 MORE`), the opponent's badge (8, `BOT`), the tie's mark (9, `d20` then; `tie` since ADR 0208), the instruction and the
  connection line (10). Names stay in the display face at 12 px at least. No floor below 11 is proposed.
- **The round's bar, under 360 px.** Signed in at 320 the bar held the round, the opponent, History, Help,
  Settings, then the site menu, the bell and the account that `table/navigation.js` folds into its right end:
  seven controls of 44 px and the round, more than 320; the menu covered Help and the bell Settings. The owner
  chose, on 2026-11-20, and it is built: **the bell joins the site menu** (under 360 px then, 420 since #1276), as its Notifications entry,
  its count drawn on the menu's button (`docs/tabletop/home-navigation.md`, "The bell"), and **History leaves the
  bar**: Help's window gained a History button, and the upkeep and the sheets still open it. Under
  420 px the word ROUND is hidden from sight and kept in the button's name (`01` over `COMBAT`). The bar at 320
  holds the round, the opponent, Help, Settings, the menu and the account, nothing covered (overlaps 0, and the
  walk now presses Settings). The menu and the account menu, open, stand above a docked sheet. Once the round's
  phase word reached 11 px, the bar with the bell needed about 410 px: from 360 to 409 the menu covered Settings (15 px
  at 390 while the round read COMMAND). So the bell joins the menu under 420 px; History leaves the bar under 360
  only (#1276). A window at most 500 px tall and up to 1306 px wide gets the short landscape header, where the
  bar leaves 104 px at its right end for the site. There the bell joins the menu too, and the menu and the account
  are 44 px each, 4 px apart (M5 of `docs/art/match-frame-follow-ups-plan.md`, #1324). Before, at 1280 by 480, the
  bell lay on Settings.
- **The round's start and end in the bar** (F2 of `docs/tabletop/first-playtest-plan.md`, "A round a player reads
  has two phases"). The small word under the round's number names a phase only while a player decides or watches a
  cast (`COMMAND`, `COMBAT`, and `WAITING` before both are seated). At a round's start it says what the start gave,
  at its end what ended, never `UPKEEP` or `AFTERMATH`: a short form under 760 px, the plan's words from 760. The
  words, the room and the name are under `second-round` below; the end is filmed on `round-end`.
- **The mutation round, announced** (F3 of `docs/tabletop/first-playtest-plan.md`, "A mutation round is announced").
  It answers the friend's "Did it happen by itself from a certain round?" where the round is read, at the moment it
  matters ([A hint at the moment of need](../ux-craft.md#a-hint-at-the-moment-of-need)), and teaches nothing before
  play. One name everywhere a player reads: **mutation round**, the rulebook's; "mutation opportunity" and "evolution"
  leave the pages. The page reads the board's `nextEvolutionRound` and `followingEvolutionRound` and the catalogue's
  `rules.evolutionInterval`; it compares a served round with the board's round (this round, the next) and adds the
  interval to nothing (`mutationSchedule` in `table/battle-growth.js`). Under 760 px the bar does not hold the
  countdown: a phone reads it in the round's start receipt and in Help, and hears it in the round button's name. The
  strings are under `second-round` below; the pick, the tree and the reveal's receipt are in
  [the windows' brief](windows.md).
- **Captions.** A creature's caption is its name, then its badges, each a drawing of `table/icons.js` and a number
  at 11 px: `initiative` in place of the word INIT (`⌃ 6`, today `6 INIT`), `health` (`30/30`), `energy` (`2`),
  `defense` with its number when above zero. Conditions keep the battle's own marks. Undocked at 320, each caption
  is two rows of badges: initiative and defense, then health and energy (built, the word gone). The tag
  (`ACTING`, `Select target`, `CHOOSING TEMPO`) is 11 px, above the name, on the creature it concerns; held sideways
  under 620 px, a target's name is its pill (#1418). A tempo the team drafted reads as its word (`INSTINCT`,
  `PRECISION`) without the ⚡ and ✦ glyphs: ⚡ is energy's.
  Health is the kit's `.motion-number`: it fades in when its value changes, and only then (today it also fades on
  the redraw after Next, unchanged: `27/30` of Creature 1 at 120 ms of the strip at 320, 0 ms at 390). Each
  creature's button is placed by a translation (`transform`), and what it carries moves with it: its caption and
  its outcome over the field (`.creature-effect`). That outcome stays inside its own creature's room and never
  covers another caption (today at 320, undocked, Creature 1's `−3` on `result-read` and `−8 CRIT` through the
  strip sit on Creature 4's health).
- **Docked captions.** When a sheet docks under the field (`#battle[data-docked="true"]`), at 568 tall the field
  is about 125 px and two rows of captions collide at 11 px. Docked, a caption keeps **its name and its health**,
  and its defense when above zero; initiative is in the order row above, and energy is the sheet's (the creature in
  hand's, in its head) and the inspection's. The tag shows on the creature in hand alone (`CHOOSING TEMPO`,
  `MUTATION TREE`, `ACTING`); the others' `TEMPO ?` and `◇ MUTATE` go, since the sheet's tabs say Not chosen (today
  they stay, at both widths). Built that way: docked, only the creature the sheet holds keeps its tag; since #1000
  this holds on the Mutation Tree too, where every creature offered kept `◇ MUTATE`. This also takes `ACTING` off
  Creature 5's `30/30` at 320 (`spell-choice`). `YOUR TEAM` is hidden docked;
  `OPPONENT · …` stays, since it names the opponent when the bar folds its chip to the medallion
  (`battle-live.spec.js`). Built: name, health and defense docked; no caption crosses the screen's edge at 320.
- **Team labels.** `OPPONENT · MEDIUM` and `YOUR TEAM` at 11 px whenever the field is not docked (built at 390 by
  844). At 568 tall `OPPONENT · …` shows too since #1000, and gives way while the upkeep's chips stand over the
  creatures' heads and while targets are chosen (#1409); `YOUR TEAM` stays hidden there: mid-field, it lay under the tempo badges and those chips. A team is never told by colour alone: the label, the row and
  the order row's words say it.
- **The order row.** Each entry: the place in its tempo's badge (`check` once played), the name at 12 px, and a
  side line at 11 px. At 390 the side line is `You · Precision · ⌃ 6` and `tie` when a tie settled at random placed it
  (ADR 0208; `d20` before it). Under 360 px it is the side alone (`You`, `Opponent`) and `tie`: the tempo and the initiative stay one tap away in
  `#order-why`. The entry of the actor is first in view: the row scrolls to it at once, without a smooth scroll.
  The strip's `⚡5` drew initiative with energy's glyph: it becomes `initiative`.
- **Icons in place of glyphs**, from `table/icons.js`, inside a control that keeps its name: ⚙ (`#settings`) is
  `settings`; ↗ (`Order ↗`, `Inspect ↗`, `Last result ↗`, `#playback-result`) is `open`; × (`#order-why-close`,
  `#combat-cancel`) is `close`; 💬 (`#reactions-open`) is `reaction`; History's clock is `history` and the order
  row's › is `next` (#1000, drawn as a mask of the set's path, `table/battle-frame.test.js`). The friend's ♥ is the
  word `Friend` in the opponent's badge: the set's heart is `health`. `?` stays a character: the set has no help
  drawing.
- **Names.** A control's accessible name is its content: no `aria-label` over visible words. axe's
  `label-content-name-mismatch` (8 to 12 a screen) comes from `#recap-open` ("Where you are" over `ROUND 01
  COMBAT`), `#history-open` ("Open match history" over `History`), `#order-open` ("Inspect turn order" over
  `Order`), the order row's entries ("Highlight Creature 5 · …") and the creatures ("Opponent: Creature 4, …"). Each
  speaks its visible words first, the rest in unseen text after them: "Creature 4, 6 initiative, 30 of 30 HP,
  2 energy, opponent. Inspect creature." Today one is left on `order-of-play` and `result-read` at both widths,
  three on `mutation-tree`: the build names the element and fixes it.
- **The exchange.** One creature followed through a resolved action. The order row marks the actor and its
  caption takes `ACTING` when the queue enters `windup`; the dock's card names who acts and the spell (`Creature 5
  · Strike`) and **holds its outcome chips** (`−3 Creature 1`) unseen in their room. On `impact` the blow lands in
  the canvas and, on the same emit, the chips show, the target's caption health changes (`30/30` to `27/30`) and
  `#playback-announcement` says the summary. On `resolved` the next actor takes the eye: an opponent's action
  waits for Next, filled from that moment; the player's own cast settles and the order row marks the next actor.
  At the end of the queue the dock offers the command or says what is waited for. At 1× the windup is 840 ms and
  the impact holds 1,700 ms, then 500 ms to settle (`table/battle-timing.js`); at 0.5× 1,680, 3,400 and 1,000 ms;
  under less motion the impact is shown at once and holds 650 ms at any speed. The frame's own fades are shorter
  than these, and start on the emits. Built: the card holds on `windup` with its chips' room kept (the card does
  not move between frames), the chips and the target's health show on the frame of the canvas's contact, and OK
  is quiet until it fills; the strip's clock is the capture's, so the 1,700 ms are not read on it.
- **The phase's end in view.** The control that ends the phase (Continue, Next, Confirm cast, and the sheets'
  Confirm tempos and Confirm choice at their foot) is inside the first screen at 320 by 568 and 390 by 844 on every
  screen of a round, never covered without a way back.
- **The evidence**, as the plan asks: with the sheets, a real-time clip at 390 by 844 of one exchange, sound off,
  paused at contact and at the next decision, at 1× and at 0.5×, then with less motion. The affected creature, the
  outcome and the next actor agree across the canvas and the frame.

**Left, for the owner**, across the journey (each screen's **Left** names its own):

- **Docked captions**: name and health (and defense); initiative and energy dropped.
- **The order row's side line under 360 px**: the side alone; tempo and initiative in `#order-why`.
- **History under 360 px**: off the bar, opened from Help's window, the upkeep and the sheets. Its unread mark is a
  dot on Help (#1000).
- **The round's end shifted the frame** by 0.23 at 320 and 0.30 at 390 after UX11; #999 brings it to 0.07 and 0.06
  summed over the walk, under the aim of 0.1. Four changes did it. The captions follow their buttons by a translation.
  On a phone the dock's card fills its row in one layout (buttons stacked at its side, words from its top, three
  lines on a tall phone). The round's number keeps room for two figures. The order row starts at its left. What is left is the
  health bars inside the captions as a sheet docks (0.03 at 320) and the bar's tools moving 3 px with the round's
  phase word.
- Built after UX11 (#1000): the word `Friend` in the opponent's badge in place of the ♥; the `NEW ROUND` toast not
  drawn under 620 px (its status saying "Round 2" unseen); the opponent's label at 568 tall; History's clock as the set's
  `history` and the order row's › as `next`; the docked tree's tag on the creature it holds alone; History's
  unread mark on Help under 360 px. Not filmed yet: the next walk reads them. The words inside the docked sheets
  and the targets' dock are UX12's and `targets` below. The sheets' text under 11 px (9.2 px, 26 elements on `tempo-sheet` and `second-round`; 10 px,
  3 on `spell-choice`) is theirs.
- No floor below 11 px is accepted; Xbox's guideline asks 18 for a phone (the craft book, "Readable text").
- The set lacks a help drawing and Instinct and Precision drawings: `?` stays a character, the tempos their words.
- `#order-why` and the order window explain the rules of the order in the page's own sentences; they belong in
  the rulebook and should link it (UX12, `rulebook-writer`).

**The match at 1280 px.** F5 of `docs/tabletop/first-playtest-plan.md` ("The match on a wide screen"): a pass, not
a layout. The match stays a phone's design; a wide screen gets the same frame with its wraps, its clipped labels and
its repeats fixed, and a finding that asks for a layout becomes an issue. **Written after the build**: the stage was
built and its film read by the session first; this brief and its critique are the `ux-designer`'s, written afterwards
from the two films, and hold the build to what a brief written first would have asked. Films:
`node scripts/ux/journey.mjs match windows --width 1280 --out <folder>`, 1280 by 800, a mouse and no touch, on `main`
at `df32bfb` (before) and on the stage's branch at `86277eb` (after), same machine; every frame screen of `match`
and `mutation-pick`, `tempo-reference`, `spell-choice`, `spell-detail` and `order-revealed` of `windows` read as a
still beside its measures, before against after. No strip and no `--paint`: nothing here moves. 1440 and wider are
held by the specs' desktop profile (`studio/browser/battle-density.spec.js`), not filmed.

What the frame holds to at 1280 px, as a brief would have said it first:

- **Nothing is added.** No shade, no face, no beat: every rule is a width or a place, and less motion changes
  nothing. One filled action a screen, as on a phone (Continue, Next, Confirm tempos, Confirm choice, Confirm cast);
  the stills agree, screen by screen. The measure's `filled` reads 0 on the frame's screens before as after, so
  this is read on the stills, not counted.
- **The bar is asked by its own room** (`@container hud`), never by the screen: a docked side sheet takes 330 to
  540 px of it. Where its room is short, what gives way is, in order: History's last line, then the opponent's card
  to its medallion, then the round's long form to its short one. The team label over the field names the opponent
  when the card is folded.
- **No label leaves its box, no control wraps its words, nothing is said twice on one row.**
- **Every control of the frame is 44 px to press** with a mouse too, the mark included.
- **A docked sheet's content takes the sheet's height**: nothing is cut over an empty half.
- **Words**: no word changes. The counts fall where History's line folds (`spell-choice` 130 to 121, `mutation-pick`
  98 to 95, `order-revealed` 122 to 113), and nowhere else.

What the stage changed, read on the film:

- **The round's bar beside a docked sheet.** Before, the opponent's card, held to 44 px, drew `VS`, the name and
  `BOT` out of its box, under History, on every docked screen (`mutation-tree`, `tempo-sheet`, `spell-choice`,
  `second-round`, `mutation-pick`, `spell-detail`, `order-revealed`). After, the card is its medallion wherever the
  bar has under 760 px between its paddings, and History drops its last line under 900 px of that room. Seen:
  medallion and History clear of each other on every docked screen; `OPPONENT · MEDIUM` over the field.
- **The round's long form is the bar's.** `COMMAND · MUTATION NEXT ROUND`, `ROUND START` and `ROUND END`
  from 560 px of the bar's room (a 760 px screen at rest). Seen at 1280: whole at rest (`upkeep`, `round-end`) and
  beside the Tempo sheet (`second-round`). A bar of 470 px (an 800 px screen, the spell choice docked) saying the
  short form is read in the code, not filmed.
- **The site's menu, the bell and the account.** Before, a docked side sheet lay over them and the bar kept their
  172 px empty. After, from 1200 px in a window over 500 px tall they stand at the sheet's edge, in the bar (seen on every docked screen); under
  1200 px they stay behind the sheet and the bar takes their room (read in the code, not filmed). Since #1363 (below), from 760 px they and the bar
  keep the whole width, and the sheet docks under the bar.
- **The mark**, in a member's header, holds 44 by 44 px from 620 px (22 by 34 before); its drawing does not move between the films.
- **The Tempo sheet's spell reference.** Before, cut through Pummel's `Damage 2` and Brace's second line at 48 % of
  the screen, over an empty half (`tempo-sheet`, `second-round`, `tempo-reference`). After, all four cards whole.
  Pummel's portrait stands beside its name, its crit chip under it.

Measures at 1280, before and after (corrected from the session's first count): targets under 44 px, 1 on every
screen of the frame (the mark), then 0; Help's window keeps its 1 and Settings its 3, theirs. Overlaps: `mutation-tree`
and `mutation-pick` 6 then 2; `spell-choice`, `spell-choice-foot` and `order-revealed` 7 then 6; the rest unchanged
(what is left is one creature's button over its neighbour's, the canvas's own). axe's
`label-content-name-mismatch` leaves every docked screen, where the card folds, and stays wherever it is in full
and not under a window (`result-read`, `order-of-play`, `targets`, `round-end`, `mutation-followed`).
The walk's summed shift rose from 0.33 to 0.36 by `round-end` (0.09 to 0.10 at `second-round`); `round-end` alone
shifts 0.24 before and 0.26 after, at 1280 as before the stage. The walk at 390 measures the same before and after.

The critique, the film against this brief, most serious first:

- **The actor out of view beside a docked sheet.** `order-revealed` (windows), Creature 2 choosing, fifth in the
  order: the row shows the three played and a fourth check cut at the sheet's edge; the actor's entry is under the
  sheet. The brief's "The order row" asks the actor's entry first in view. The row scrolls to centre it in its own
  width (`battle/src/order.ts`), and here does not bring it out from under the sheet. The same before the stage. The
  cause is not proven by a still: it joins #1319, which owns the row at wide, as its first case. M4 gives a mouse the
  row's arrows and its wheel (below, before `order-of-play`).
- **The Mutation Tree's head wraps.** `mutation-tree`, `mutation-pick`: `#planning-pass` reads `Pass` /
  `remaining` / `picks` on three lines, `#mutation-atlas-open` `Full Mutation` / `Tree` on two, and the line under the
  title leaves `creature.` alone. A wrap in a control, asked fixed from 760 px. Built from 1200 px, where the panel
  is 456 px at least: each says its words on one line beside the title (`Full Mutation Tree`, `Pass remaining
  picks`), read on a second film of `mutation-pick`. Under 1200 px the panel is a phone's width and keeps the
  phone's wrap. The sheet is UX12's; the wrap is F5's.
- **An outcome over the wrong creature.** `result-read` (`−3` of Creature 1), `round-end` (two `Defense Buff ends` of
  Creature 1), `upkeep` (the `+2` chips) and the tempo badges on `order-of-play`: on the wide field each stands 100 to
  160 px above its creature's head (`.creature-effect` sits above the button's box, not the drawing), level with the
  back row, so Creature 1's chips read as Creature 3's. The brief's "Captions" keeps an outcome in its own creature's
  room. Where a creature's head is is the canvas's: a layout, #1323, for the `battle-designer` and the frame.
  Built in M3 of [the match's frame after F6](../match-frame-follow-ups-plan.md): the scene gives each creature's
  head with its place (`figureHead`, the picture's opaque top at the scale it is drawn), and `.creature-effect` stands
  4 px over it, or at the field's top where the stage is too short. At 1280 the badges and plaques now sit on their own
  creature. `battle-playback.spec.js` reads the plaques of a round's end 2 to 12 px over their creature's head at 320, 390
  and 1280 px.
- **The round's end shifts the frame at 1280**: 0.24 before, 0.26 after, against the aim of 0.1 met on a phone. The
  stills agree frame for frame; the shift is between them. #1323, with a strip of the round's end at 1280.
  M3 read what moves, from the walk's layout-shift entries with their sources, on `main` and on its own branch (the
  same entries on both; the labels move nothing). Between `second-round` and `round-end` the walk measures 0.16 to
  0.21, depending on how many results it reads. Two causes, and neither is a label on the field:
  - The side sheet (#1363). Each time the Team tempos sheet docks or leaves without a click (none within 500 ms), the
    battle's column changes width by about 430 px. The header's tools, the site's menu and the opponent's label move
    with it (0.023). Each caption's name is set again in a narrower button (0.026). That is about 0.05 a dock, and the
    walk docks it three times. A phone docks its sheet below the field, so its header stays put.
  - The reading card (#1364). `#reading-detail` appeared in the dock's card with each result read (0.03 each time).
    Built in M7: it keeps one display for every form, a sentence clamped in a `.reading-line` inside it, and
    `[hidden]` hides it. The round's end at 1280 sums 0.22 (0.31 on the same machine before); the rest is the side
    sheet's.
  The shift is not brought to 0.1 here. The first cause is a layout decision for M4 and M5, the bar's and the header's
  stages: a header over the whole width, or captions that keep their width. The second is the dock's card. No strip
  was filmed: the stills agree, and the entries name what moves.
- **Said three times on one screen.** At 1280 the bar's long form repeated the receipt or the dock word for word:
  `+2 ENERGY EACH` over `+2 energy each` (`upkeep`), `2 CONDITIONS ENDED` over `2 conditions ended` (`round-end`), with
  the chips over the field. The owner settled it on 2026-11-30: the bar names the moment alone (`ROUND START`,
  `ROUND END`), and the count is the receipt's and the card's (`second-round` below).
- **The opponent unnamed on `spell-choice`.** With the card folded, the team label names the opponent; the walk's
  mouse rests on Strike, and its hover card (F4, `docs/art/journeys/windows.md`) lies over `OPPONENT · MEDIUM`. On a
  hover only, and the medallion opens the details: fine, named here.
- History's last line ends in `…` at rest (`Shock · Crit · 50% → Creature …`): a preview by design, fine.

Left at 1280 px:

- axe's `label-content-name-mismatch` wherever the opponent's card is in full: it shows `VS Medium BOT` and is named
  "Opponent: Medium, a bot. Open details." #1321.
- The round's end's shift at 1280: the side sheet (#1363), named above. The reading card's part is built (#1364, M7).
  The header's part is settled by the pass on #1363, #1408 and #1409 (below): the header over the whole width, by the
  owner on 2026-12-04, and built: 0.22 to 0.15 on the film after. The captions' part stays.
- `Defense Buff ends` (`round-end`) was not a word of `docs/domain/player-terminology.md`. Its "Plaques" table now
  gives each condition a short word: the plaque reads `Def+ off`, a screen reader the whole name (#1396).
- Under 1200 px the site's menu was behind a docked side sheet. Settled by the pass on #1363, #1408 and #1409 (below):
  from 760 px the header keeps the whole width over the sheet.
- Read by the session and then by the `ux-designer`, on stills; no person on a real desktop, no screen reader, no
  strip. The walk takes 1280 by 800 alone.

**M4, the order row and the dock at 1280 px** ([the match's frame after F6](../match-frame-follow-ups-plan.md),
questions 3 and 4). Settles #1319 and #1320.

With a mouse (a fine pointer that hovers), from 620 px and only while the row overflows, the order row has an arrow at
each end: `Earlier in the order` and `Later in the order`, 44 px. The arrow at an end is muted and disabled; one spent
under the keyboard hands its focus to the other. A press moves the row by most of its width. A vertical wheel over the
row scrolls it sideways until its end, then scrolls the page again. A touch screen keeps the swipe and has no arrows;
under 620 px two arrows would leave the row one card, so the wheel alone reaches the rest.
On `targets`, from 620 px, where the estimate, titled with the spell, stands beside the heading, the heading shows
the caster alone (`Creature 2`). A screen reader still hears `Creature 2 · Brace`. A phone stacks the two and shows
both.

Read on the walk at 1280 by 800, before (`origin/main` at `3a9e292`) and after, on the same machine. The arrows
show on `order-of-play`, `spell-choice` and `targets`, the back one muted at the row's start. `Creature 2` stands
alone over Confirm cast. Words: 120, 121 and 140 on the three screens (`targets` was 141). No target under 44 px.
One more control is counted where the forward arrow is enabled (25, 33, 23).

The critique found the actor's entry cut by the forward arrow beside the docked spell sheet. Where the row has its
arrows, it now centres the actor again when the row's width changes and the actor no longer stands whole in it. The
wheel and a press are read in the specs (`battle-order.spec.js`), not seen on a still.

**M7, the match at 700 by 900** ([the match's frame after F6](../match-frame-follow-ups-plan.md)). Read from
`node scripts/ux/journey.mjs match windows --width 700` (touch), run on M7's branch, cut from `main` at `430fb88`. Each
screen is read beside its measures; a `/` marks a line break. 620 to 759 px was held by specs and filmed nowhere.
What holds: the order row has no arrows, and the actor's entry is in view. On `targets` the heading shows `Creature 2` alone beside the estimate. Help still has
1 target under 44 px and Settings 3, both known before this pass. What breaks (#1376, #1378):

- **Docked captions wrap** (`mutation-tree`, the pick docked; field about 200 px tall). The back row's names read
  `Creature` / `3` and `Creature` / `6`, and the tag reads `MUTATION` / `TREE`. "No label leaves its box" is not met.
- **Back-row captions over front-row figures**, docked (`spell-choice`, `second-round`): `Creature 6` under Creature
  5's legs, `Creature 3` against Creature 2. `CHOOSING TEMPO` lies on `Creature 1`. The overlaps count 8 on
  `spell-choice` (4 at 390): four are the (i) buttons, one per face; four are on the field.
- **The estimate cut** (`targets`): its last line, `Select a legal target to preview its effects.`, is cut at the
  dock's foot. Creature 3's tag reads `+ Select tar…` while the others are whole.
- **The round's end shifts the frame**: the shift summed over the walk is 0.06 by `second-round` and 0.15 by
  `round-end`, against the aim of 0.1 that a phone meets. Its cause was not read (#1378).
- The docked pick leaves about 240 px empty under Inspect creature while the field above it is about 200 px. The
  sheet keeps a phone's height on a taller screen. This is a layout question, not this pass's: the field and the
  sheet share the height.

Built by M7's pass on the frame at 700 px (#1376, #1378, #1364, #1380), on a branch cut from `main` at `0ded69b`.
Filmed before (`main`) and after with `node scripts/ux/journey.mjs match windows --width 700 --out <folder>`, then
the same at 1280, then the walk at phone widths (`node scripts/ux/journey.mjs match windows --out <folder>`), all on
the same machine.

- **Docked captions at 700.** A tablet held upright now uses the phone's compact captions, which hold up to 759 px
  in portrait. A docked tag is one line, centred on its figure. On a short, narrow field the formation's figures keep
  to the size that clears a back row's name across: at 700 by 300 the front figures are drawn 125 px (were 143).
  The film: on `mutation-tree` the names read `Creature 3` and `Creature 6` on one line, the tag `MUTATION TREE`; on
  `second-round` `CHOOSING TEMPO` stands clear above `Creature 1`. Overlaps fall from 8 to 6 on `spell-choice` (four on
  the (i) buttons, two on the field) and from 4 to 2 on `tempo-sheet` and `second-round`. The word count falls by 2
  on each docked screen:
  `YOUR TEAM` is hidden docked, as on a phone.
- **The estimate whole.** From 620 to 900 px, in a window over 520 px tall, the targets dock is 200 px (was 118).
  The estimate reads to its note's last line (`…History records the actual result.`), and a target's tag keeps the
  room of its words: `+ Select target` on each of the three. `targets` counts 1 overlap (0 before); the measure does
  not name it, and the sheet shows no control on another.
- **The round's end.** The order row starts at its left at every width: centred from 620 px, Order moved 184 px at
  700 when the row emptied at a round's end. `#reading-detail` keeps one display for every form of a result, and a
  sentence is a `.reading-line` inside it that carries the clamp: when the display changed, the browser rebuilt
  the box and counted it as moved from the page's corner into the dock. `[hidden]` now hides it (#1364). The reading
  buttons hold 112 px from 620. The shift summed over the walk: at 700, 0.06 to 0.02 by `second-round` and 0.15 to
  0.05 by `round-end`, under the aim of 0.1. At 1280, 0.31 to 0.22: the rest is the side sheet docking without a
  click (#1363). At 320, 0.19 to 0.01; at 390, 0.11 to 0.00.
- **The actor re-centred.** The order row centres the actor again whenever its width changes, at every width, not
  only with arrows (#1380). Read in `battle-order.spec.js`; on the stills the actor's entry is whole on
  `order-of-play` and `result-read` at 320, 390 and 700.

**A phone held sideways** (#1371). Filmed with `node scripts/ux/journey.mjs match --width 844` and `--width 568`
(touch, signed in), and `node scripts/ux/journey.mjs match --strip site-menu`, which films the site menu opened on
`second-round` once a friend's request gives it a count. Read against the screens below. What holds: the short
landscape header keeps the round, the opponent, History, Help and Settings, and the menu and the account at its right
end. The menu's button carries the count; open, its first entry is `Notifications` with its count (it was the last,
under the menu's fold, at 568 by 320, until this pass put it first), then Lobby, Friends with its count, Leaderboard.
Help still has 1 target under 44 px and Settings has 3, as at every width. At 568, `order-of-play`, `result-read`
and `round-end` each count 1 more. What breaks:

- **The menu and the account over a docked sheet's head** (`mutation-tree`, `tempo-sheet`, 844 and 568). The side
  sheet docks to the right of the field, under the header's right end. On the pick the menu lies over `Pass remaining
  picks` (it reads `Pass remainin picks`, with the menu's lines across it) and `Full Mutation Tree` over the title's
  `Mutation`. Two controls sit under another. This is the most serious finding of this film.
- **Docked tags wrap** when the phone is held sideways, because the compact captions are made for portrait. At 844 the tag reads `MUTATION` / `TREE` and
  `CHOOSING` / `TEMPO`, the second over `Creature 1`; at 568 `CHOOSING` / `TEMPO` lies on Creature 4's health.
- **The field crushed at 568 by 320.** Under the dock the field is about 80 px on `upkeep`, `order-of-play` and
  `round-end`, about 30 on `targets`: names, chips and tempo badges pile on one another, and `+ Select target` is cut
  (`+ Sel…`). The walk could not press creatures 1, 4 and 5 and pressed them by script; Settings neither, after
  `round-end`. axe reads `target-size` on `second-round`, `targets` 3 overlaps.
- **The estimate cut at 844**: the targets dock is about 100 px, and `Select a legal target to preview its effects.`
  is cut at its foot. Creature 2's `+ Select target` lies on its name.
- **The upkeep's chips over the label** at 844: Creature 6's `+2` lies on `OPPONENT · MEDIUM`.
- **The shift**: summed over the walk, 0.13 by `second-round` and 0.30 by `round-end` at 844, 0.20 and 0.57 at 568.
  The sources are the side sheet docking without a click, as #1363 at 1280: the header's tools and the captions'
  names move at each dock.

Left after M7's pass: the sideways faults above, as issues: the sheet's head under the menu (#1389), the docked
captions sideways (#1390), and the field and the dock at 568 and 844 (#1391). A docked tag
centred on its figure stands about 1 px from the field's left edge at 320 (`CHOOSING TEMPO`). It is whole on the
film, but a longer tag would cross the edge. Holding it inside the field would leave it off-centre. The owner
chooses. The dock's eyebrow wraps between a number and its noun at 320 (`OPPONENT'S ACTION · 1` /
`MORE`, `ROUND SUMMARY · 1` / `MORE`), the same fault #1374 settled in the Mutation Tree's line. It predates this pass (#1392).

**The match held sideways, the pass on #1389–#1392.** These notes come from the walk on `main` at `1ce900f`, on one machine,
touch and signed in: `node scripts/ux/journey.mjs match --width 844 --out <folder>`, the same with `--width 568`, and
`node scripts/ux/journey.mjs match --out <folder>` for 320 by 568. The three contact sheets (844, 568, 320) were read screen by screen with
their measures; no strip and no `--paint`. All four faults above still show. "Held sideways" means the window that gets
the short landscape header: landscape, 500 px tall at most, up to 1306 px wide. Where the cause is read in the code and
not seen, it is said. The pass adds no shade, no face, no beat, and changes no rule of play. It moves boxes. No word is
added, and one sentence is taken away (`targets`, below). The docked sheets keep their fade where they stand
([A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves)).

- **The sheet's head under the menu (#1389).** Today, at 844 and 568, the site menu and the account lie at the
  screen's right end, absolute in the short landscape header, over the docked side sheet's head. On `mutation-tree` the
  menu crosses `Pass remaining picks` (the film reads `Pass remainin picks`). The account stands at the sheet's right edge, and
  `Full Mutation Tree`, pushed left, covers the title's `Mutation`. Overlaps: 2 at 844 and 2 at 568. On `tempo-sheet` they
  stand beside `Team tempos`: 1 overlap at 844, 2 at 568. The brief did not list it, but the film shows the same fault
  on `spell-choice`: the account covers the sheet's close (×) at 844, and hides it completely at 568. At 568
  the bar beside a sheet also loses its tools. On `mutation-tree` and `tempo-sheet` it ends at Help and Settings is
  pushed under the sheet. On `spell-choice` it ends at `History · 12 new`. This is read on the sheet: the measures count
  no control that is out of view. **Decision: held sideways, the round's bar keeps the whole width, and a side sheet
  docks under it**, from the bar's foot to the screen's. Settled by the owner on 2026-12-03, over the menu hidden
  behind the sheet. The menu and the account stay in the 104 px the bar keeps
  at its right end. They are never over a sheet, and while a sheet is docked they and their count are one tap away.
  The order row keeps its width beside the sheet, as today. This option was chosen over the menu hidden behind the
  sheet, as under 1200 px on a taller screen (F5), for three reasons: the bar's tools no longer move when a sheet docks
  without a click (the header's part of the shift, below), Help and Settings stay in the bar at 568, and nothing the
  player can reach is taken away. **Measure**: the overlaps the menu and the account make go to 0 on `mutation-tree`
  and `tempo-sheet` at both widths. `spell-choice` keeps only its faces' (i) buttons. On the contact sheet: `Pass remaining
  picks`, `Full Mutation Tree` and the title read whole; the spell sheet's × is whole; at 568 the bar shows Help and
  Settings on every docked screen. **Less motion**: nothing moves that did not move before. The sheet appears where it
  stands, with a fade under full motion and at once under less motion. **Accessibility**: the order of focus does not
  change (the bar, the order row, the field, the sheet). The menu and the account are reached by the keyboard while a
  sheet is docked, and open above it (z-index 13, as today). Each is still 44 px. **Cost**: the side sheet is 46 px
  shorter: 344 px at 844 by 390 and 274 px at 568 by 320. On the pick at 568 the tree's paintings, already cut at the
  sheet's foot, move below the fold, and the tree scrolls. The film after the build shows the same at 844: only the
  paintings' tops are in view, and `Brute`, `Warped` and `Predator` are below the fold. Close and Confirm choice stay at the sheet's foot
  ([The turn's end always in view](../ux-craft.md#the-turns-end-always-in-view)).
- **The docked captions wrap (#1390).** Today, at 844, the tag reads `MUTATION` / `TREE` and `CHOOSING` / `TEMPO`, and
  its second line lies on Creature 1's figure. At 568, `CHOOSING` / `TEMPO` lies on Creature 4's health in the row
  above. `MUTATION TREE` is one line there, but it starts at the field's left edge and not over its figure. Undocked at
  568, the names wrap (`Creature` / `2`, `Creature` / `4`) on `upkeep`, `order-of-play` and `round-end`. Read in the
  code: the phone's compact captions, with the name on one line and the tag on one line centred on its figure, are
  written for portrait under 760 px only. **Decision, as built**: held sideways, a docked tag takes the phone's rule
  alone: one line, on the creature in hand, centred on its figure. Where centring would take it across the field's
  edge (Creature 1, in the left column at 568), the tag stays inside the field, off-centre by the amount it would
  cross (`keepTagsInside` in `battle/src/live.ts`, see **Left**). The names keep their normal caption. The brief first
  asked for the whole compact caption sideways, as M7 gave it to a tablet held upright; built, it cut every name at
  844 to `Creatur…`, so it was not kept. Instead the name keeps its normal caption on one line, its box 40 px wider
  than the creature's button on each side, so it no longer breaks at 568 (below, "Built, and read against the film"). **Measure**: on `mutation-tree`, `tempo-sheet` and
  `second-round`, at 844 and 568, the tag reads on one line and lies on no caption. No name breaks over two lines at
  568. The smallest text stays 11 px, with 0 words under it, as today
  ([Readable text](../ux-craft.md#readable-text)). **Less motion**: none to reduce. **Accessibility**: the tag is
  words, never a colour alone ([No fact by colour alone](../ux-craft.md#no-fact-by-colour-alone)), and its words stay
  in the creature's name. **Cost**: none. No picture is added.
- **The field and the dock at 568 and 844 (#1391).** Today, at 568 by 320, the field is about 88 px tall, under a dock
  row of 144 px, and about 30 px on `targets`, under 200 px. Read in the code: these are a phone's rows, held upright
  (`max-height: 650px` and `max-width: 619px`, with no orientation), and they take a 568 px window held sideways. From
  620 px a short window gets 86 px, and 108 px on `targets`. Names, chips and tempo badges pile on one another, and
  `+ Sel…` is cut. The walk pressed five creatures and controls by script (`blocked`): creatures 1 and 4 after
  `targets`, 4 and 5 after `second-round`, Settings after `round-end`. A creature's button is 43.99 px wide on
  `order-of-play`, `result-read` and `round-end`. axe reads 1 `target-size` on `second-round`, and `targets` counts 3
  overlaps. At 844 the targets dock is 108 px. The estimate holds its head and its two effects, and its prompt
  `Select a legal target to preview its effects.` is cut at the foot. Creature 2's `+ Select target` lies on its name, and on
  `upkeep` Creature 6's `+2` lies on `OPPONENT · MEDIUM`. **Decision: a window held sideways takes the short landscape
  frame at every width, 568 included**: a dock row of 86 px, and 108 px on `targets`, with the estimate beside the
  heading (M4) and Skip all beside Next; never a phone's portrait rows. At 568 by 320 the field becomes 144 px, and
  122 px on `targets`. In this room the estimate's prompt is not drawn: `0 selected · choose 1` and each `+ Select
  target` already say it. The other notes stay, above all the warning of an empty cast. An estimate taller than its
  row, after a pick, scrolls inside it under its held head. Two smaller points are settled with it. A
  target's pill stands over its name and not on it, as on the other two targets. The opponent's label gives way
  while the upkeep's chips stand, as it already does at 320 by 568. The layout shift needs no decision of its own: it follows
  from the bar (above) and the field. **Measure**: at 568, `blocked` is empty. Targets under 44 are only Help's 1 and
  Settings' 3, as at every width ([Target size](../ux-craft.md#target-size)). axe finds nothing on `second-round`. Overlaps
  on `targets` are 0, as at 844. On the sheet, `+ Select target` is whole and no name lies on a chip. The estimate on
  `targets` is reached to its last line at 844 and at 568: its row scrolls (`overflow: auto`), before a pick as after,
  so the caveat may stand cut at the row's foot on the still. The words on `targets`, 131 at 844 and 130 at 568 today, fall by about 8 each. Next,
  Continue and Confirm cast are in the first screen on every screen of a round, as today. The summed shift is 0.05,
  then 0.13 by `second-round` and 0.30 by `round-end` at 844, and 0.02, 0.20 and 0.57 at 568. The aim is under 0.1 by
  `round-end` at both widths, as on a phone held upright (0.02 at 320) and at 700 (0.05). The sheet docks on the host's
  news, and such a part moves nothing when it arrives
  ([A part that arrives by itself](../ux-craft.md#a-part-that-arrives-by-itself)). If the aim is not met, the walk's
  layout-shift entries name what remains, and it joins #1363, the captions' names set again in a narrower field, as
  at 1280. It is not tuned here. **Less motion**: none to reduce: rows and boxes, no beat. **Accessibility**: the
  estimate's box, when it scrolls, is reached by the keyboard. The spoken status of the cast is unchanged, and the prompt to pick, out of
  sight, is still read (hidden by a clip, not by `display`). **Cost**:
  none in bytes. The field gives back 56 px at 568, and 92 on `targets`.
- **The reading card's eyebrow at 320 (#1392).** Today the eyebrow breaks between a number and its noun:
  `OPPONENT'S ACTION · 1` / `MORE` on `result-read`, `ROUND SUMMARY · 1` / `MORE` on `round-end`. **Decision: as
  #1374 for the Mutation Tree's line**: the eyebrow is written as parts that wrap whole, the ` ·` kept at the end of
  the part before and each number held to its noun. It reads `OPPONENT'S ACTION ·` / `1 MORE` and `ROUND SUMMARY ·` /
  `1 MORE`, on one line where it fits (844, and 568 once the card is the landscape one). The words do not change. The
  line is written by the battle's bundle (`battle/src/live.ts`), so the pass rebuilds the bundle. **Measure**: on the 320
  sheet, `1 MORE` stays on one line on `result-read` and `round-end`. Words stay 75 and 78. The card keeps its two
  lines, so its height does not change and the shift stays 0.01 and 0.02. **Less motion**: none to reduce.
  **Accessibility**: the reading button says the same words, in the same order. **Cost**: none.

**Built, and read against the film.** What the pass built: held sideways and signed in, the docked side sheets
(spell, mutation, tempo) start at the bar's foot (top 46 px), and the bar keeps its whole width with the menu and the
account in its last 104 px. The docked tag is one line, centred, held inside the field. Under 620 px wide held
sideways, the frame takes the short landscape rows (46, 44, the field, 86; 108 on `targets`), the targets dock in two
columns, Skip all stands beside Next, and a target's pill holds 11em. The estimate's prompt to pick is marked
(`data-asks`) and not drawn held sideways. The eyebrow's count is written with no-break spaces (`· N more`). After the
first critique, held sideways at every width: a creature's name stays on one line (`white-space: nowrap`, its box 40
px wider than the button on each side); the upkeep's card is one row, its title and line, then Continue, Details and
History (128 px to 86); both team labels give way to the upkeep's chips. Filmed three times on the same machine and
session: after the first build at 844, 568 and 320, and after the second at 844 and 568 (the second build's rules do
not reach 320, whose film is the first one's). What the films prove, against the measures above:

- `blocked` is empty at 568 (it was 5 presses by script). axe finds nothing on `second-round` at 568.
- Overlaps: `mutation-tree` 2 to 0 at both widths. `tempo-sheet` 1 to 1 at 844 and 2 to 1 at 568: the 1 left is the
  sheet's own, as at 320, and not the menu's; the brief's 0 was wrong. `spell-choice` 4 to 2, its faces' (i) buttons,
  as at 320. `targets` at 568 3 to 0.
- Words on `targets`: 131 to 123 at 844, 130 to 122 at 568, 8 fewer each, as the brief said. At 844 `order-of-play`
  reads 113 to 109 and `result-read` 95 to 91; the sheet shows no `YOUR TEAM` there, which would be 2 of them (not
  traced word by word).
- The menu and the account are never over a sheet; `Pass remaining picks` and the spell sheet's × read whole; at 568
  the bar shows Help and Settings on every docked screen.
- The eyebrow at 320 reads `OPPONENT'S ACTION ·` / `1 MORE` and `ROUND SUMMARY ·` / `1 MORE`; at 844 and 568 it is
  one line on `round-end`.
- Names: no name breaks at 568 on any screen (`Creature` / `2` is gone from `upkeep`, `order-of-play`, `targets`,
  `second-round` and `round-end`). At 568 on `round-end`, `Defense Buff ends` now stands over Creature 1's name, not on
  it. On `targets` at 844 each pill stands over its name.
- `upkeep`: the card is one row at both widths, its one filled button is Continue; `YOUR TEAM` and `OPPONENT · MEDIUM`
  are not drawn while the chips stand, and no `+2` lies on a label.
- The shift is not under 0.1, and the films do not hold one number: 0.05, 0.10 by `second-round` and 0.19 by
  `round-end` at 844 on the last film (0.14 to 0.19 over the session's runs; before the pass 0.13 and 0.30); 0.02, 0.17 and 0.47 at
  568 (0.42 to 0.65 over the runs, for the same build; before the pass 0.20 and 0.57); 320 unchanged at 0.02. The 568 walk diverges
  run to run (`result-read` before or after `targets`, other actions), so one film is one sample. Read with a
  temporary layout-shift log, its sources between `second-round` and `round-end` are the creatures' names set again
  when the tempo sheet docks by itself: #1363's cause, as at 1280.
- The estimate on `targets` stands cut at its foot on the still, on its caveat (`Estimate before caps and stacking. A
  critical…`), at both widths: the row scrolls (`overflow: auto`), so the caveat is reached, as the brief now says.
- Not the same screen: at 568 both walks after the build reached `order-of-play` with two turns already played, and
  `result-read` is Creature 4's Pummel with the button `OK`, not Creature 5's Strike with the button `Next`. The card on `result-read` at
  568 is not compared with the film from before.

Left, for the owner, from this pass:

- **The bar over the whole width**: settled by the owner on 2026-12-03. It costs the side sheet 46 px held sideways:
  on the Mutation Tree's pick the paintings move below the fold, at 568 and, the film shows, at 844 too.
- **The Mutation Tree's title under `Full Mutation Tree`** (an issue of its own), at 844 and 568: `Mutation` / `Tree`
  lies under the button. It predates the pass and is none of its four issues (the overlaps do not count text under a
  button). In a panel of 310 to 320 px the title and the two 108 px tools cannot share a row, and a row of their own
  costs about 44 px of a sheet of 274 to 344. Settled by the owner on 2026-12-04, the row of its own (#1408, the pass
  on #1363, #1408 and #1409, below).
- **A tag held inside the field** is off-centre by what it would cross: this pass chose it where M7 left it open.
  The page holds it inside upright too: at 320 the left and right tags stand 4 px from the field's edges, not on them. The other way
  is a tag always centred, which crosses the edge on a left column.
- **The estimate's prompt out of sight held sideways.** A sighted player loses `Select a legal target to preview its effects.`
  there and reads the heading's count and the pills. A screen reader still says it: it is hidden from sight only.
- **The estimate's caveat behind a scroll**: held sideways the caveat is below the estimate's row and nothing on the
  still says the row scrolls. Read and not seen: a finger reaches it; whether a player knows to is not known.
- **The defense on its own row**: on `second-round`, at both widths, Creature 1's defense chip stands under its name and
  pushes the name up under `CHOOSING TEMPO`, which at 568 lies just under Creature 4's health. Tried as one row with
  the health, it set names and health on one line (`Cre ■30/30`), and was dropped. A stun's star does the same on
  `targets` at 568: it wraps under the initiative and lays Creature 5's name on Creature 6's. Kept on one row, the
  badges spill instead, and the star stands on a neighbour's health (#1418's review). The owner settled `targets` at
  568 (#1429): chips without frames, on one row inside the caption (see **States** under `targets`). Settled at 568
  for every screen by #1459: the same chips on `upkeep`, `result-read`, `order-of-play`, `second-round` and
  `round-end` (below, the pass on #1459). The block does not reach 844 or a phone upright: there the item above
  stands as it was, not filmed again by that pass.
- **Chips and plaques on names at 568**: on `upkeep` Creature 3's and 6's `+2` lie on their names, and on
  `order-of-play` the place plaques (`6 Precision`, `3 Precision` over `ACTING`) lie on the back row's names. Both are
  drawn in the canvas (the `battle-designer`'s): the frame gives the field its rows, the scene lays out inside them. On
  `upkeep`, now that the card is one row, a dark band of about 40 px shows under the scene's painting at both widths,
  where the card used to stand: the painting does not reach the field's foot.
- **A creature's button 43.99 px wide** on `order-of-play`, `result-read` and `round-end` at 568: 44 px in the
  canvas's units, scaled by a hair. It was there before the pass; axe does not flag it.
- **The shift past 0.1**: 0.19 at 844 and 0.42 to 0.65 at 568 by `round-end`. It joins #1363: its sources are named
  (the names set again when the tempo sheet docks by itself). The owner settled #1363 on 2026-12-04 with the header
  over the whole width and did not take captions that keep their width. Held sideways the header already kept it, so
  this shift stays (the pass on #1363, #1408 and #1409, below).
- **Not seen**: a beat at full speed, a screen reader, a real phone in a hand. A window 501 to 520 px tall is also not
  seen. Read in the code, a side sheet docks there and the header is not the short one; the walk films neither. The
  1 target under 44 px in Help and the 3 in Settings are known at every width, and are not this pass's.

**The header over the whole width, the pass on #1363, #1408 and #1409.** The owner settled these choices at the triage of
2026-12-04. The notes come from the walk on `main` at `1bf1668`, on one machine, touch and signed in:
`node scripts/ux/journey.mjs match --width 1280 --out <folder>`, the same with `--width 844` and `--width 568`, and
`node scripts/ux/journey.mjs match --out <folder>` for 320 and 390. `mutation-tree`, `tempo-sheet`, `spell-choice`,
`targets`, `second-round` and `round-end` were read on the 1280, 844 and 568 sheets beside their measures. No strip and
no `--paint` were filmed. A width between 760 and 1199 px, and a window 501 to 520 px tall, are read in the code and
not seen: the walk does not film them. The pass adds no shade, no face, no beat and no word, and changes no rule of
play. It moves boxes and hides one label. Every screen keeps its one filled action (Continue, Next, Confirm tempos,
Confirm choice, Confirm cast). The docked sheets keep their fade where they stand
([A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves)).

- **The opponent's label on `targets` held sideways (#1409).** Built on `main` by #1412 while this pass was open, with
  the same rule in the label's own give-way rule, which also reaches a phone upright under 650 px tall; this pass
  keeps that one and adds none of its own. The brief as written stands for what it does. Today, at 568 by 320, the field on `targets` is 122 px.
  Creature 3's `+ Select target` stands at the field's top edge, with its name half under the pill (`…ature 3`), and
  `OPPONENT · MEDIUM` lies on Creature 6's name. At 844 the label stands clear above Creature 6. **Decision**: held
  sideways (landscape, 500 px tall at most, up to 1306 px wide), the opponent's label gives way on `targets`, as it
  already gives way to the upkeep's chips. It is hidden by `visibility`, so it keeps its place and moves nothing. The
  bar's medallion still names the opponent. One rule for every width held sideways, 844 included, where the label did
  not lie on anything: one rule was chosen over a rule for 568 alone, because the medallion says the same and a rule by
  width would be tuned to this walk's formation. **Measure**: on the 568 sheet, Creature 6's name reads whole and no
  label lies on a name. Words on `targets`, 122 at 568 and 123 at 844 today, fall by 2 each (`OPPONENT`, `MEDIUM`).
  Overlaps on `targets` stay 0 at both widths, and `blocked` stays empty. **Less motion**: none to reduce; the label
  is not drawn, nothing moves. **Accessibility**: `visibility: hidden` takes the label out of what a screen reader
  reads too, on `targets` only. It is a plain span with no role, and its words are also in the medallion's name
  ("Opponent: Medium, a bot. Open details."), reached by keyboard in the bar. A screen reader loses no fact. The
  pills say the target in words, never by colour alone ([No fact by colour alone](../ux-craft.md#no-fact-by-colour-alone)).
  **Cost**: none. Creature 3's pill still stands on its name at 568 (**Left**).
- **The Mutation Tree's title held sideways (#1408).** Today, at 844 and 568, the sheet's title wraps to `Mutation` /
  `Tree`, and `Mutation` lies under `Full Mutation Tree`. In a panel of about 320 px (844) and 308 px (568), the title
  and the two 108 px tools share the head's first row. `Full Mutation Tree` wraps to two lines and `Pass remaining
  picks` to three. **Decision (the owner chose this over shorter tools)**: held sideways, the sheet's head has the four
  rows a 320 px phone's sheet already has. The title is on row 1 across the panel, and the two tools are on row 2,
  start-aligned. The pick sentence (`A mutation round comes every 2 rounds…`) is row 3, and the creature tabs are row 4.
  The tools keep their 108 px and their wrap, as on the 320 sheet. The title and both tools on one line would need
  about 300 px. The panel has about 280 inside its padding. **Measure**: on the 844 and 568 sheets, `Mutation Tree` reads on one line,
  and no word of it lies under a tool. `Full Mutation Tree` and `Pass remaining picks` stand whole, under the title.
  Overlaps on `mutation-tree` stay 0 at both widths, and words stay 95 at 844 and 94 at 568. Close and Confirm choice stay at
  the sheet's foot ([The turn's end always in view](../ux-craft.md#the-turns-end-always-in-view)). **Less motion**: none to
  reduce. **Accessibility**: the order of reading and of focus does not change: the title, the two tools, the
  sentence, the tabs. Each tool is still 44 px tall at least ([Target size](../ux-craft.md#target-size)). **Cost**: the
  head is about 44 px taller, in a sheet of 344 px at 844 by 390 and 274 px at 568 by 320. At 568 the tree's
  paintings, already below the fold, go further down, and at 844 the line `3 creatures can mutate…` may reach the fold.
  On the film after the build, at 844 the line `3 creatures can mutate…` stands whole with its `Rules` and the
  paintings go below the fold, with only the tree's knot in view; at 568 that line is at the fold and its `now. Rules`
  goes below it. The tree scrolls inside the sheet, as today.
- **The side sheet that moves the header at 1280 (#1363).**
  - **Today**: at 1280 by 800, a docked sheet (the spell, the
    Mutation Tree, Team tempos) takes the window from its top: the round's bar narrows to about 770 px beside it, and from
    1200 px the site's menu, the bell and the account move to the sheet's edge. Each time the Team tempos sheet docks or
    leaves by itself, it moves the bar's tools, the site's menu and the opponent's label (about 0.023 a dock). The
    creatures' names are also set again in a narrower field (about 0.026). The bar also changes its own words. With the
    sheet docked, the card folds to its medallion and History drops its last line, and both come back when it leaves. On
    the 1280 sheet: `second-round` shows a 770 px bar with `BOT` alone, `round-end` a whole bar with `VS Medium BOT` and
    `History · 90 new` / `Tempo`. The summed shift is 0.02 by `tempo-sheet`, 0.07 by `second-round` and 0.22 by `round-end`.
  - **Decision, the owner's choice: the header over the whole width.** From 760 px wide and 501 px tall (every window
    whose side sheet docks at the field's side, except the short one held sideways, which has done so since #1389), the
    site's header and the round's bar keep the whole width. A docked spell, mutation or tempo sheet starts at the bar's
    foot instead of the window's top. The bar's foot is where the page finds the bar or the member's header ends, whichever is lower (`--bar-foot`,
    measured when either changes size or the window does, never on a clock). In a window 501 to 520 px tall the bar is
    46 px and the header beside it 60 or 74: the sheet starts under the header, found by the code review's probe at
    1280 by 510, where it first lay on the lowest 6 to 13 px of the menu, the bell and the account. The order row and the field still give the sheet its room. This
    also ends the rules that kept the site's menu behind a docked sheet under 1200 px and moved it to the sheet's edge
    from 1200. The menu, the bell and the account now stand at the bar's right end at every width from 760, never under
    a sheet. A sheet that docks or leaves on the host's news moves nothing above it: a part that arrives by itself
    takes room already held ([A part that arrives by itself](../ux-craft.md#a-part-that-arrives-by-itself)). Captions
    that keep their width are not taken now, by the owner's choice: the names are still set again in a narrower field.
  - **Measure**: at 1280 the summed shift falls by the header's part, about 0.023 for each dock the walk does not click.
    `second-round` goes from 0.07 to about 0.05, and `round-end` from 0.22 to about 0.15, and to no more than 0.16. What
    remains is the captions' part and is not under 0.1, by the choice above. If `round-end` reads more than 0.16, the
    walk's layout-shift entries name the source, and the critique reports it. At 844 and 568 the header already keeps
    the whole width and this pass does not reach their shift: 0.31 and 0.66 by `round-end` on the film before it, 0.20
    and 0.47 on the film after, the walks' variance (0.14 to 0.31 at 844 and 0.42 to 0.66 at 568 over the films so far).
    At 320 and 390 nothing changes (0.02 and 0.00). On the 1280 sheet, the bar of `mutation-tree`, `tempo-sheet`,
    `spell-choice` and `second-round` is the same as on `round-end`. It runs over the whole width, with the card in full
    (`VS Medium BOT`), History with its last line, and Help, Settings, the menu, the bell and the account at its right
    end. The sheet's top edge lies on the bar's foot, about 74 px down (the film; the brief first said 58). Words on those
    four screens rise by 3 each, from 95, 133, 121 and 141 to 98, 136, 124 and 144: `VS Medium` and History's last line
    come back: three words more (the brief first said about 10). axe stays empty on every docked
    screen, as it is on `round-end` today with the card in full. Overlaps stay 2, 2, 4 and 2: they are the field's, not
    the header's. Nothing in a sheet goes below its fold at 1280: Confirm tempos, Confirm choice and the spell sheet's ×
    stay in view ([The turn's end always in view](../ux-craft.md#the-turns-end-always-in-view)).
  - **Less motion**: nothing
    moves that did not move before. The sheet appears where it stands, with a fade under full motion and at once under
    less motion.
  - **Accessibility**: the order of focus does not change (the bar, the order row, the field, the sheet).
    The menu and the account stay 44 px and are reached by keyboard while a sheet is docked, and they no longer hide
    behind one under 1200 px. The medallion's name is no longer needed docked, because the card is in full.
  - **Cost**:
    none in bytes. The page has one more observer of two boxes' size. Each docked sheet is shorter by the header and
    the bar, about 74 px at 1280 (800 to about 726). The tallest, Team tempos, keeps about 130 px empty above its foot at 1280,
    so nothing is cut there.

**Built, and read against the film.** What the pass built: from 760 px wide and 501 px tall, the site's header and the
round's bar keep the whole width and a docked spell, mutation or tempo sheet starts at the bar's foot (`--bar-foot`);
held sideways, the Mutation Tree's title has a row of its own with the two tools under it, and the opponent's label is
not drawn on `targets`. Filmed before and after on one machine in one session, at 1280, 844, 568, 390 and 320, touch
and signed in, with the commands above. What the films prove, against the measures above:

- 1280: the bar of `mutation-tree`, `tempo-sheet`, `spell-choice` and `second-round` is the bar of `round-end`, the
  whole width, `VS Medium BOT` in full, History with its last line, the menu, the bell and the account at its right
  end. The sheet starts at the bar's foot, about 74 px down, not 58. Confirm choice, Confirm tempos and the spell
  sheet's × stay in view; Team tempos keeps about 130 px empty above its foot. The shift is 0.05 by `second-round` and
  0.15 by `round-end` (0.07 and 0.22 before), as the brief said. Words rise by 3 on each of the four, not about 10.
  Overlaps stay 2, 2, 4 and 2; axe and `blocked` stay empty everywhere.
- `mutation-tree` at 844 and 568: `Mutation Tree` reads on one line, `Full Mutation Tree` and `Pass remaining picks`
  stand whole under it, start-aligned. Overlaps 0, words 95 and 94, as the brief said. The paintings go below the fold
  at 844, and at 568 the line `3 creatures can mutate…` stands at the fold.
- `targets` at 844 and 568: `OPPONENT · MEDIUM` is not drawn and Creature 6's name reads whole at 568; `YOUR TEAM`
  stays at 844. Words 123 to 121 and 122 to 120, overlaps 0, `blocked` empty, as the brief said. Creature 3's pill
  still lies on its name at 568 (**Left**).
- `tempo-sheet` at 844 counts 2 overlaps, 1 before. The two stills are the same but for the Focus card under
  Precision, half drawn above the sheet's foot before and a sliver after. No rule of this pass reaches that sheet at
  844 by 390; read as the walk's variance, not traced.
- The shift held sideways, 0.31 to 0.20 at 844 and 0.66 to 0.47 at 568 by `round-end`, is not this pass's: the walk's
  order changed at 844 (`result-read` before `order-of-play`) and the 568 walk diverges run to run. At 390 it reads
  0.01 where it read 0.00; 320 is unchanged. `order-of-play` reads 2 words fewer at 320, 390 and 844, a later state
  of the round in the walk's new order; the pass changes no word there.

Left, for the owner, from this pass:

- **One rule held sideways for the opponent's label on `targets`** (as #1412 built it): at 844 it hid a label that lay on nothing. The
  other way is a rule for windows under about 620 px wide held sideways, tuned to this walk.
- **Creature 3's pill at the field's top on `targets` at 568** (settled since by #1418, below) still lies on its name (`…ature 3`). The pill stands
  over its creature's head or at the field's top (M3). In a field of 122 px it has no room above a back row. The
  next step would be the field's rows or the scene's formation on `targets`, which is the `battle-designer`'s and the
  frame's, as an issue.
- **The Mutation Tree's tools keep their wrap held sideways** (`Full Mutation` / `Tree`, `Pass` / `remaining` /
  `picks`), as on a 320 phone. On one line each, they would need about 20 px more than the panel has. This was not
  asked, and the owner may want it.
- **Captions that keep their width** are not taken (the owner's choice). Then the shift at 1280 stays over 0.1 (about
  0.15), and the walks held sideways stay over it by `round-end` (0.14 to 0.31 at 844, 0.42 to 0.66 at 568), all of it the
  names set again.
- **The Mutation Tree's title on a narrow panel upright**: from 760 to 900 px wide (an 800 by 800 window, a tablet held
  upright) the panel is 310 px and the title still wraps to two lines. It lies under no tool there (the code review's
  read), so it is not this pass's; the same row of its own would settle it, if the owner wants it.
- **Not filmed**: 760 to 1199 px wide (the bar with a docked sheet, in full or folded by its own room), and a window
  501 to 520 px tall. Both are read in the code. A film at `--width 1024` would show the first. Also not seen: a beat at
  full speed, a screen reader, a real phone in a hand.

Settled after this pass:

- **The top row at the field's top on `targets` at 568** (#1418). In a field of 122 px the two rows of names stand
  25 px apart, too close for a pill over a name. Creature 3's `+ Select target` stood at the field's top edge, against
  the order row. Creature 2's lay on Creature 3's name (`…ature 3`). Under 620 px held sideways, a target's name is its
  pill instead: `+ Creature 3` in an outline while it can be chosen, `✓ Creature 4` filled in gold once chosen. The
  words `Select target` and `Stunned` are not drawn there. The dock's `0 selected · choose 1–2`, the stun's star on
  the badges and the spoken label say the same. At 844 each pill still stands over its name. A badge row more no
  longer lifts a name at 568 (#1429 on `targets`, #1459 on every screen: **The defense on its own row**).

**The badges held sideways on every screen, the pass on #1459.** Filmed with `node scripts/ux/journey.mjs match
--width 568 --out <folder>`, twice: on `main` at `702e9eb`, then with the build in the working tree. Both sheets (14
screens each) were read screen by screen, with a close crop of `second-round` and `round-end`, the film before the
build above the film after it. The measures did not move: words, targets, overlaps and the smallest text are as
before. The pass changes one block of `table/battle.css`, the frame held sideways under 620 px. It gives every screen
the frameless chips of `targets` (**States** under `targets`). It stacks two conditions or more two to a column, adds
a shadow under the marks, and adds 8 px above the front creatures' badge row. No shade, no face, no word and no beat
added; every screen keeps its one filled action. Refilmed after the second build (the shadow and the 8 px); the measures still did not move.

- **The front name's 8 px.** On a short field the front creatures (Creature 1 and Creature 4, marked `data-front` by
  `placements` in `table/battle-layout.js`) stand 80 px from their flank. With one badge row in place of two, a front
  name came down level with the flank's health and energy. It was 1 px apart at the round's end
  (`battle-playback.spec.js`, "a round's end plaque covers no other creature's caption at 568 by 320"). So their
  badge row keeps a margin of 10 px above it, 8 more than the default 2 (`#battle .creature[data-front]
  .creature-badges`): the front name stands about where two rows of chips held
  it, whatever the badges. The flank's and back row's are unchanged. The cost is a gap of about 10 px between a
  front name and its badges, where the others have about 2. On the film the badge still reads as its creature's: it
  stands in the name's column, just over its own health bar, with no other caption between. Kept, by choice: a front
  name clear of the flank's stats matters more than a tight caption; the owner may judge it on a phone.

- `upkeep`, `result-read`, `order-of-play`: each initiative reads `⌃ 5`, `⌃ 6` without its frame, on one row, under
  its name. The flank's and back row's names do not move; the front names (Creature 1, Creature 4) stand about 8 px
  higher, over their figures, with the gap above. The marks under Creature 2 and Creature 5, on the lit streak, show
  beside their numbers once shadowed.
- `targets`: as after #1429, unchanged.
- `second-round`: Creature 1's defense `4` and its condition stand on one row under its name. With the 8 px the name
  stands where it stood before the pass, just under `CHOOSING TEMPO`; `CHOOSING TEMPO` lies about 3 px under
  Creature 4's health, as before the pass, and on no caption.
- `round-end`: Creature 1's initiative 9, defense 4 and its condition stand on one row; its name came down
  from the `Def+ off` plaques, where the three rows had lifted it, onto its own figure, and stays clear of Creature
  3's and Creature 6's health and energy.
- Left: the three-digit initiative past its caption, three conditions, and the numbers and marks on the brightest
  painting (**Left** under `targets`).

## Opening the battle (`opening`)

G3 of `docs/tabletop/slow-network-invitation-plan.md`, "The battle's first frames name the inviter and the seat",
as the owner settled its question 4: the card from the first paint, the seat from the address at once, the other
players when the host answers. Written from the walk `node scripts/ux/arrival.mjs --out <folder>` (one run) on
`main` at `f6c841f`, before the build: eight pictures at 390 by 844 on the slow profile (1.6 Mbit/s, 150 ms, the
processor 4 times slower), from 1.1 s to 8.5 s after the press on /play, and its `arrival.json`. That walk writes no
file of measures and films no 320: the counts below are read on its pictures, and 320 is reckoned from the room.
Every state but the invited friend's wait is read in `battle/src/live.ts` and `table/battle.html`, not seen.

### Job

The friend pressed Take the place on /play, or a player opened a game from the lobby, and the board is on its way:
about 13 s on the slow profile from /battle's commit (median of three runs): 13253 ms before the build, 13481 ms
after. From the invitation link it takes 17.2 s, then 17.5 s. From its first paint the screen says that the battle is
opening, which seat the player has, then with whom. A wait that long reads as an arrival, not as a blank field. Today the card is `hidden` in the HTML and hidden again by `discover()` and
`choose()`, so on this way in it was never seen (`cardSeenMs` null before the build): the film shows the bar, the order row's `Waiting
for a board` then `Set once the match begins`, an empty field and the dock's `Connecting…` for the whole wait.

- **Filled action**: none: nothing waits on the player. `Lobby`, the card's link, is quiet (gold words, no fill);
  the bar's controls stay as the frame has them. In the connection's own states the card's `Try again` comes back
  as today.

### Words

- **Order**: over the field, the card's title, then the seat line, then `Lobby`; around it the frame as it stands
  (the round's `—`, the order row's line, the dock's `Connecting…`, or `Opening the game…` from the lobby, UX9).
- **Budget**: 22 words at most, at 320 and 390 px. Built: 20 at both (the walk's measures, with `Opening your battle
  with Medium (bot)`). Before: 7 (counted on the film at 390: `ROUND`, `Order`, `Waiting for a board`, `Connecting…`;
  then `Order`, `Set once the match begins`, `Connecting…`).

The words, from a pure function in `table/battle-loading.js` (tested on Node), which the inline script after the
card repeats for the first paint and `table/battle-loading.test.js` holds to the function's:

| When | Title (`#load-title`) | Line (`#load-detail`) |
| --- | --- | --- |
| The first paint, the address names one seat | `Opening your battle` | `You play Player 2.` |
| The first paint, it names both or none | `Opening your battle` | `Verifying the seats saved in this browser…` (today's) |
| The host answered, one seat chosen, one other player named | `Opening your battle with Rook` | `You play Player 2.` |
| The other player is a bot | `Opening your battle with Hard (bot)` | `You play Player 1.` |
| More than one other (written for it; two seats today) | `Opening your battle with Rook and Hard (bot)`; three or more `A, B and C` | the seat line |
| The other seat open, or named `Player` by the host (no account's name yet) | `Opening your battle` | the seat line |
| A practice (`scenario=`) | `Opening the practice` (today's) | `Setting the board at the top of its round…` (today's) |
| A recording (`replay=`) | no card in the first paint, as today | |

- **The seat**: from the address, a seat's key (`player1=`, `player2=`) when it carries exactly one, else
  `seat=player1` or `seat=player2`. Once the host answers, the chosen seat writes the line whatever the address said.
  `/play` sent the friend to `/battle?table=<id>` with no key when the browser keeps storage (`battleAddress` in
  `table/invitation.js`), so the first paint of the invited way named no seat (the film after the first build).
  `battleAddress` now writes `seat=<seat>` beside `table=` when the browser keeps one seat and the address leaves out
  its key, as
  `seatPath` in `table/battle-seats.js` already does. The battle reads it for the card alone: the seats are still
  verified by the host.
- **The others**: the table's seats in the host's resume answer (`choice.table.seats`), less the chosen seat and
  any other this browser holds (two people side by side need no name of their own), as `actionName` in
  `table/lobby.js` leaves out the seats held. A bot is named as the lobby names it, `${name} (bot)`; a seat kept for a
  friend by the name the host gives it. The seat choice joins all the seats with ` vs `, the player's own among them;
  "with" names only the others, so they are joined with `and`, as the lobby's names are.
- **The title**: no full stop, as today's `Opening your battle`: it is a heading. The seat line is a sentence.
- **The link**: `Lobby` in the HTML, the word the script has always set, not `Open tables`, so the word does not change
  once the bundle runs.
- **Unchanged**: the connection's own words (`Sign in to continue`, `Seat access is no longer valid`, `This match
  was ended`, `Connection interrupted`, `The renderer was interrupted`), the seat choice (`Choose your seat`), `No
  seat available` and `Review your invitation`. `Opening your board` / `The game is verifying this seat and loading
  its current board.` go: once a seat is chosen the card keeps its title and seat line. The dock's arrival line from
  the lobby (UX9, `table/arrival.js`) is unchanged. The text stays at its sizes: the title 23 px in the display face,
  the line 12 px, the link 13 px; nothing under 11.

### Pictures

None: the friend's questions here are whose battle and which side, and the words answer both. The field behind is
the canvas's, empty until the board stands.

### States

- **First paint**: the card over the field, in the HTML: `◈`, `Opening your battle`, the seat line from the address,
  `Lobby`; behind it the bar with `—`, the order row's `Waiting for a board`, the dock's `Connecting…`. A recording's
  address paints no card.
- **Empty**: the host knows no seat for this address or browser: `No seat available`, `Try again`; several seats:
  `Choose your seat` and a button each; a key that is an invitation not yet accepted: `Review your invitation`. As
  today. Read, not seen.
- **Loaded**: the host answered and one seat is chosen: the title names the others, the seat line stays, the bar
  draws the opponent's medallion and the order row says `Set once the match begins`. The card stays until the board
  stands and the scene is ready (`render()` hides it then); `choose()` no longer hides it, nor `discover()` at its
  start. Once a board has stood on the page, the battle is open: a return to the tab, or from the back/forward cache,
  asks for the board again behind no card, as before.
- **Waiting**: the whole screen is a wait, with no press: from the first paint to the host's resume answer, then to
  the board.
- **Error**: the resume answer fails: `Connection interrupted`, the reach line, `Try again`; a 401: `Sign in to
  continue`, `Sign in`; a revoked seat, an ended match, the renderer interrupted: their own words, as today. Read,
  not seen.
- **Offline**: the page itself comes from the network (the service worker keeps only `/rules` and the offline
  page), so no card shows without it. A link lost before the board: `Waiting for the connection` over the seat line,
  and `Try again`; a recording keeps `The game is verifying this seat and loading its current board.` under it. Read,
  not seen.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The mark waits | The card is shown and in view | `transform` | [Ambience](../ux-craft.md#ambience), [Room held while it loads](../ux-craft.md#room-held-while-it-loads) | `--motion-breath` |

The card enters with the first paint and does not animate in. The others' names replace the title's words in place,
in room already held, with no beat: a change the host's answer brings, read when it comes. The mark's breath is the
kit's `.motion-breath`, the one ambience of the screen: it stops under less motion, out of view, in a hidden tab, and
once the card leaves. The card leaves at once when the board stands, as it always has: no fade (**Left**).

### Less motion

| Beat | Form |
| --- | --- |
| The mark waits | Nothing: the mark is still. |

### Accessibility

- **Focus**: does not move. The card takes none; `Lobby` is in the reading order after the field's title and before
  the dock. On `Try again` or the seat choice, the focus stays where it was, as today.
- **Names**: the mark `◈` stays `aria-hidden`. The card is `aria-live="polite"` in the HTML (a live region without `role="status"`, which Sonar asks as `<output>`), so its first words are read as
  the page's content and a change, the others named or a connection's state, is told once without moving the focus
  ([A status told without moving the focus](../ux-craft.md#a-status-told-without-moving-the-focus)).
- **Announced**: `Opening your battle with Rook` when the host answers; `#connection` says its own states, as today.
- **Targets**: `Lobby` is 44 px tall (`#access-link`); `Try again` and the seat buttons as today.

### Cost

- **Bytes**: no picture. The inline script is a few lines of the page, not measured.
- **Largest paint**: not measured on the battle page (the paint runs cover three pages, `baseline.md`). Aimed at: the
  card in the first paint, its seat line with it (`cardSeenMs` and `seatNamedMs` in `arrival.json`, null before the build). Built,
  from /battle's commit, the median of three runs: the card at 1080 ms, the seat at 1102 ms, Rook named at 4608 ms,
  the board at 13481 ms (13253 before: the card costs the board nothing measurable).
- **Shift**: 0.01 at 320 by 568, 0.00 at 390 by 844 (the walk's measures, built). The card is `position: absolute` over the field, so neither its coming nor its leaving moves the frame.
  The title holds two lines of room under 620 px, so the others' names, arriving on its second line, move neither the
  seat line nor the link. Wider, the named title holds one line. Three names or two of 20 letters at 320 may need a
  third line, which moves the line below it in the card alone.

### Left

- **The seat in /play's address.** The plan reads "The seat is in the address (`p1`, `p2`, …)": the keys are `player1`
  and `player2`. Built: a browser that keeps storage is sent to `/battle?table=<id>&seat=<seat>` for one kept seat, where
  it had no seat at all. A seat's name is not its key.
- **A seat said, then corrected.** The first paint trusts the address. Two rare ways say the seat, then something else:
  a browser that holds both seats at that table (`You play Player 2.`, then `Choose your seat`), and a `/battle` link
  whose key is an invitation not yet accepted (`You play Player 2.`, then `Review your invitation`). Accepted: the
  host decides, and the card says what it decided once it answers.
- **The card's exit.** It leaves at once when the board stands. A fade (`opacity`, `--motion-fast`, `--motion-exit`,
  [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves)) needs the card kept displayed
  while it fades, and every spec that waits for it hidden reads it at once: a pass of its own if the owner wants it.
- **The others joined by `and`**: not by the seat choice's ` vs `, and a seat the browser also holds left out: the
  brief's choice, since "with" names only the others.
- **The mark's breath**: the wait's only motion, the brief's choice. It follows the pattern [Room held while it
  loads](../ux-craft.md#room-held-while-it-loads), which gives a spinner for a wait of 2 to 10 s. The kit's
  `.motion-breath` is written for a picture; here it breathes the glyph `◈`. The owner may prefer the mark still
  (the words alone change), or no mark.
- **A player named `Player`**: read as no name, since the host says `Player` for a seat with no account's
  name. A person who chose it is not named in the title.
- **#984**: it holds. The first paint names the seat, from the address, and never the game; the game's line is still the
  lobby's handing over, read when the script runs.
- **/play's `Connecting…`**: (#973, point 3) not seen. The last film keeps `/play`'s frames up to its leaving: its
  status line said `An invitation to a table.` in all three runs, never `Connecting…`.

## The order of play revealed (`order-of-play`)

### Job

Combat begins: the host has revealed the round's order. The player reads who acts in what place, on the field and
in the order row, before the first action plays.

- **Filled action**: Continue, in the dock's card. Order, each entry of the order row and the row's two arrows are
  quiet.

### Words

- **Order**: the round and its phase in the bar; the order row, first place first, between its arrows with a mouse
  while it overflows; the places on the field; the dock's card: `TURN ORDER`, `Round 1`, the two teams' tempos, Continue.
- **Budget**: 100 words at 320 px (93 in the film of `97aea83`, its tie clamped away; 95 asked at UX11, 112
  before), 110 at 390 (107; 109 at UX11, 114 before). At 390 the side line keeps its tempo and initiative, so 105
  was short. The word INIT goes (6 words), and under 360 px the order row's side line keeps the side alone. The
  dock's card keeps its words, and at 320 shows the four of the tie it lost: hence 100. "Tie settled at random"
  stays ("Ties broken by d20" before ADR 0208), the rule behind it is the rulebook's (`/rules`), which Order opens.

The dock's card's line (`#reading-detail`) says **the tie first** (#1305). Since ADR 0208 it is the only place on
this screen that says a tie was drawn for, and the counts after it are on the field's plaques (`4 Precision`) and
in the order row too, so the counts may clamp and the tie never does. The words are the same at every width; only
the lines differ.

| Width | With a tie | Without |
| --- | --- | --- |
| 320 | `Tie settled at random · Your team: 3 Precision · Opponent: 1 Instinct · 2 Precision`, on four lines | `Your team: 3 Precision · Opponent: 1 Instinct · 2 Precision`, on three |
| 390 | The same words, on three lines | The same words, on two |

- **Lines**: the turn order's card (`#playback-pacing[data-kind="order"]`) clamps its line at four lines on a phone
  (under 620 px), the other cards keeping theirs (two at 568 tall, three on a tall phone). At 320 by 568 four lines
  at 11 px fit the card beside Continue (its eyebrow, its title and four lines are about 105 px of its 118). The
  longest order, one of each tempo on both teams with a tie, may still clamp its last count at 320: the tie, first,
  stays whole.
- **Not chosen**: shorter counts at 320 (`You: 3 Precision`) make the words depend on the width for a few letters; a
  third line alone did not hold the tie at the end of the longest order.

### Pictures

None: the field is the canvas, the battle craft's. The frame draws icons of `table/icons.js`, not pictures.

### States

- **First paint**: the bar with `—`, the order row's `Waiting for a board`, and over the field the loading card
  (Opening the battle, above), until the board stands; the dock's `Connecting…`, or `Opening the game…` from the lobby once the
  script runs (UX9).
- **Empty**: before both teams pick their tempos, the order row says `Set once both teams have picked their tempos`.
- **Loaded**: the order as the host revealed it, the dock's card and Continue. With a mouse, an overflowing row shows
  its arrows, the one at the row's end muted and disabled; a row that fits, or a touch screen, shows none.
- **Waiting**: after Continue, nothing is sent: the card leaves and the first action plays.
- **Error**: a host error reads in the dock's alert (`#match-error`), Continue stays.
- **Offline**: `#connection` says the link is lost and the field dims, as today; the order stays as last read.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The press | Continue or an entry pressed | `transform`, `opacity` | [Answer within 100 ms](../ux-craft.md#answer-within-100-ms) | `--motion-fast`, `--motion-standard` |
| The places arrive | The host's order reaches the board | `transform`, `opacity` | [State on the screen, not in memory](../ux-craft.md#state-on-the-screen-not-in-memory) | `--motion-normal`, `--motion-enter` |
| The entry lit | An entry pressed lights its creature (`#order-why` opens) | `opacity` | [Details on a tap](../ux-craft.md#details-on-a-tap) | `--motion-fast`, `--motion-standard` |

An arrow's step scrolls the row, smoothly in the browser. It is not a beat: it moves no `transform` and carries no token.
Under less motion it jumps.

### Less motion

| Beat | Form |
| --- | --- |
| The press | A change of shade, no sink. |
| The places arrive | A fade, no travel. |
| The entry lit | A fade. |

### Accessibility

- **Focus**: Continue, as today, when no window is open.
- **Names**: each entry speaks its name and side first, then its place, tempo and initiative; Order says `Order`;
  the arrows say `Earlier in the order` and `Later in the order`.
- **Announced**: the round's order once, in the dock's polite region.
- **Targets**: 44 px, the arrows too ([Target size](../ux-craft.md#target-size)). axe's `target-size` (2 at 320) goes
  with the bar's overlap.

### Cost

- **Bytes**: no picture; the icons are inline drawings of a few hundred bytes.
- **Largest paint**: the canvas, the battle's; not measured for this brief.
- **Shift**: 0.03 summed at 320 by this screen, 0.01 at 390 (0.16 and 0.04 before UX11). The order row, the
  dock's card and the captions keep their height; under 0.1, held.

### Left

- The side line under 360 px drops the tempo and the initiative: a choice for the owner.
- The tie said first in the turn order's card, and the card taking four lines on a phone (#1305): the
  brief's recommendation. The owner may prefer it last, as before, with the shorter counts at 320; then the longest order
  still loses its tie at 320 by 568.

## An action read (`result-read`)

### Job

An opponent's creature has acted. The player reads who acted, on whom, and what it did, then moves on. This is the
stage's exchange, and the screen its film pauses on.

- **Filled action**: Next (OK on the last result), from the `resolved` emit; quiet and `aria-disabled` before it.

### Words

- **Order**: the acting entry of the order row and its caption's `ACTING`; the target's caption; the dock's card:
  `OPPONENT'S ACTION · 1 MORE`, `Creature 5 · Strike`, the chip `−3 Creature 1`, Next.
- **Budget**: 78 words at 320 px (71 today, 93 before), 88 at 390 (87; 97 before). The card's words are the host's
  reading, unchanged.

### Pictures

None: the blow is the canvas's.

### States

- **First paint**: not reached: the screen follows a board.
- **Empty**: no result to read: the dock returns to the command or the wait.
- **Loaded**: the card, the outcome chips from `impact`, Next.
- **Waiting**: during `windup` the chips' room is held and Next is quiet; after Next, the next result's windup.
- **Error**: a result the page cannot draw reads as its text (`#result-text`), as today.
- **Offline**: the queue plays what it holds; `#connection` says the link is lost.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The actor marked | The queue enters `windup` | `opacity` | [State on the screen, not in memory](../ux-craft.md#state-on-the-screen-not-in-memory) | `--motion-fast`, `--motion-standard` |
| The outcome shown | The queue enters `impact` | `transform`, `opacity` | [Juice the frequent actions](../ux-craft.md#juice-the-frequent-actions) | `--motion-normal`, `--motion-enter` |
| The health that changes | The queue enters `impact`, the same emit | `transform`, `opacity` | [A purpose for each](../ux-craft.md#a-purpose-for-each) | `--motion-slow`, `--motion-enter` |
| Next offered | The queue enters `resolved` | `opacity` | [The turn's end always in view](../ux-craft.md#the-turns-end-always-in-view) | `--motion-fast`, `--motion-standard` |
| The press | Next pressed | `transform`, `opacity` | [Answer within 100 ms](../ux-craft.md#answer-within-100-ms) | `--motion-fast`, `--motion-standard` |

The health that changes is the kit's `.motion-number` on the number, and the bar's fill drawn by a `scale` of its
width, never a `width` that moves.

### Less motion

| Beat | Form |
| --- | --- |
| The actor marked | The mark set at once. |
| The outcome shown | A fade, no travel. |
| The health that changes | The number's fade, the fill set at once. |
| Next offered | A change of shade. |
| The press | A change of shade, no sink. |

### Accessibility

- **Focus**: Next, once usable, when the focus has nowhere else to be (as today).
- **Names**: the card is named by its words; the chips speak "3 damage to Creature 1".
- **Announced**: the summary once, on `impact`, in `#playback-announcement`.
- **Targets**: 44 px; Next is 72 by 44 at the least.

### Cost

- **Bytes**: none.
- **Largest paint**: not this screen's.
- **Shift**: 0.03 summed at 320, 0.01 at 390 (0.16 and 0.04 before); the chips' room is held during the windup,
  so their arrival moves nothing (the strip agrees).

### Left

- A slower speed than 0.5× is the battle's matter.

## Choosing a spell, the frame around it (`spell-choice`)

### Job

The player's creature's place has come; the spellbook is docked under the field. The frame says whose place it
is and keeps the field readable above the sheet.

- **Filled action**: none in the frame: the sheet's own is UX12's.

### Words

- **Order**: the bar; the order row with the actor's entry first in view, its arrows at the ends, with a mouse; the
  docked captions; the sheet.
- **Budget**: 125 words at 320 px (118 today, 149 before), 135 at 390 (132; 151 before). Docked captions drop
  initiative and energy (18 words); the sheet's words are UX12's.

### Pictures

None: the field is the canvas.

### States

- **First paint**: not reached.
- **Empty**: not reachable: the sheet opens on the host's question.
- **Loaded**: the docked captions, name and health, the actor's tag `ACTING`.
- **Waiting**: after a spell is chosen, the targets screen.
- **Error**: the sheet's alert, UX12's.
- **Offline**: `#connection`; the field dims as today.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The captions compact | The sheet docks | `opacity` | [State on the screen, not in memory](../ux-craft.md#state-on-the-screen-not-in-memory) | `--motion-fast`, `--motion-standard` |

### Less motion

| Beat | Form |
| --- | --- |
| The captions compact | Set at once. |

### Accessibility

- **Focus**: the sheet's, UX12's.
- **Names**: a docked caption still speaks its initiative and energy in unseen text.
- **Announced**: nothing new from the frame.
- **Targets**: each caption 44 px tall at the least; the bar as above.

### Cost

- **Bytes**: none.
- **Largest paint**: not this screen's.
- **Shift**: docking is a press's answer; the captions' compact height is fixed so the field does not move twice.

### Left

- Energy leaves the docked captions: a choice for the owner.

## Choosing targets on the field (`targets`)

### Job

The player has a spell in hand and chooses its target on the field. The dock says the spell, its cost, the
estimate once a target is chosen, and confirms.

- **Filled action**: Confirm cast, filled once the host's legal targets are met; quiet and `aria-disabled` before,
  with `Choose 1 target`. Spells and `close` (cancel) are quiet.

### Words

- **Order**: the legal creatures' `+ Target`; the dock: `Creature 2 · Brace` with its cost, the line, the
  estimate, Confirm cast. From 620 px the estimate, titled `Brace`, stands beside the heading, and the heading says
  `Creature 2` alone (M4): the spell is said once on the row. A phone stacks them and keeps both.
- **Budget**: 92 words at 320 px (now 109, was 112 before #1429 and #1436, both walked on `f6c841f` in one session);
  110 at 390 (now 125, was 128). The dock's words below are not built yet (**Left**); the earlier drop came from the
  frame.
- **The tag**: (#1436) a legal creature's tag is `+ Target`, and stays `+ Target` once a single-target spell has its
  pick: pressing another creature moves the pick there, which the gold pill on the picked one shows. Before
  #1436 `+ Select target` and `+ Change target` were cut at 320 in DejaVu Sans (111 px
  needed, 103 available); `+ Target` is about 66 px with the tag's padding there (0 6px, kept under 620 px). `✓ Selected` and `+ Stunned` stay. The spoken label keeps its sentence: `Select a target`, and
  `Change the target` for the second case. The words go through `table/terms.js` and a row of
  `docs/domain/player-terminology.md`. Both cases use one word, by choice: `+ Retarget` (about 86
  px) would also fit, but one press should not need two words. Held sideways under 620 px the tag is not drawn (#1418).

```text
Creature 2 · Brace        ⚡1 → 1 left
Choose a target to see its estimate.
An estimate: a critical can change the result.
[Spells]  [Confirm cast]  [×]
Choose 1 target
```

Today "Select a legal target to preview its effects. Estimate before caps and stacking. Rolls can change outcomes;
History records the actual result." (22 words) and the repeated `Brace` and `0 selected · choose 1`. What caps and
stacking are is the rulebook's.

### Pictures

None: the field is the canvas.

### States

- **First paint**: not reached.
- **Empty**: a spell with no legal target says so in the line, as the host says; Spells is the way back.
- **Loaded**: the tags, the line, the estimate from `#combat-preview` once a target is chosen.
- **Held sideways, 568 by 320**: (#1429, #1459) a caption is 52 px wide. Its badges (initiative, defense above zero,
  an icon per condition) must fit inside it on one row. In this frame (the
  `(orientation: landscape) and (max-height: 500px) and (max-width: 619px)` block of `table/battle.css`) the chips
  lose their frames on every screen, not only while targets are chosen (#1459; #1429 built them for `targets` alone):
  no border, no background, no padding, no gap between mark and number, letter-spacing 0, the numbers at the 11 px
  floor in the regular weight (a bold `12` is 15.3 px in DejaVu Sans, a regular one 14), a shadow under them for the
  painting behind; the marks 7 px (11 upright); a condition's icon 8 px without its disc (17 upright); one row, 1 px
  between them. Initiative 12, defense 13 and a stun come to about 52 px: 7 + 14, 1, 7 + 14, 1, 8. Bold, or marks of
  8 px and a star of 10, is about 56, past the caption. The mark's colour and shape still tell initiative from
  defense. Two kinds of condition or more stand two to a column (`grid-template-rows: 7px 7px`), each icon 7 px, a
  column as wide as one icon: initiative 12, defense 13 and two conditions come to about 51 px (7 + 14, 1, 7 + 14,
  1, 7). One rule on every screen, chosen over a rule for `targets` alone, so a chip does not change its look from
  one screen to the next (the design review on #1451). Before #1429 the back row and the flank ran about 24 px past
  each side of the caption, and the front creatures wrapped to three rows (63 px) and lifted their names.
  `studio/browser/battle-targets.spec.js` holds it in DejaVu Sans, each badge inside its caption, on one row, and
  clear of a neighbour's name, stats and badges: the stunned case (initiative 12, defense 13, a stun on every
  creature) while targets are chosen, and a defense with two conditions (a stun and a bleed) on targets and outside
  them, as on `second-round`. A front creature's badge row (`data-front`: Creature 1 and Creature 4) keeps 8 px
  more above it, a margin of 10 px in place of 2, so its name stands about where two rows of chips held it and clear
  of the flank's health and energy (#1459; `battle-playback.spec.js` holds the round's end). A three-digit initiative (`104`; the content's base is 5, so it is a stress case) is
  about 58 px: it is held to one row inside the field and clear of every neighbour, not inside the caption. On the
  568 film (the walk of the pass on #1459, below) no stun and no second condition shows: those cases are the spec's.
- **Waiting**: after Confirm cast, the control says `Casting…` and `aria-busy` until the host's stream confirms.
- **Error**: `#combat-error` in the dock, the choice kept.
- **Offline**: Confirm cast waits, `#connection` says why.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The target chosen | A creature pressed | `transform`, `opacity` | [Juice the frequent actions](../ux-craft.md#juice-the-frequent-actions) | `--motion-fast`, `--motion-standard` |
| The estimate shown | The host's estimate for the target | `opacity` | [Clarity over cool](../ux-craft.md#clarity-over-cool) | `--motion-normal`, `--motion-enter` |
| The press | Confirm cast pressed | `transform`, `opacity` | [Answer within 100 ms](../ux-craft.md#answer-within-100-ms) | `--motion-fast`, `--motion-standard` |

### Less motion

| Beat | Form |
| --- | --- |
| The target chosen | A change of shade. |
| The estimate shown | A fade. |
| The press | A change of shade, no sink. |

### Accessibility

- **Focus**: stays on the creature pressed; Confirm cast next in order.
- **Names**: a legal creature's spoken name ends with "Select a target." ("Change the target." once a single
  target is picked); cancel is "Cancel action". From 620 px the
  heading shows the caster alone and still speaks the spell, which the estimate shows as its title.
- **Announced**: `#combat-selection` says the choice, politely.
- **Targets**: 44 px.

### Cost

- **Bytes**: none.
- **Largest paint**: not this screen's.
- **Shift**: the estimate's room is held, two lines.

### Left

- The dock's line and estimate below, the repeated `Brace` on a phone and `0 selected · choose 1`, are not built: a
  later pass, with the sheets' words (UX12).
- **A three-digit initiative at 568**: about 58 px, past its 52 px caption. It stays on one row, inside the field
  and on no neighbour (the spec), but it runs past its caption's sides. The content's base is 5, so no match of
  today reaches it; if one does, the owner may prefer a smaller rule for that number than a caption that spills.
  Three kinds of condition or more take a second column: 8 px more, so about 59 px with a two-digit initiative
  (about 66 with a three-digit one). Read in the CSS, not measured. Followed in #1461.
- **Numbers on the painting**: without their chips' ground the numbers stand on the art with a shadow, and the 7 px
  marks take the same shadow as a filter, `drop-shadow(0 1px 1px #050b0d)` (they are drawings, which `text-shadow`
  does not reach: on the first film they melted into the lit streak under Creature 2 and Creature 5 on `upkeep` and
  `order-of-play` at 568, the critique of #1459). No contrast is measured: whether they read on the field's
  brightest painting is to be judged on a phone (#1461).

## A new round, the frame around it (`second-round`)

### Job

Round 1 ends, Round 2 begins and the tempo sheet docks. The bar says what the round's end ended, then the new
round's number, what its start gave while its receipt is read, then the phase; the field stays readable over the
sheet. The round's start is filmed on `upkeep` (round 1, the receipt's window over the frame); the round's end is
filmed on [`round-end`](#a-rounds-end-read-round-end) (#1308), at round 3's end, the first this walk reads.
Since F3 the frame also says when the next mutation round comes: round 2 is the round before one, so the bar
counts down to it from 760 px and the round button's name says it at every width; the round's start receipt says it
on a phone (filmed on `upkeep` for round 1, a mutation round); a new mutation round is announced.

- **Filled action**: none in the frame: Confirm tempos is the sheet's, UX12's, and its foot stays in view.

### Words

- **Order**: the bar's `02` and `Command`; the order row's empty line; the docked captions; the sheet.
- **Budget**: 110 words at 320 px (104 in the film of `97aea83`; 114 at UX11, 133 before), 115 at 390 (114; 116,
  135 before): the `TEMPO ?` tags that stay make the difference. The `NEW ROUND` toast is not drawn under 620 px
  (#1000): it covered the upper captions. The bar's small word stays one word under 760 px (`START`, `END`), as
  `COMMAND` and `UPKEEP` were one, and two from 760 (`ROUND START`, `ROUND END`); this screen, at `COMMAND`, does not
  change. `upkeep`'s measure counts its window alone (11 words), so the bar's word there is read on the sheet.

The small word under the round's number (`#round-phase`), in capitals as `COMMAND` is. The number above it is the
round's (`01`), so the word never repeats "Round" under 760 px. At a round's start and end it names the moment alone:
what the start gave and what the end ended is said once, by the round's start receipt, the reading card and the
plaques, never again in the bar (the owner, 2026-11-30, after F5 found it said three times at 1280 px).

| The moment | Under 760 px (320, 390) | From 760 px |
| --- | --- | --- |
| Round start | `START` | `ROUND START` |
| Round end | `END` | `ROUND END` |
| Then | the next round's number over `COMMAND`, when the host's board reaches it | the same |

- **Room**: under 760 px the cell neither widens nor wraps: `START` and `END` are narrower than `COMMAND` at 11 px,
  so the opponent and the tools do not move (#999) and the bar keeps its 44 px. From 760 px the cell holds the
  width of the widest word it says (`COMMAND · MUTATION NEXT ROUND`, F3), so the round's start and end move nothing.
- **Before 2026-11-30**: the bar said the count (`+2` behind the energy drawing, `2 ENDED`; `+2 ENERGY EACH`,
  `2 CONDITIONS ENDED` from 760 px), as F2 built it: the same words as the receipt beside it.

**The mutation round, announced (F3).** The page reads two facts from the host. `now`: the board's
`nextEvolutionRound` is the board's round. `soon`: it is the board's round plus one. "Revealed" is the board's step
past Evolution on a mutation round, where `board.subPhase` is neither `Evolution` nor a step of the round's start.
From then on "the next one" is `followingEvolutionRound`. None of these is shown while the table waits for players, in a replay,
or once the match is over. The numbers below are round 2 and 3 of the walk's rule set (an interval of 2); every number
is a served one.

| Where, and when | Under 760 px (320, 390) | From 760 px | Accessible name or status |
| --- | --- | --- | --- |
| The bar's small word (`#round-phase`), the round before a mutation round (`soon`), while it names a phase | `COMMAND`, `COMBAT`: unchanged, the countdown not drawn | `COMMAND · MUTATION NEXT ROUND`, `COMBAT · MUTATION NEXT ROUND` | The round button (`#recap-open`), at every width: "Round 02 Command, mutation next round, where you are"; from 760 px its visible words, "Round 02 Command · Mutation next round, where you are" |
| The bar's small word, the round before, at its start and its end | The start's and the end's words above, unchanged | The same | Unchanged: the receipt and the reading card say the moment |
| The bar's small word, a mutation round and every other round | The phase word, unchanged | The same | Unchanged |
| The new round's announcement (`#round-toast`), a mutation round (`now`, when the board reaches it) | Not drawn under 620 px (#1000); from 620 px as the next column | From 620 px, not 760: eyebrow `MUTATION ROUND` in place of `NEW ROUND`, over `Round 3` | Its status: "Round 3, mutation round" (the eyebrow hidden from it, the rest in unseen text after the number) |
| The new round's announcement, any other round | Not drawn under 620 px | From 620 px: `NEW ROUND` over `Round 2`, unchanged | "Round 2", unchanged |
| The round's start receipt (`#upkeep-dialog`), a line under `#upkeep-intro`, on a mutation round | `This is a mutation round.` | The same | Part of the sheet's description (`aria-describedby` names both lines) |
| The round's start receipt, the round before one | `Next round is a mutation round.` | The same | The same |
| The round's start receipt, any other round | No line | No line | Nothing |
| Help's next line (`#help-next`), a mutation round before its picks are revealed | `This is a mutation round.` (was "Mutation opportunity this round.") | The same | Read in the window |
| Help's next line, a mutation round after its picks are revealed, and every other round | `Next mutation round: 5.` (was "Next mutation opportunity: round 5.") | The same | Read in the window |
| Help's next line, no mutation round left before the match's last round | `No more mutation rounds.` (was nothing) | The same | Read in the window |

- **Room**: under 760 px the cell holds `COMMAND` and nothing more (#999); `MUTATION NEXT ROUND` at 11 px is about
  three times its width, and the bar at 390 still holds History. From 760 px the cell's held width becomes that of
  `COMMAND · MUTATION NEXT ROUND`, the widest it says, in place of the longest word the end said then (`00 CONDITIONS ENDED`), so the countdown moves
  nothing as it comes and goes. My reckoning: about 240 px at 11 px with the bar's letter spacing, and a bar of 760
  px holds the round, the opponent and five tools of 44 px beside it. F5's film at 1280 px shows it.
- **On a phone**: the countdown is read at the round's start, in the receipt every live round opens with before its
  first choice (filmed on `upkeep`; it opens before the Mutation Tree, `canAuto` in `battle/src/live.ts`), and in
  Help's next line, one tap away all round; it is heard in the round button's name. A receipt shows its line only
  when its round is the board's round.
- **The receipt's words**: a sentence, since the receipt speaks in sentences (`+2 energy each · 6 creatures` is
  its summary, not a label); the bar's `MUTATION NEXT ROUND` keeps the plan's words, in capitals as `COMMAND` is.
  `Next round is a mutation round.` rather than `Round 3 is a mutation round.`: the receipt's title already names
  round 2, and two round numbers in two lines ask the player to subtract.
- **The words budget**: this screen does not move under 760 px: the countdown is in the name, not in sight (104
  and 114 words in the film). `upkeep` grows by one line: 16 words on a mutation round and 17 on the round before
  (11 in the film). `phase-tip` (Help) says `This is a mutation round.` in place of "Mutation opportunity this
  round." at 390, one word more (80 in the film).

### Pictures

None: the field is the canvas.

### States

- **First paint**: not reached.
- **Empty**: the order row's `Set once both teams have picked their tempos`. A round's start or end with nothing
  recorded says `START` or `END` (from 760 px `ROUND START`, `ROUND END`), never an empty cell.
- **Loaded**: docked captions, the tag on the creature in hand; the bar at `COMMAND`. Before it, while the end's
  reading plays, the bar's word is the end's (`END`); while the start's receipt is read, the start's (`START`), and
  the receipt says `Next round is a mutation round.` (F3). From 760 px the bar reads `COMMAND · MUTATION NEXT ROUND`
  (read in the code, not seen). Past the last mutation round the bar says no countdown and Help `No more mutation
  rounds.`
- **Held sideways, 568 by 320**: (#1459) the badges are the frameless chips of `targets` (**States** under
  `targets`): numbers at 11 px in the regular weight with a shadow, 7 px marks, a condition's icon 8 px without its
  disc, one row, 1 px apart; two kinds of condition or more two to a column of 7 px icons. On the film Creature 1's
  defense `4` and its condition stand on one row under its name; as a front creature its badge row keeps 8 px more
  above it (**States** under `targets`), so the name stands where it stood before the pass on #1459, just under `CHOOSING TEMPO`, on no
  other caption. The same chips show on `upkeep`, `result-read`, `order-of-play` and
  `round-end` at 568.
- **Waiting**: after Confirm tempos, the wait for the opponent's tempos, said in the dock. Before both players are
  seated the bar says `WAITING`, as today.
- **Error**: the sheet's alert, UX12's.
- **Offline**: `#connection`; the field dims.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The round's number | The host's board reaches a new round | `transform`, `opacity` | [A purpose for each](../ux-craft.md#a-purpose-for-each) | `--motion-slow`, `--motion-enter` |

The small word's change at a round's start and end is no beat: it is set at once, when the start's receipt or the
end's reading begins and when the board reaches the next phase. The plaques on the field and the dock's card are
where the moment moves.

F3 adds no beat. The countdown is set at once with the phase word, the receipt's line stands in the sheet as it
docks, and the toast keeps its own keyframes from 620 px (as [A part that arrives by itself](../ux-craft.md#a-part-that-arrives-by-itself)
records), only its eyebrow's word changing.

### Less motion

| Beat | Form |
| --- | --- |
| The round's number | A fade of the number. |

### Accessibility

- **Focus**: the sheet's, UX12's.
- **Names**: the round button speaks "Round 2, Command". It speaks its visible words first, then in unseen text
  what a short form leaves out. At a round's start and end the word is the moment alone and adds nothing
  ("Round 01 Start, where you are", "Round 03 End, where you are"): the count is the receipt's and the card's (the
  owner, 2026-11-30). On the round before a mutation round
  (F3) it adds ", mutation next round" after the phase: "Round 02 Command, mutation next round, where you are".
- **Announced**: "Round 2", once, in `#round-toast`'s status; on a mutation round "Round 3, mutation round" (F3),
  at every width, since the status is spoken where the toast is not drawn.
- **Targets**: 44 px; Settings pressable at 320 (built: the walk presses it).

### Cost

- **Bytes**: none.
- **Largest paint**: not this screen's.
- **Shift**: 0.07 summed at 320 by this screen (0 before the round's end), 0.06 at 390 (0.01); 0.25 and 0.30 after
  UX11, 0.47 and 0.44 before (#999, under the journey's **Left**). The film of `5608255` reads 0.05 at 320 and 0.03
  at 390. F3 moves nothing: under 760 px the cell is unchanged, from 760 px it holds the countdown's width all match
  long, and the receipt's line is in the sheet when it docks.

### Left

- The toast drawn on a wide screen only: built (#1000).
- The badges at 568: built (#1459), one row inside the caption (**States**). Still open, with `targets`: a three-digit
  initiative past its caption, and whether the numbers and their 7 px marks read on the brightest painting without
  their chips' ground (**Left** under `targets`).
- The bar's word at a round's start and end: settled by the owner on 2026-11-30, the moment alone (`START`, `END`;
  `ROUND START`, `ROUND END`), so what follows is the history of the choice. Short forms under 760 px rather than a wider cell or a
  second line: a wider cell moves the opponent and the tools twice a round (#999), and at 390 the bar still holds
  History, so its slack is small; a second line does not fit the bar's 44 px under the number at 11 px. The start's `+2` drawn with the
  `energy` drawing rather than `+2 EN`, the brief's recommendation; `+2 EN` is the plaques' text form and fits too,
  if the owner prefers a word to a drawing. `2 ENDED` leaves the noun to the dock's card beside it ("Round end",
  "2 conditions ended") and to the button's name.
- The end is filmed by no screen of the walk: the walk gains a screen at a round's end, or a strip of the end's
  reading (`--strip`), in the pass that builds this. Until then the end's words are read in the code, not seen.
- From 760 px the cell holds `00 CONDITIONS ENDED`'s width all match long, a gap beside `COMMAND`: chosen over a
  bar that moves twice a round. The owner may prefer the short forms at every width.
- **F3, the countdown on a phone. Recommended**: not in the bar under 760 px; read in the round's start receipt
  (`Next round is a mutation round.`) and Help's next line, heard in the round button's name. Refused: a short form
  in the cell (`MUT. NEXT`, an abbreviation nobody is taught, as `EN` was refused); the countdown in place of
  `COMMAND` (the phase lost while the player decides); a mark on the round button (the set has no mutation drawing,
  and the gold pin already means "open the recap"); a second line under the phase (the bar's 44 px do not hold it at
  11 px). The cost: on a phone the countdown is seen once, at the round's start, and not while the tempo sheet is
  read (`second-round` shows no word of it).
- **F3, the countdown from 760 px. Recommended**: beside the phase, `COMMAND · MUTATION NEXT ROUND`, its width held
  all match long. The owner may prefer no countdown in the bar at any width, the receipt and Help alone: one form for
  every screen.
- **F3, the announcement. Recommended**: the toast's eyebrow says `MUTATION ROUND` over `Round 3` from 620 px, and
  the round's start receipt says `This is a mutation round.` at every width; the toast stays undrawn on a phone
  (#1000). Refused: drawing the toast on a phone for a mutation round only (it covered the upper captions).
- **F3, not filmed**: the round's start receipt of round 2 (`Next round is a mutation round.`), the toast, every
  form from 760 px, and the round past the last mutation round are read in the code; `battle-mutations.spec.js` and
  `battle-growth.spec.js` hold the strings. The `lessons` walk films lesson 3, where the same lines show if its rule
  set makes the round a mutation round.
- **F3, a word added**: `docs/domain/player-terminology.md` names the **mutation round** (French **round de
  mutation**), the round whose Command opens with the Evolution step (`NextEvolutionRound`), and
  `table/terminology.test.js` refuses "mutation opportunity" and "evolution round".

## A round's end read (`round-end`)

### Job

A round ends and its end is read before the next round begins: the bar says what ended, the dock's card says the
moment and waits for Next, and the plaques on the field say which condition ended on whom. The walk films it at round
3's end, the first that has something to say: a condition laid in round 1 counts its rounds from round 2 (#1308).
The words are briefed under [`second-round`](#a-new-round-the-frame-around-it-second-round); this screen is where
they are seen.

- **Filled action**: Next, in the dock's card. Skip all beside it is quiet.

### Words

- **Order**: the bar's `03` over `END`; the order row, every place played; the plaques (`Def+ off`, #1396);
  the dock's card: `ROUND SUMMARY · 1 MORE`, `Round end`, `2 conditions ended`.
- **Budget**: 79 words at 320 px and 95 at 390, as filmed on 2026-11-28; nothing is added here. M1's film of
  2026-12-01 (the walk without the network away, #1337): 78 words at 320 px, 94 at 390 and 102 at 1280.

### Pictures

None: the field is the canvas.

### States

- **First paint**: not reached.
- **Empty**: a round's end with nothing to say is not read: the page passes to the next round's start.
- **Loaded**: as filmed: the short form in the bar under 760 px, the card and the plaques.
- **Waiting**: the card waits for Next at the pace a new game starts with (Step).
- **Error**: none of its own.
- **Offline**: `#connection`; the field dims.

### Motion

None of its own: the bar's word is set at once (`second-round`, **Motion**); the plaques are the field's (a shift inside the field is set, not played).

### Less motion

None: there is no beat of the frame's to reduce.

### Accessibility

- **Focus**: stays where it was; Next is reached in the dock.
- **Names**: the round button speaks "Round 03 End, where you are"; the card says "2 conditions ended".
- **Announced**: the reading's summary, once, in `#playback-announcement`.
- **Targets**: 44 px (0 under, of 22 at 320 and 23 at 390, on 2026-11-28). In M1's five walks one target is
  under 44 px at both widths (1 of 22, 1 of 23), every time. At 1280 none of 25 is under. The measures now name what
  they count (#1352): it was the round's button, `03` over `END`, 30.8 px wide under 420 px, where the signed-in bar
  sets `ROUND` out of sight (#1276). It keeps 44 px each way since; the walk of 2026-12-03 reads 0 under at 320 and
  390, and `battle-density.spec.js` holds it at a round's end.

### Cost

- **Bytes**: none.
- **Largest paint**: not this screen's.
- **Shift**: 0.17 summed at 320 and 0.10 at 390 as the walk reaches it, two more rounds played since `second-round`
  (0.04 and 0.03 there in the same film, where the brief said 0.07 and 0.06). M1's walks measure a shift of 0.19 at
  320 and 0.11 at 390 (0.05 and 0.03 at `second-round`), and 0.31 at 1280 (0.10 at `second-round`).

### Left

- At 320 px a plaque over the leftmost creature of a row (`Defense Buff ends`) crossed the screen's left edge and was
  cut. M2 of [the match's frame after F6](../match-frame-follow-ups-plan.md) shifts it inside the field, 4 px clear
  (storyboard [A turnover's plaques](../storyboards/movement.md#a-turnovers-plaques)); `battle-playback.spec.js` reads it
  at 320, 390 and 1440 px. The walk has not filmed this screen again since.
- The `ux-designer` did not read this screen's sheet: the session wrote this section from the film.
- From 760 px the long form (`ROUND END`; `2 CONDITIONS ENDED` before 2026-11-30) is seen at 1280 px on `round-end` (F5); between 760 and 1279 px
  it is held by `battle-density.spec.js`, not filmed.
- **F6's words, filmed** (M1 of [the match's frame after F6](../match-frame-follow-ups-plan.md), 2026-12-01). The
  walk without the network away (#1337) was filmed at 320, 390 and 1280 px and read against `second-round`'s table.
  Each screen matches the table, and the bar names the moment and nothing more. The session read the film, not the
  `ux-designer`.
  - `upkeep`: `01` over `START` (`ROUND START` at 1280), beside the receipt `Round 1 · Start`,
    `+2 energy each · 6 creatures`, `This is a mutation round.`
  - `round-end`: `03` over `END` (`ROUND END` at 1280), beside the card `ROUND SUMMARY · 1 MORE`, `Round end`,
    `2 conditions ended`.
  - `second-round`: `02` over `COMMAND`. At 1280 also `COMMAND · MUTATION NEXT ROUND` and the toast `NEW ROUND`,
    `Round 2`, each filmed for the first time.
- Seen in the same film and left to their stages. At 320 the leftmost plaque (`Defense Buff ends`) still touched the
  screen's left edge (M2, since shifted inside). At 1280 both plaques sat over the back row, about 150 px above Creature 1, the creature
  whose conditions ended. M3 stands them on Creature 1's head. The session's walk at 1280 after M3 (not committed) shows
  them just over Creature 1.
- The one target under 44 px at 320 and 390 (**Accessibility** above), new since 2026-11-28, was the round's button:
  named and brought to 44 px (#1352).
