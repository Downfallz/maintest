# The match's windows

The brief of the match's windows, the pictures first. Stage P1 of [the pictures of the windows](../ux12-pictures-plan.md)
wrote its first five screens, and P6 adds two (`tempo-reference` and `order-revealed`, the screens of P7). UX12 of
[the pages' craft plan](../ux-craft-plan.md), as the owner scoped it on 2026-11-22, adds part A: the match's 18
windows as one family (how each enters, leaves and gives the focus back; Escape; Tab held in a modal window; the
11 px floor), with the screen `inspect`. UX12b adds the last two parts: a mutation followed back onto the field
(`mutation-followed`, new on the walk) and the result as a moment (`match-result`, a loss, and `match-won`, new on the
walk, a win), briefed below. What a phase asks and in what order is `docs/tabletop/battle-ux-parity-plan.md`'s; the
frame around a docked sheet is [the match's brief](match.md); inside the canvas is the battle craft's. Still a
proposal: the owner has not yet seen the journey's sheets.

Written from the walk `node scripts/ux/journey.mjs windows --out <folder>` on `main` at `74506ea` with this branch's
walk (`scripts/ux/journeys.mjs`, journey `windows`). Both contact sheets were read screen by screen, at 320 by 568
and 390 by 844, with their measures. The strip `history-window` films at both widths, and was not read for this
brief: how the journal enters and leaves is UX12's, not P1's. Under 360 px wide History leaves the bar (the owner's
choice, `table/battle.css`): at 320 the walk opens the journal from Help's window, as a player does. A screen's
name is its journey's: the `match` journey films the same Evolution sheet as `mutation-tree`; here it is
`mutation-pick`, and `mutation-tree` is the Mutation Tree window opened from it.

S11 of [the scene paintings' plan](../scene-paintings-plan.md) gives the Mutation Tree its heads and adds the
result, `match-result`, filmed as Walker concedes after the journal: the walk films eight screens. The Mutation Tree
and the result were read on its branch at 320 and 390, with their measures.

P6 walked the journey again on its branch, with P7 and P8 built (on `55731bb`), and read both sheets screen by
screen with their measures. At P6 the walk filmed seven screens: `mutation-pick`, `mutation-tree`, `tempo-reference`,
`spell-choice`, `spell-choice-foot`, `order-revealed`, `history`. The team's first creature plays at Instinct, so
`spell-choice` and `spell-choice-foot` are filmed at Instinct; the Precision state of the crit chip is read on
`order-revealed`, where Creature 2's spellbook is docked at Precision. P6's critique read this walk on the branch
against the same walk on `main` (P1 to P5 built), at 320 then 390. "P6's walk" below is the branch's film.

UX12 walked the journey on its branch from `main` at `6b831c3`, with the walk's new screen `inspect` and strip
`inspect-window`: `node scripts/ux/journey.mjs windows --out <folder>`, then `--strip inspect-window` and
`--strip history-window` into the same folder, and `node scripts/ux/journey.mjs match --strip settings-window`. The
sheets read are the journey's at 320 by 568 and 390 by 844 with their measures (two walks of the branch, which agree
on every screen but the summed shift), the match journey's at both widths for its windows (`upkeep`, `phase-tip`,
`settings`, `concede`, `match-result`, briefed in [the match's brief](match.md)), and the three strips before the
change, where each window is whole from the first frame. "UX12's walk" below is the branch's film. The strips after
the change are the critique's to read.

UX12b walked the journey on `main` at `e81ec0a` with the walk's three additions (`scripts/ux/journeys.mjs`, journey
`windows`): `node scripts/ux/journey.mjs windows --out <folder>`, then `--strip pick-confirmed` into the same folder.
The walk now films eleven screens. `mutation-followed` is the field once the team's last pick is confirmed and the
sheet has closed, the bot's picks in at once: the receipt "Mutations revealed" with See and Continue, a crest over each
creature that mutated. `match-result` is the loss (Walker concedes, round 2); `match-won` is a second game, against the
friend, who concedes when the first round asks: a win in round 1. The strip `pick-confirmed` presses the first
mutation offered and Confirm choice, picks left. Both sheets and the strip were read screen by screen and frame by
frame at 320 by 568 and 390 by 844, with their measures. At 390 the walk logged one block after `match-result`: it could
not press `#settings`. `match-won` was filmed after it, at both widths. "UX12b's walk" below is this film. No walk
films a match ended by a blow, nor the two results with their pictures hidden: they are read in the code, and held by
`studio/browser/battle-live.spec.js` (the result's screen, below).

F3 of `docs/tabletop/first-playtest-plan.md` ("A mutation round is announced") adds words to `mutation-pick`,
`mutation-tree` and `mutation-followed`. It is written from `node scripts/ux/journey.mjs windows --out <folder>` on
`main` at `5608255`, both sheets read at 320 by 568 and 390 by 844 with their measures. The frame's part (the bar, the
announcement, the round's start receipt, Help) is in [the match's brief](match.md). One name for it everywhere a
player reads: **mutation round**. The page reads the host's `nextEvolutionRound`, `followingEvolutionRound`,
`rules.evolutionInterval` and the offer's `remainingPicks`, and adds nothing to any of them.

F4 of `docs/tabletop/first-playtest-plan.md` ("One place to read a spell, where it is chosen", the owner's answer 3)
adds a spell's details in place. An (i) opens the full card without picking the spell: on every brief face of the
spell choice, and on the compact cards of the Tempo sheet's spell reference and of a mutation's preview. Written from
`node scripts/ux/journey.mjs windows --out <folder>` and `node scripts/ux/journey.mjs windows --width 1280 --out
<folder>` on `main` at `b359ddd`: the three sheets read screen by screen at 320 by 568, 390 by 844 and, new in this
stage, 1280 by 800 (a mouse, no touch), with their measures. The new screen is briefed below as "A spell's details";
the stage adds it to the walk as `spell-detail` (Pummel's (i) pressed on `spell-choice`, at the three widths), and
amends `spell-choice`, `tempo-reference` and `mutation-pick`. The walk films no mutation's preview (`mutation-pick` is
taken before a mutation is chosen): it is read in the code and held by the specs (the new screen's **Left**). The
critique's after-film (the same two commands on F4's branch) films the hover once, by chance and in a still: at
1280 the walk's mouse rests on a face, so `spell-choice` shows Strike's hover form and `spell-choice-foot` Pummel's. At 1280 the header's one target under 44 px, its 3 overlaps and axe's `label-content-name-mismatch` on
`mutation-pick`, `tempo-reference` and `spell-choice` are the header's, measured before any change: F5's, not this
stage's.

M7 of [the match's frame after F6](../match-frame-follow-ups-plan.md) read three films taken on its branch, from
`main` at `430fb88` (the branch changes only the walk's tools, no page). The commands:
`node scripts/ux/journey.mjs windows --out <folder>` (320 by 568 and 390 by 844), the same with `--width 1280`, and
`node scripts/ux/journey.mjs match windows --width 700` (700 by 900, touch), new in this stage. It read F3's items on
`mutation-pick`, `mutation-tree` and `mutation-followed` at 320 and 390, and `spell-detail` filmed again after F4's
critique, with `spell-choice` around it. At 700 it read every screen of both journeys: 620 to 759 px was held by
specs and filmed nowhere. No strip was taken. Each reading is a line starting **M7, read** under
that screen's **Left**; a `/` marks a line break.

The pictures counted on each screen (the same walk, read in the page, alike at both widths): the spellbook holds 4
spells (Strike, Pummel, Focus, Brace) and 4 portraits, 2 in view at its top at 390 and 4 at its foot; the pick 3
mutations (Brute, Warped, Predator) and no spell portrait on its compact cards; the Mutation Tree 24 mutations on
its board (21 with an `artwork`, the 3 capstones Apex, Archmage and Titan with a `portrait` only) and, in Brute's
detail, 2 spell portraits (Pummel, Brace); the journal 18 portraits drawn, 4 distinct spells (Strike, Shock, Brace,
Pummel), 3 in view; the Tempo sheet's spell reference 4 portraits (Strike, Pummel, Focus, Brace); the order at the
field's foot a portrait on each slot already played, of both teams (8 img on that screen, with the spellbook's 4).

What holds for every screen of the journey:

- The identity is settled: slate, bone and soot, gold for the one filled action, the cut corner. No shade and no
  face is added. A picture takes the kit's form (`table/picture.js`): an `<img>` with its width and height, sent at
  the size it is drawn, once and twice ([the right size and format](../ux-craft.md#the-right-size-and-format),
  ADR 0198), never scaled down from a larger file.
- The host decides; the page shows. Which spell a card is, which mutation leads to which form, what was cast:
  each picture is the one the served catalogue names (`data/presentation/spell-art.json` for a spell's `portrait`,
  `data/presentation/mutation-art.json` for a mutation's `artwork`). The page never chooses a painting. A capstone
  names a `portrait` and no `artwork`: it keeps its portrait.
- **A picture never carries a fact alone.** The spell's or the mutation's name stays written beside it; every
  picture's `alt` is empty, and every screen reads the same with the pictures hidden.
- **Every picture of a window is lazy**: the battle page's first bytes stay at 0 (`docs/art/page-budget.json`).
  A picture appears when it arrives, in a room already held by its `width` and `height`; no fade, no shimmer
  ([room held while it loads](../ux-craft.md#room-held-while-it-loads)). A picture that fails to load leaves no
  gap: beside a name it is not drawn (`.missing`, as the portraits do today).
- **The sizes**, as `docs/art/page-pictures.json` declares them for the page "table/battle" (P2): a spell's portrait drawn at
  40 px (files of 40 and 80) and at 24 px (files of 24 and 48); the page counts both widths (`phone`); a mutation's form drawn
  at 64 px (files of 64 and 128), 64 by 43 px since the paintings are 3:2 (P5 draws them whole. Cropping to a square
  would scale the 64 px file up.). The journal's 22 px becomes 24 px, so it is sent at its own size.
- **The owner's answer 1, and the decision after it** (2026-11-20, issue #1023): the form a mutation leads to is
  drawn at 64 px on each mutation of the pick, on each mutation of the Mutation Tree's board and in the tree's detail. A
  capstone keeps its portrait at 24 px. The board's forms make the tree's screen 192,598 B, against 5,232 B for
  the detail alone (below); the page's total does not change, since the detail could already show any of the 21
  forms.
- **The bytes**, measured by the session: every painting encoded with `scripts/ux/encode.py` and the declaration's
  encoding (quality 82, method 6) at the proposed widths, into a folder outside the repository (P2 commits the
  real files), and taken as a phone at density 2 takes them.

  | What | Files | Bytes |
  | --- | --- | --- |
  | A spell's portrait, one file | 24 px; 48 px; 40 px; 80 px | 228 to 522 (median 398); 568 to 1,254 (median 978); median 778; 1,136 to 2,700 (median 2,008) |
  | A mutation's form, one file | 64 px; 128 px | 2,364 to 3,696 (median 3,216); 6,104 to 11,220 (median 9,082) |
  | The 47 spell portraits | 48 px; 80 px | 44,882; 92,936 (today's battle total) |
  | The 21 forms | 64 px; 128 px | 64,784; 184,400 |
  | The battle page in all, every picture once at each width drawn | spells at 48 and 80 px, forms at 128 px | 322,218 (314.7 KiB) |

- **The page's budget** (the owner's answer 4: it rises to what P1 measures): the page "table/battle" in
  `docs/art/page-budget.json` goes from 98,304 B (96 KiB) in all to **327,680 B (320 KiB)**, first bytes 0. The
  margin over 322,218 B is 5,462 B, less than one more form at 128 px (6,104 B at the least).
- **If the budget is short**, the form leaves the Mutation Tree's detail and the pick's forms are drawn smaller.
  Dropping the detail's form alone saves nothing: the pick draws the same file. P2 measures the smaller size first.
  The spell portraits stay: 137,818 B for the three places they answer.
- **The screen's size decides a spell portrait's size**, never the window it is in: 24 px on a screen under 660 px
  tall (in portrait), 40 px on a taller one, where the card has the room; the journal's rows, 24 px everywhere.

**The windows' family** (UX12, part A). It holds for the 18 `<dialog>` of `table/battle.html` once, and each screen
below names only what differs. Two kinds:

- **A window** (15 of them: Settings, Concede, Help, History, the order, the Mutation Tree, the mutation's growth,
  the opponent, the reactions, the recap, the result, the match's report, the lesson's brief, the concept card, the
  inspection). It opens with `showModal()` and takes the kit's form of `table/identity.css` (block "2. A window
  enters"): it fades in over `--motion-normal` on `--motion-enter`, and under full motion rises the last 8 px; it
  leaves faster than it came, over `--motion-fast` on `--motion-exit`. Its backdrop fades with it. A browser without
  `transition-behavior: allow-discrete` opens and closes it at once
  ([A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Durations](../ux-craft.md#durations)).
- **A docked sheet** (3: the Command sheet `#planning-dialog`, the Combat sheet `#combat-dialog`, the upkeep
  `#upkeep-dialog`, each `.docked-sheet`). It is part of the frame: it fades in where it stands over
  `--motion-normal` on `--motion-enter`, with no travel, and leaves at once. A sheet that faded out would still stand
  over the field the player goes back to, to a player and to a test (UX4's **Left** in the plan).
- **Less motion**: the rise goes and the fade stays, for both kinds
  ([Less motion is not no motion](../ux-craft.md#less-motion-is-not-no-motion)). Nothing in a window moves by itself.
- **The focus** ([A window that holds the focus](../ux-craft.md#a-window-that-holds-the-focus)): it goes in on the
  window's `autofocus`, else its first control. In a modal window (the 15, and the upkeep) Tab and Shift+Tab go round
  its own controls (`battle/src/windows.ts`); the Command and Combat sheets are not modal, and the bar and the field
  stay in reach. Escape closes the top window; a window with a layer of its own (the inspection's zoomed portrait,
  the result's) closes that layer first; the Concede window does not close while its answer is awaited. On close,
  each window's own module gives the focus back to what opened it; when that is gone (its opener closed with it, as
  Help's History button does, or left the frame) the focus goes to the frame's control that reaches the window again,
  in the order `battle/src/live.ts` lists them (History's: History on the bar, then Help). A window opened from
  another gives the focus back inside the first, which stays open.
- **The floor**: no word in a window or a docked sheet under 11 px, written `.6875rem` so the reader's own size
  applies ([Readable text](../ux-craft.md#readable-text)); a label set in capitals keeps its size, and the match
  report's column heads lose their letter spacing under 620 px wide. Before the floor, the film showed text under 11 px in: Help's
  window (`phase-tip`) 9 px and 4 words, the match's report (`match-result`) 9 px and 20 words, the inspection 9.17 px
  and 4, the Mutation Tree 9.17 px and 2, the Tempo sheet 9.17 px and 12. Settings, Concede, the upkeep and the
  journal were at 11 px or more.
- **What it does not change**: no window's words, pictures, filled action or order. A window's words are its
  screen's; the screens below keep their budgets.

**Left**, across the journey (each screen's **Left** names its own):

- Settled by P2: the budget of 320 KiB holds the 322,218 B measured, the files derived; `budgetOf` counts each
  width a page draws a picture at on the phone (`phone`, [the pages' pictures](../page-pictures.md#declare-a-picture)),
  so a spell drawn at 24 and at 40 px counts 137,818 B, not 44,882 B.
- The spellbook in two columns (the owner, 2026-11-20) amends AU9's "full details" mode: its two screens below,
  built by P3 (2026-11-21).
- How each window enters, leaves and returns the focus is the family's (above), built by UX12's part A. The strips
  `history-window` and `inspect-window` (and the match's `settings-window`) are what the critique reads it on, frame
  by frame; how it feels at full speed no strip says.
- **A choice the owner may refuse**: a docked sheet leaves at once while a window fades out. A sheet still fading
  would stand over the field the player returns to. The cost is two ways of leaving in one match.
- **A choice the owner may refuse**: a docked sheet fades in without the 8 px rise, since the field above it
  resizes as it docks and a second movement would stack on the first.
- The Command and Combat sheets do not hold Tab: they are not modal, so a keyboard player reaches the field and the
  bar past their last control. Holding Tab there would cut off the targets on the field.
- UX12b's, briefed below: a mutation followed back onto the field (`mutation-followed`), and the result as a moment
  (`match-result`, `match-won`). The focus after a pick and after the result are the family's contract extended, not
  a second one: a window's focus still goes in, stays in and comes back as above.

## The pick (`mutation-pick`)

### Job

The Mutation phase of a round: the Evolution sheet is docked under the field, on the first creature that can
mutate. The player reads what each mutation offered makes of the creature, picks one, or passes. The new picture
answers "what will my creature become?" before the mutation's words. Since F3 its first line also answers the
friend's question, "did it happen by itself from a certain round?": how often a mutation round comes, and how many
picks the team has, where the player picks.

- **The (i)**: (F4) once a mutation is chosen, its preview (`battle/src/mutation-tree.ts`, `preview`) lists its spells
  as compact cards; each carries the (i) in its head as the Tempo sheet's reference cards do (that screen), named
  "Details of Pummel", opening the full card with the line `Learned from Brute`, the mutation previewed. It picks
  nothing and confirms nothing. The walk films the pick before a choice, so this screen's measures do not move
  (19 controls at 320, 24 at 390, 27 at 1280 on F4's film); `battle-mutations.spec.js` holds the (i) of the preview.
  Words: 57 at 320, 82 at 390, 98 at 1280 on F4's film; the (i) adds none.
- **Filled action**: none until a mutation is chosen, then Confirm choice, at the sheet's foot (filled 0 at both
  widths today: Confirm choice is drawn dim and disabled before a choice). Full mutation tree (today's label), Pass remaining
  picks, Inspect creature, Close and the recipients' tabs are quiet.

### Words

- **Order**: the sheet's title and the picks remaining; each mutation, its form, then its name and tags; the foot.
  The rule sentence comes last, under the mutations at 390 (it is above them today).
- **Budget**: 86 words at 390 px (75 in the film of `5608255`, 82 with F3), 58 at 320 by 568 (53 in that film, 57
  with F3).
- **On a short screen**: under 660 px tall the rule line (since F3 "3 creatures can mutate: choose which 2 mutate
  now.") and its link to the rulebook are hidden from sight and kept as the graph's description; the first line's
  short form says the schedule and the count (below).

**The first line (F3).** `#planning-help`, under the heading, holds the schedule and the team's picks, in two forms
the sheet's height picks (the 660 px of #1031, not a width): the full one from 660 px tall (390 by 844), the short
one under (320 by 568). The interval is the catalogue's `rules.evolutionInterval`; the count is the offer's
`remainingPicks`, which the host caps at the creatures that can take a pick, so a team of one reads `1 pick`, never
the rule set's 2. With no interval served, the schedule's part is left out and the count stands alone; with no offer,
`Team pick count unavailable`, as today.

| The moment | From 660 px tall | Under 660 px tall | Accessible |
| --- | --- | --- | --- |
| The sheet opens, nothing picked (2 left) | `A mutation round comes every 2 rounds. Your team has 2 picks, each for a different creature.` (was "2 team picks remaining") | `Mutation round every 2 rounds · 2 picks left` | The full form is the sheet's description, with the rule line, at both heights |
| The sheet opens, one pick to give (a team of one, or one creature with an offer) | `A mutation round comes every 2 rounds. Your team has 1 pick.` | `Mutation round every 2 rounds · 1 pick left` | The same |
| The next asking, a pick accepted (1 left) | `A mutation round comes every 2 rounds. 1 pick left.` (was "1 team pick remaining") | `Mutation round every 2 rounds · 1 pick left` | The same |
| A pick sent, before the host answers | `A mutation round comes every 2 rounds. Pick sent · 1 pick left.` (was "Pick sent · 1 team pick remaining") | `Pick sent · 1 pick left` | "Pick sent" is said in the picks line, as today |
| The last pick sent | `Pick sent.` (was "Pick sent · 0 team picks remaining"). No player reads it: the sheet closes on the last pick (`battle/src/planning.ts`, `render`), so the line is only what a host slow to close it would leave (#1314) | `Pick sent` | The same |
| A rule set of one round between two | `A mutation round comes every round.` | `Mutation round every round · 2 picks left` | The same |
| The last mutation round (the host names none after it, #1325) | `This is the last mutation round. Your team has 2 picks, each for a different creature.` | `Last mutation round · 2 picks left` | The same |

**The rule line** (`#planning-pick-rule`, from 660 px tall), so the pick says each thing once: the pips stay, drawn
and hidden from a screen reader; "3 creatures can mutate, 2 picks left: choose which 2 mutate now, one pick each."
becomes `3 creatures can mutate: choose which 2 mutate now.` (`1 creature`: `which one mutates now`), since the count
and "each for a different creature" are the first line's; "One pick per creature." goes, said by the first line. The
Rules link (`/rules#evolution`) follows the line whenever a pick is left, with or without its sentence.

- **The heading**: at 390 by 844 the film shows "Mutation Tree" wrapped onto two lines, its second line drawn over
  "2 team picks remaining" (`mutation-pick`, and the match's `mutation-tree`): the first line stands under the
  heading's last line, never under its glyphs. The measure's overlaps count controls only and read 0.
- **A person could disagree**: the sentence is the only place the screen says one pick goes to one creature; on a
  short screen the forms and the names come first.
- **The labels**: "Mutation tree" (today's label) becomes **Mutation Tree** in the sheet's title, and "Full mutation tree" (today's
  label) becomes **Full Mutation Tree** (`docs/domain/player-terminology.md`).
- **The pictures**: they add no word.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The form Brute leads to, on its face above its name. | 64 by 43 px | What will my creature become if I choose Brute? | `table/battle-art/evolutions/brute-base.webp`, the `artwork` of `tier:brute:v1` |
| The form Warped leads to, on its face. | 64 by 43 px | The same, for Warped. | `table/battle-art/evolutions/warped-base.webp` |
| The form Predator leads to, on its face. | 64 by 43 px | The same, for Predator. | `table/battle-art/evolutions/predator-base.webp` |

The form takes the place of the family's sigil on the face (the sigil drew the family; the form, the colour and
the name say it now), so the face grows by the form's height less the sigil's. A mutation offered later in the
match shows its own stage's form, as `mutation-art.json` names it. The compact spell cards of the offer in hand keep
their text only, as today.

### States

- **First paint**: not reached: the sheet opens after the page, on the host's question.
- **Empty**: "No mutation offered. Choose another creature or pass all remaining picks." (read in the code, not
  seen), and no form.
- **Loaded**: the three mutations with their forms, as filmed today without them; the first line in its full form at
  390 by 844 and its short form at 320 by 568 (F3).
- **Waiting**: after Confirm choice, "Pick sent" in the picks line (F3: `... Pick sent · 1 pick left.`, short
  `Pick sent · 1 pick left`), the forms unchanged (read in the code, not seen; the strip `pick-confirmed` films the
  next asking).
- **Error**: the sheet's alert, the forms unchanged (read in the code, not seen).
- **Offline**: `#connection` and the field dimmed, as today; a form not yet loaded stays an empty room the size of
  the form, the name below it.

### Motion

None of its own: a form appears in its held room when it arrives. The sheet docks by the family's form (the
opening: a fade where it stands); how a confirmed choice is followed back onto the field is
the brief of [A mutation followed back onto the field](#a-mutation-followed-back-onto-the-field-mutation-followed)
(UX12b), and so is a pick closed without a confirm.

### Less motion

None.

### Accessibility

- **Focus**: on the first mutation offered, as today (`battle/src/mutation-tree.ts`); then the next mutation, the
  sheet's tools, the foot.
- **Names**: each form's `alt` is empty: the mutation's button speaks its visible name first. axe finds 3
  `label-content-name-mismatch` at both widths: the buttons' `aria-label` ("Brute · Brute · Stage 1") does not
  begin with what they show ("Brute Pressure · Defense"). The name becomes the visible words, the stage after them.
  Done (#1087): the button has no `aria-label`; it speaks its name, then its family and Stage
  (written for the ear only), then the line it shows.
- **Announced**: nothing new: a picture that arrives says nothing. F3: the sheet's description (`aria-describedby`)
  names the first line's full form and the rule line, at both heights, so a short screen's reader hears "A mutation
  round comes every 2 rounds. Your team has 2 picks, each for a different creature." where the eye reads the short
  form; the short form is hidden from it while the full one is unseen.
- **Targets**: 24 controls at 390 and 19 at 320. A face with its form stays 44 px tall at the least. The walk
  counted one control under 44 px at 390: the rule sentence's Rules link, 28 px wide. A guest's header mark, the way
  back to the lobby, measured 36 by 38 px at both widths. Done (#1113): the rulebook's links and the header's mark
  are 44 px at the least, and `battle-mutations.spec.js` holds every control the pick leaves in reach to 44 px.

### Cost

- **Bytes**: 0 before any scroll of the page. Open, the window takes 21,104 B: the three forms from their 128 px
  files.
- **Largest paint**: not this screen's: the window opens after the page's first paint, and its pictures are lazy.
- **Shift**: 0 at 390 and 0.03 at 320 today. Each form's room is held by its `width` and `height` before it
  loads, so the faces do not grow when it arrives. F3: the first line is written as the sheet opens, before it
  docks; at 320 by 568 its short form is one line, as "2 team picks remaining" was, so the mutations' names do not
  move down.

### Left

- At 320 by 568 today, before any picture, the three mutations' names are under the foot: only their sigils show
  above Close and Confirm choice. With a form of 64 px the faces are taller still. The rule: at 320 by 568 each
  mutation's form and name are in view above the foot when the sheet opens, the sentence hidden (above) and the
  graph scrolled to the mutations if they still do not fit. Done (#1031): under 660 px tall the rule sentence is
  hidden and stays the sheet's description (`aria-describedby`); the forms and names then fit without a scroll
  (`battle-mutations.spec.js`). Its Rules link goes with it there; Help reaches the rulebook.
- Done (#1022): the rule sentence's second half ("Later Mutation phases bring new picks for any of them") was a
  rule; the sentence now ends on a link to the rulebook's Mutations section (`table/battle-mutations.js`).
- **F3, the first line. Recommended**: the schedule and the count in one line under the heading, full from 660 px
  tall and short under it, the rule line keeping only which creatures mutate. The owner may prefer the plan's
  sentence word for word ("Your team has 2 picks, one a creature."). The brief takes the rulebook's "each for a
  different creature", since "one a creature" reads as one pick for the whole team. Refused: the full sentence on a 568 px
  tall phone, two lines more that put the mutations' names under the foot again (#1031); and the count from the
  rule set's `evolutionPicksPerOpportunity`, which says 2 to a team of one.
- **F3, the short form**: a label, not a sentence (`Mutation round every 2 rounds · 2 picks left`, 8 words, about
  250 px at 11 px (reckoned, not measured) in the sheet's 290): the critique reads that it holds one line at 320.
- **M7, read**: F3's first line is met. At 390 the full form stands under the heading's second line, clear of it,
  and the rule line reads `3 creatures can mutate: choose which 2 mutate now.` with Rules after it. F3's short form is
  met: one line at 320, under the sheet's two tools, and the three forms and names stand above the foot. Its words,
  57 at 320 and 82 at 390, are what F3 asked. Not filmed: the waiting line (`Pick sent · 1 pick left`) and the last mutation round, since M7 took
  no strip.

## The Mutation Tree (`mutation-tree`)

### Job

Opened from the pick's Full Mutation Tree: the whole tree of the creature, a column per family on a phone, with
the first offered mutation's detail open as a bottom sheet. The player reads where each branch leads and may choose
the mutation in hand from its detail. The detail's form answers "what will this mutation make of my creature?".

- **Filled action**: Choose Brute, in the detail, under the mutation's name (filled 1 at both widths). Close, the
  creature's list, the board's mutations, the detail's × and Opens are quiet.

### Words

- **Order**: the window's title; the creature; the board's family and its stages; the detail: the family and
  stage, the form beside the name, Choose, the spells, Opens.
- **Budget**: 127 words at both widths (117 in the film of `5608255`, 125 with F3; 119 asked before). "Creature 1 ·
  Mutation tree" (today's label) becomes "Creature 1 · Mutation Tree". The pictures add no word.

**The progress line (F3).** `#atlas-progress`, in the band under the title, says when mutation rounds come. Opened
from the pick (this screen, eyebrow `MUTATION TREE · YOUR PICK`) it shows no line today; opened from Help, the
reveal's sheet or the inspection (eyebrow `MUTATION TREE · PUBLIC GROWTH`, not filmed) it says the creature's family
and Stage, then the schedule. The words are the same at every width and height.

| Opened from, and when | Today | F3 |
| --- | --- | --- |
| The pick, nothing picked | No line | `Mutation round every 2 rounds · 2 picks left`, the pick's short form, its count the offer's `remainingPicks` |
| The pick, a pick accepted | No line | `Mutation round every 2 rounds · 1 pick left` |
| Public, a mutation round before its picks are revealed | `Brute · Stage I · Mutation opportunity this round · Round 3` | `Brute · Stage I · This is a mutation round` |
| Public, after this round's reveal, and every other round | `Brute · Stage I · Next mutation opportunity · Round 5` | `Brute · Stage I · Next mutation round: 5` (after the reveal, the board's `followingEvolutionRound`) |
| Public, no mutation round left before the last round | The family and Stage alone | `Brute · Stage I · No more mutation rounds` |
| Public, the match over | `… · Match complete · no further mutation opportunities` | `… · Match complete · no more mutation rounds` |

The full sentence stays the pick's: over the pick, the tree says the short form only, so the pick and the tree
together say the schedule twice and the count twice, never in two wordings.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The form each mutation of the board leads to, beside its stage numeral and name (21 mutations). | 64 by 43 px | Where does each branch lead? | `table/battle-art/evolutions/brute-base.webp` for Brute, and each mutation's own `artwork` |
| A capstone's portrait beside its name on the board (Apex, Archmage, Titan), in place of a form it does not have. | 24 by 24 px | Which capstone is this? | `docs/art/spell-portraits/apex.webp`, `archmage.webp`, `titan.webp`, the capstone's `portrait` |
| The form the mutation in the detail leads to, left of its family, stage and name. | 64 by 43 px | What will this mutation make of my creature? | `table/battle-art/evolutions/brute-base.webp`, the `artwork` of the mutation open (Brute here) |
| A capstone's portrait beside its name in the detail, in place of a form it does not have (Apex, Archmage, Titan; not on this screen). | 24 by 24 px | Which capstone is this? | `docs/art/spell-portraits/apex.webp`, `archmage.webp`, `titan.webp`, the capstone's `portrait` |
| Pummel's portrait on its card in the detail. | 40 by 40 px | Which spell is this, before its words? | `docs/art/spell-portraits/pummel.webp` |
| Brace's portrait on its card in the detail. | 40 by 40 px | The same, for Brace. | `docs/art/spell-portraits/brace.webp` |
| Three trails in wet ash as the window's head: a 3:1 band across its top, behind the eyebrow, the title and the progress line on the start side; a Brute's print, a Predator's claw marks and a Warped's scar part from one point. Close keeps the band's top end corner on its own fill. | 390 by 120 px | Which way will I grow? | `docs/art/sources/pages/replacements/three-trails-in-ash.webp` |
| The Ironhide's scar as the Brute column's head: a band of 48 px across the column under its coloured rule, the sigil, the family and how far the creature is on the start side, cut at `50% 75%` on the eye under the plates. | 366 by 48 px | Which family is this column? The plated one. | `docs/art/sources/pages/scenes/ironhide-scar.webp` |
| The Blightweaver's pressure sac as the Predator column's head, cut at `50% 50%` on the sac and the eye in the gas. | 366 by 48 px | The same: the one that carries and spreads. | `docs/art/sources/pages/scenes/blightweaver-pressure-sac.webp` |
| The Cataclysm's eye as the Warped column's head, cut at `50% 50%` on the eye under its forked brow. | 366 by 48 px | The same: the one that watches before it strikes. | `docs/art/sources/pages/replacements/cataclysm-eye.webp` |

The board's 21 forms follow the owner's decision (the opening, issue #1023); its 3 capstones keep the portrait
they draw today. The two spell portraits are drawn today, at the same size.

The four scenes are S11 of [the scene paintings' plan](../scene-paintings-plan.md#the-app): a head on the window and
one on each family's column, no painting behind the board (the owner's question 8). The window's band is the
screen's width on a phone, 3:1 under the cap of 120 px from 360 px wide, 200 px from 744 px wide and 760 px tall (cut at `50% 60%`, so the
three trails and their meeting point stay in), 64 px under 600 px tall, taller when its
words wrap. On a phone the list of creatures sits under the band, on soot, across the window; from 820 px wide and
601 px tall it takes the band's lower end corner, under Close, and on a wider, shorter screen it stands beside the band. A column is `min(94vw, 400px)` wide on a phone and
about 390 px on a wide screen; its band is 48 px tall at every width, so each painting is cut to a strip and the
focus names what stays. The Brute's band is drawn from the Ironhide's painting: the family's first stage has no
scene of its own, and the plated eye says what the family becomes.

### States

- **First paint**: not reached: the window opens over the pick.
- **Empty**: "Mutation catalogue unavailable." on the board, and no detail (read in the code, not seen).
- **Loaded**: the board and Brute's detail, as filmed, the form beside Brute's name; F3, the progress line in the band
  (`Mutation round every 2 rounds · 2 picks left`).
- **Waiting**: after Choose Brute the window closes and the pick answers: the pick's own Waiting.
- **Error**: a view the host no longer gives (the question gone) closes the window (read in the code, not seen).
- **Offline**: the window stays open on what it holds; a form not yet loaded keeps its room empty.

### Motion

None of its own: the form appears in its held room when it arrives. The window enters and leaves by the family's
form (the opening). The board's swipe between families and the detail's sheet are not staged: a later pass's.

### Less motion

None.

### Accessibility

- **Focus**: in on the window's first control, held there by Tab, and back on Full Mutation Tree when it closes,
  or on the frame's control that reaches it (the family, the opening); Choose Brute is the first control of the
  detail.
- **Names**: the form's `alt` is empty: the detail's heading is the mutation's name. axe finds 8
  `label-content-name-mismatch` at both widths: the board's mutations speak "Brute · Stage 1 · Offered now" over
  "I Brute OFFER". The name starts with the visible words. Done (#1087): the numeral and the flag are not read; the
  Stage and the status are written beside the name for the ear only. The button has no `aria-label`.
- **Announced**: nothing new. The progress line is text in the window's header, read in order after the title.
- **Targets**: 31 controls, 3 under 44 px at both widths, none under 24: the detail's chips of what the mutation
  leads to (`.atlas-next`, 36 px tall). Done (#1113): they are 44 px tall, and `battle-mutations.spec.js` holds
  every control of the tree and of the pick to 44 px at both widths.

### Cost

- **Bytes**: 0 before any scroll of the page. Open on Brute after the pick, the window takes 192,598 B: the 21
  forms of the board from their 128 px files (184,400 B; Brute's, Warped's and Predator's are the pick's files,
  already taken), the 3 capstones' portraits from their 48 px files (2,966 B) and the two spell portraits from
  their 80 px files (5,232 B). The detail alone would take 5,232 B. Every form is lazy: none loads before the
  window opens. The four scenes add 92,514 B on a phone, at twice the density: the moult's 780 px file (21,592 B),
  the Ironhide's 732 (16,600 B, shared with the statistics' head), the Blightweaver's 732 (29,044 B) and the Warped's 780 (25,278 B). They are lazy
  too: none loads with the pick (`battle-mutations.spec.js`), and a column's band loads as the column scrolls near.
- **Largest paint**: not this screen's: the window opens after the page's first paint.
- **Shift**: 0 at 390 and 0.03 at 320 today. The form's room is held: Choose Brute does not move when it arrives.
  F3's line is written before the window opens; the band grows by its line ("taller when its words wrap"), so
  nothing moves once open.

### Left

- The form in the detail's head must not push Choose Brute out of the detail's first screen at 320 by 568: the form
  stands left of the family, the stage and the name, which together are already about its height. The critique
  reads it at 320.
- Text under 11 px: 38 elements at 9 px at both widths (the board's stage numerals and OFFER, the detail's
  chips). UX12 brings them to 11 px (the family's floor, the opening): the board's stage numerals, OFFER and the detail's
  family are in its block. UX12's walk, filmed before the floor, still reads 9.17 px and 2 words (the crit chip's
  `d20 6+`); the critique reads the built film.
- The board's forms, built by P5 (2026-11-21): each mutation of the board shows its form above its stage numeral and
  name, in columns of `min(94vw, 400px)`; three mutations of a stage still share one line at 320. P5's test shows
  that no form of the board loads before the window opens. The critique (P6) reads it at 320.
- **F3, the line over the pick. Recommended**: the pick's short form in the band, so a player choosing from the
  tree still reads the schedule and the count. The owner may prefer no line over the pick (the pick, one Close away,
  says it): then this screen keeps its 117 words.
- **F3, the line over a painting**: the band is the three trails in ash, and the measure at 320 reads 2 texts under
  the contrast floor on this screen today (lowest 1:1; none at 390). Which texts was not found from the measure: the
  critique reads the band's eyebrow, title and the new line at 320 on the sheet, and the line takes the scrim the
  title has.
- **F3, at 320 by 568** the band is 64 px under 600 px tall and grows with its line: Choose Brute must stay in the
  detail's first screen (the rule above). The critique reads it at 320.
- **M7, read**: the line over the pick is met at both widths, in the band on the title's scrim; 125 words at both.
  At 320 it wraps before `· 2 picks left`. At 390 it wrapped inside the count (`· 2` / `picks left`). Built in M7
  (#1374): the line is written as parts that wrap whole, the ` ·` kept at the end of the part before, each number held
  to its noun by a no-break space. At 390 it reads `Mutation round every 2 rounds ·` / `2 picks left`; at 700 one
  line. At 320 the first part is wider than the band, so it wraps inside itself between words, each count whole and the
  `·` held to `rounds` by a no-break space: three lines, Choose Brute still in the first screen.
  The line over a painting: every text of the
  band reads on its scrim at 320, yet the measure still counts 2 under the floor (lowest 1.01; none at 390, 700 or
  1280 px). The measure now names the texts it counts (#1379). The walk of 2026-12-03 names them at 320: `Brute`
  (2.82) and `Not started` (1.01), the words of the Brute column's head in the board under the band, not words of the band.
  On the film that head is out of sight, under the card of the offered mutation. The measure cuts a box to its
  scene and to the screen. It does not cut it to what scrolls or covers it. So it reads two words a player does not
  see. The page is not wrong; the measure counts too much (#1387). Choose Brute at 320: met, whole in the detail's first screen.

## A mutation followed back onto the field (`mutation-followed`)

### Job

The team's last pick of the Mutation phase is confirmed: the Evolution sheet has closed and the player is back on the
field. Against the bot the host records both teams' picks at once (`PurchasesRevealed`), so the walk films the public
reveal: the receipt "Mutations revealed" over the field's top, a crest over each creature that mutated, the dock asking
the team's tempos. The screen answers, in order: which of my creatures took the pick, what it became, where its new
spell is. The strip `pick-confirmed` films the step before it: a pick confirmed with picks left. Since F3 the receipt
also answers "when is the next one?".

- **Filled action**: Team tempos, in the dock, the host's next asking. The receipt's See and Continue are quiet: the
  reveal is read, not answered. The measure reads filled 0 at both widths, as for Confirm choice on the pick: the
  dock's gold is a gradient it does not match (**Left**); the sheet shows Team tempos gold and nothing else.

What the build does, each read from what the host confirmed, never from a draft:

1. **A pick confirmed, picks left** (kept): the sheet stays on the next creature with an offer, the focus on its first
   offered mutation. The strip shows it from 80 ms: "1 team pick remaining", the tab "Picked · hidden until reveal".
2. **Between the confirm and the reveal, the creature keeps its new form.** Before UX12b the would-be form was drawn
   from the draft alone, gone once sent. The walk cannot film the gap: against the bot the host applies the pick at
   once, and the strip shows Creature 1 as Brute from 80 ms, before and after the build alike;
   `battle-mutations.spec.js` holds the form, the tag and the spoken name. A creature of the player's team that has a
   pick in `board.evolutionChoices` is drawn in the form that pick leads to, as `battle/src/mutation-scene.ts` draws a
   draft. Its caption's tag reads **PICKED**. The opponent's view, a
   replay, the journal and the inspection never see it. A pick the host has not accepted draws nothing.
3. **The last pick confirmed**: the sheet closes, as it did before, and the focus goes once to the reveal's receipt
   (its See button), the owner's answer on #1076. Until the host reveals (a friend still picking), it waits on the field's
   button of the creature the last pick went to (`#actor-layer [data-creature]`); after Pass all remaining picks, on
   the team's first living creature. It moves on the host's acceptance of that pick, never on a later snapshot.
4. **The reveal** (`PurchasesRevealed` on the stream): the receipt arrives ([A part that arrives by
   itself](../ux-craft.md#a-part-that-arrives-by-itself)) and the crests appear, as filmed; PICKED leaves
   each creature whose `acquiredTiers` hold the tier, the form stays. The focus moves to the receipt only if it is still
   on the creature's button where step 3 left it; a player who moved elsewhere keeps the focus. Team tempos is
   the filled action and can be pressed as soon as the host asks; the receipt never hides it and need not be read first.
5. **The new spell, where it is used and where it is inspected.** The spellbook marks it "New · Available" the first
   time the creature acts (`growth.highlights()`, filmed on `spell-choice`, kept). The inspection's Known spells write
   **New** before the source line ("New · Learned from Brute") on each spell the reveal granted that creature and its
   spellbook has not yet shown: the same set `table/battle-growth.js` holds. The inspection does not spend the mark.
   A press on the creature the focus is on opens that inspection.
6. **Once per reveal.** The receipt and the crests belong to one `PurchasesRevealed` sequence: Continue, See then
   Close, or Team tempos read it, and a repeated snapshot does not bring it back; a reload takes the board as its
   baseline and shows none (`createBattleGrowth`, as today). Every reveal stays in History.

### Words

- **Order**: the receipt (Mutations revealed, "You 2 · Opponent 2 · Round 1", See, Continue); the field, each crest
  and each creature's caption; the dock: Command · Tempo, its line, Team tempos.
- **Budget**: 72 words at 390 px (70 in the film of `5608255`, 72 with F3), 66 at 320 (68 in that film, 66 with
  F3). PICKED replaces a tag ("◇ MUTATE") between the
  confirm and the reveal and is gone here. "New ·" adds one word to an inspected spell while the mark stands; the
  walk's `inspect` comes after Creature 1 acted, so its 155 do not move.
- **The words**: **PICKED**, in capitals as its neighbours MUTATE and MUTATION TREE; spoken "picked Brute, hidden
  until reveal", the tab's own words. **New** is the spellbook's and the recap's word
  (`docs/domain/player-terminology.md`).

**The next mutation round (F3).** The round the receipt names is the board's `followingEvolutionRound` while the
reveal is of the board's round (its `nextEvolutionRound` is still this round), else its `nextEvolutionRound`. The
receipt's own round goes: the reveal is of the round being played, and the sheet's eyebrow restates it.

| Where | Today | From 360 px (390) | Under 360 px (320) | Accessible |
| --- | --- | --- | --- | --- |
| The receipt's summary (`#growth-receipt-summary`), a line under `Mutations revealed` | `You 2 · Opponent 2 · Round 1` | `You 2 · Opponent 2` | Not drawn: the crests on the field and See's sheet say who mutated | Unchanged: the status (`#growth-announcement`) speaks every reveal in full |
| A new line under it in the receipt (`#growth-receipt-next`) | None | `Next mutation round: 3` | `Next mutation round: 3` | Read in order; the status gains it at its end: "Round 1 mutations revealed. … Next mutation round: 3." |
| The same, after the last mutation round | None | `No more mutation rounds` | `No more mutation rounds` | "… No more mutation rounds." |
| The reveal's sheet (`#growth-dialog`), a line under its title (`#growth-next`), not filmed | None | `Next mutation round: 3`, or `No more mutation rounds` | The same | Read after the title; the eyebrow `PUBLIC REVEAL · ROUND 1` is unchanged |

- **What gives way at 320**: the counts, not the next round. The film at 320 shows the receipt on four lines
  ("Mutations / revealed / You 2 · Opponent / 2 · Round 1") beside See and Continue: with the counts gone and the next
  round in their place it stays four lines, so the crests below it do not move further down. At 390 it grows one
  line (title, counts, next round), each line whole: from 420 px a summary that is too long is cut at its end
  (`text-overflow`), so the next round is a line of its own, never the end of the counts' line.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The creature that took the pick, on the field in the form it leads to, from the confirm on (Creature 1 and 2 as Brute on the walk). | 110 by 75 px at 390, about, read on the sheet; the canvas sizes it | Which of my creatures mutated, and into what? | `table/battle-art/evolutions/brute-base.webp`, the `artwork` of `tier:brute:v1` (ADR 0151) |

No new picture: the build keeps drawn between the confirm and the reveal the file the field draws during a draft and
after the reveal. The crest is the canvas's text.

### States

- **First paint**: not reached: the screen follows a confirm.
- **Empty**: the team passed every pick: nothing is PICKED, the focus goes to its first living creature, and the
  receipt reads "Opponent 2 · Round 1" (read in the code, not seen).
- **Loaded**: as filmed, with `Next mutation round: 3` (F3); built, the focus on the receipt's See (no ring after a click, which is not
  `:focus-visible`; held by `battle-mutations.spec.js`).
- **Waiting**: a friend still picking, between the last confirm and the reveal: the sheet closed, the picked
  creatures in their new form, tagged PICKED, no receipt (read in the code, not seen: the bot answers at once).
- **Error**: a refused confirm keeps the sheet open on `#planning-dialog-error`, the focus in it; nothing is PICKED.
- **Offline**: `#connection` and the field dimmed; forms and tags as the last snapshot held them.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The receipt arrives | The host's `PurchasesRevealed` on the stream | `transform`, `opacity` | [A part that arrives by itself](../ux-craft.md#a-part-that-arrives-by-itself) | `--motion-normal`, `--motion-enter` |

The sheet leaves at once, as every docked sheet (the opening); a focus moved is not a movement. The crests' entrance
and the form changing are the canvas's (`battle/src/mutation-reveal.ts`), not timed here.

### Less motion

| Beat | Form |
| --- | --- |
| The receipt arrives | A fade over `--motion-normal`, no rise. |

The crests appear settled under less motion already.

### Accessibility

- **Focus**: as Job's 1 and 3. **A pick closed without a confirm** (Close or Escape): the draft and its PRIVATE
  PREVIEW go, and the focus goes back to its opener: the field's creature tapped, or "Mutation tree ↗"
  (`#planning-open`); a sheet the phase opened by itself goes to `#planning-open`, which reaches it again.
- **Names**: the field's button speaks its creature, then "picked Brute, hidden until reveal" while PICKED shows
  (`speakCreature`); the tag is hidden from a screen reader, as every tag. axe finds nothing at either width.
- **Announced**: the reveal, once, through `#growth-announcement` (`role="status"`, today's sentence, with F3's
  "Next mutation round: 3." or "No more mutation rounds." at its end), the focus unmoved; a confirm says "Pick sent" in the picks line, as today.
- **Targets**: 18 controls at 390 and 16 at 320, none under 44 px. Overlaps 1 at 390, 2 at 320 (**Left**).

### Cost

- **Bytes**: 0 before any scroll; the kept form is a file already taken.
- **Largest paint**: not this screen's.
- **Shift**: 0 at 390 and 0.03 at 320, summed over the walk; the field's buttons follow their figures by a
  `transform`, the receipt stands over the field. F3's line is in the receipt when it arrives; the crests are placed
  under the receipt's settled bottom (`crestInset`), one line lower at 390 and as today at 320.

### Left

- The owner's answers (2026-11-22, #1076): with picks left the sheet stays open on the next creature, and the
  picked form shows, tagged PICKED, before the reveal (both kept). Changed and built: the focus goes to the receipt,
  not to the creature.
- The receipt arrives by the book's [A part that arrives by itself](../ux-craft.md#a-part-that-arrives-by-itself)
  (#1077, built); not filmed yet: the walk's next pass reads it.
- At 320 by 568 the team's crests stand over the opponent row's health, and the receipt over the field's top
  (overlaps 2): where the crests stand is the `battle-designer`'s to decide.
- At 320 the receipt's line wrapped instead of cut ("You 2 · Oppone…" before, #1077): built, read on the next film.
- The measure counts no filled action where the gold is a gradient (`scripts/ux/measures.mjs`): Team tempos here,
  Confirm choice on the pick. The measure's fix, not the page's.
- **F3, the receipt under 360 px. Recommended**: the counts give way to `Next mutation round: 3`, the receipt keeping
  its four lines at 320. The owner may prefer the counts kept: then the receipt is six lines at 320 and its crests
  sit a line lower over the field. Refused: `Next: round 3`, shorter, which a newcomer can read as the next round of
  play.
- **F3, the receipt's round goes** at every width (`Round 1`): the reveal is of the round being played, and the
  sheet's eyebrow says it. The owner may want it kept from 360 px, as a third item on the counts' line.
- **F3, not filmed**: the reveal's sheet (See is not pressed by the walk), the last mutation round, and the status's
  words: read in the code, held by `battle-growth.spec.js`.
- **M7, read**: F3's receipt under 360 px is met: four lines at 320 (`Mutations` / `revealed` / `Next mutation` /
  `round: 3`), no counts. The round is gone at both widths. At 390 the receipt reads `You 2 · Opponent 2`, then
  `Next mutation round: 3`, each line whole, and the crests stand a line lower, clear of it (overlaps 0). Still not
  filmed: the reveal's sheet, the last mutation round, the status's words.
- **M7, read, not F3's**: at 320 the crests are unreadable. The opponent's lie on their own names (`Brute STAGE I`
  over `Creature 4`, `Warped` over `Creature 6`), and the team's under the opponent row's health (overlaps 2). At
  700 by 900 the receipt covers both team labels, and Creature 2's crest lies under Creature 3's health and energy.
  Where a crest stands remains the `battle-designer`'s call, now an issue at both widths (#1375).

## The Tempo sheet's spell reference (`tempo-reference`)

### Job

The Tempo phase of a round: the Tempo sheet (`battle/src/tempo.ts`) is docked under the field on Creature 1, its
two tempos pinned at the top, and the walk scrolls it to its spell reference. The player reads what the creature
could cast before choosing Instinct or Precision. Each reference card (a `compact` spell card) draws the spell's
portrait at 24 px beside its name: it answers "which of my spells is this?" while the player weighs a tempo.

- **Filled action**: none on this screen: Confirm tempos · 0/3, at the sheet's foot, is drawn dim and disabled
  until each creature has a tempo (filled 0 at both widths), then it is the filled action. Instinct and Precision
  are the choice; Close is quiet. The reference cards are read, not pressed: they do not answer the spell choice
  (`data-reference-spell`, not `data-spell`).
- **The (i)**: (F4) each reference card, an `<article>`, carries the (i) in its head: a 44 by 44 px target at the
  card's top right, inside its padding, the `info` icon at 20 px, named "Details of Strike". The head's chips end
  32 px further left to make its room (the card's padding is 12); the card's height does not change, the target
  covering the head's row and the padding above and below it. It opens the same full card as the spell choice's
  (the screen "A spell's details"), with this sheet's chips (`Precision · current`), adding to what the compact
  card shows the crit note and where the spell was learned. Hover does not open it here (that screen's **Left**).

### Words

- **Order**: the creature and its energy; Instinct and Precision, each with its line; the reference's note ("Its
  spells · crit chances at Precision, current values"); each card: its portrait beside its name, its cost and crit
  chips, its targeting, its effects; the foot.
- **Budget**: 109 words at 390 px (109 today), 107 at 320 (107 today), the same as on `main`: the portraits add no
  word; the name stays written beside each one. F4's film on `b359ddd`: 109 at 390, 99 at 320 (the folded head,
  #1034), 136 at 1280; the (i) adds none.
- **Small text**: the smallest 9.17 px at both widths, 26 words under 11 px: the tempos' lines ("Acts before
  Precision · cannot crit") and the crit chips' hints ("Precision · current"). The same on `main`; the floor of
  11 px is the match's ([the match's brief](match.md)), and the family's floor brings these to it (**Left**).

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| Strike's portrait beside its name on its reference card. | 24 by 24 px, at both widths | Which of my spells is this, while I choose a tempo? | `docs/art/spell-portraits/strike.webp` |
| Pummel's portrait on its card. | 24 by 24 px | The same, for Pummel. | `docs/art/spell-portraits/pummel.webp` |
| Focus's portrait on its card. | 24 by 24 px | The same, for Focus. | `docs/art/spell-portraits/focus.webp` |
| Brace's portrait on its card. | 24 by 24 px | The same, for Brace. | `docs/art/spell-portraits/brace.webp` |

The size is 24 px whatever the screen's height (the spellbook's rule of 660 px is not this sheet's): the reference
is a list read under a pinned head, and its cards stay compact. Sent from P2's 24 and 48 px files. A `compact` card
draws a portrait only when its screen names the width, so the pick's spells keep their text alone. A portrait that
fails to load is hidden and leaves no gap; the name stays written.

### States

- **First paint**: not reached: the sheet opens on the host's question, after the page.
- **Empty**: "No known spells recorded." in place of the cards, and no portrait (read in the code, not seen).
- **Loaded**: the pinned creature and tempos, the note, the four cards with their portraits; filmed at 390 with
  Strike and Focus in view, their portraits drawn, and at 320 with the note alone above the foot. On the
  creature the host is waiting on, the cost and crit chips are the host's current values ("Precision · current");
  on another, the catalogue's ("Precision · catalogue").
- **Waiting**: after a tempo is drafted, its tab wears it and Confirm tempos counts it; the reference is unchanged.
- **Error**: the sheet's alert, the cards unchanged (read in the code, not seen).
- **Offline**: `#connection` and the field dimmed, as today; a portrait not yet loaded keeps its 24 px room empty.

### Motion

None of its own: a portrait appears in its held room when it arrives. The sheet docks by the family's form (the
opening).

### Less motion

None.

### Accessibility

- **Focus**: as today, on the creature's tab (`role="tab"`, the arrows move between creatures); then the two
  tempos, the reference (a section named "Spell reference"), the foot.
- **Names**: each portrait's `alt` is empty: the card's name is written beside it. axe finds nothing at either
  width on P6's walk.
- **Announced**: nothing new: a picture that arrives says nothing.
- **Targets**: 21 controls at 390 and 19 at 320 on P6's walk, none under 44 px, as on `main`. F4's film before the
  (i): 19 at 320, 20 at 390, 22 at 1280; overlaps 0, 0, 2 (the header's at 1280). With the (i): one more a card
  (4), none under 44 px and no overlap, since a card is not a control. At 320 only Strike's head is in view under the
  folded head, its (i) cut by the foot as its card is. Focus: the reference's cards' (i) in their order, after the
  tempos.

### Cost

- **Bytes**: 0 before any scroll of the page. Open, the sheet takes 3,502 B at both widths: the four portraits from
  their 48 px files, the same files as the spellbook's at 320 by 568. The page's total does not move: P2 counted the
  24 and 48 px files (322,218 B against 327,680 B).
- **Largest paint**: not this screen's: the sheet opens after the page's first paint, and its pictures are lazy.
- **Shift**: 0.01 at 390 and 0.03 at 320 on P6's walk, summed over the walk, as on `main`. Each portrait's room is
  held by its `width` and `height`, so a card's name does not move when it arrives.

### Left

- The 26 words under 11 px (the **Words**) are there on `main` too: the match journey's `tempo-sheet` measured
  8 px and 57 words under 11 px. UX12's walk, before the floor, reads 9.17 px and 12 words; the family's floor
  (the tempos' lines and the chips' hints are in its block) brings them to 11 px, and the critique reads it.
- At 320 by 568 the reference is out of sight: the walk brings it just under the pinned head, but the team's tabs,
  the creature, its two tempos and the foot fill the docked sheet, and only the note's first line shows; no card and
  no portrait is in view. The same on `main`, before any portrait: the sheet's height at 320, not P7's. At 390
  Strike and Focus are in view (overlaps 1 at 390, 0 at 320). Worth an issue, not part A's: a short screen does not see
  what the creature could cast while it chooses a tempo. Done (#1034, the owner's answer): under 660 px tall the
  pinned head folds: the heading row shrinks to the height of its text, each tempo is a 44 px row of its mark and its
  name (its line kept for the ear), and the first reference card's head shows under it (`battle-tempo.spec.js`).
  Settled by the owner (#1111, 2026-11-24): on a short phone the tempo's line stays out of sight, kept for the ear.
- Pummel's crit chip here keeps its hint written ("Precision · current"), where the spellbook's grey chip at
  Instinct writes the chance alone: two forms of one fact on two sheets. Whether the reference takes the
  spellbook's grey chip is a choice for the owner, not P7's.

## The spellbook (`spell-choice`)

### Job

It is the player's creature's turn in the order: the spellbook is docked under the field. The player reads the
spells, the offensive first, and taps one to go to its targets. A spell's portrait lets the eye find a spell it
knows before reading.

- **Filled action**: none: a spell's card is the choice, and leads to its targets; Declare spell, at the foot,
  shows only when an intent is declared. The × and the tempo and energy chips are quiet.
- **Two spells a row**: the owner's choice of 2026-11-20, at 320 by 568, at 390 by 844 and on every wider screen, the side
  panel included: a column is about 140 px wide at 320 and 170 px at 390. P3 removed the full-details mode that
  turned the list into one column (**Left**).
- **A card's face, in its column**: top to bottom,
  - the portrait and the spell's name, always written whole: a long name wraps to a second line, never cut;
  - the targeting ("One enemy", "Self");
  - the cost and crit chips, on their own row under the targeting (beside the name they would leave it about
    60 px at 320);
  - **the crit chip at each tempo** (P8): at Precision it is gold, with the chance the host gives this turn. At
    Instinct it stays, grey (`#aebbb4`, its border `#aebbb466`) instead of gold, showing the chance at Precision:
    the host's `guide.standardCriticalChance`, else the card's own; the page computes none. Its title says "Crit
    chance at Precision · Instinct cannot crit". A chance of zero at Precision shows no chip, at either tempo. The
    grey says "not this turn" without a word more; a person could disagree and want the chip gone at Instinct, as
    before P8, but then a player choosing a tempo for a spell could not see what Precision would give it;
  - the availability ("Available", "New · Available", or why not);
  - each effect line as its icon and its numbers only (Strike: the Damage icon and 3; Brace: the Defense icon,
    +1 and 3 rounds as "+1 · 3 rds"; a bleed of 4 a round for 2 rounds as "4/rd · 2 rds", a one-round stun as "1 rd", #1026).
  - **the (i)** (F4): at the face's foot, on the right, a 44 by 44 px target holding the `info` icon drawn at 20 px
    in the targeting line's colour (bone on hover and focus; no new shade). A button cannot hold a button, so each
    face is a cell: the face's `<button class="combat-spell">` filling it, and the (i) its sibling, laid over the
    face's bottom-right corner, after it in the reading order. Not the head's corner: beside the name it would leave
    "Pummel" about 53 px of a 140 px column at 320, and no room for "Groundbreaker". The face makes room at its foot:
    the effects row alone, the face's last, ends before the (i): 36 px before the face's right edge under 620 px
    wide (its padding 8, so the 44 px are clear) and 34 px wider (padding 10); a longer one wraps. The availability
    line keeps the column's full width: padded, "Not offered this turn" wrapped at 320 when a poll changed it and
    moved the cards under the pointer. Its words run over the (i)'s clear top margin, never under its 20 px drawing
    (`battle-spellbook.spec.js`). The chips' row ends above the (i), so the face does not grow. The face stays 44 px at the least, and the gap between rows stays 8 px. A face
    disabled (not offered this turn) keeps its (i) usable: reading is always allowed. While its detail is open the
    (i) wears its face's `--spell-accent` as a border. The (i) opens the spell's details (the screen "A spell's
    details", below); tapping the face still picks.
- **The full text**: it goes to the chosen card. A tap chooses a spell as a draft, as today (no second tap submits,
  AU9); the targets step then shows the chosen card in full above the foot, where AU10's summary sits: the effect
  lines in words, the crit note, "at this tempo", the host's text unchanged. Declare spell is the commitment.
  AU9's "every spell is read in full before it is chosen" becomes **read in full before it is declared**: the
  choice of a card is undone by going back, which keeps the card the player was on. A person could disagree: a
  player who compares two spells' effects in words now taps one, reads, goes back and taps the other; the icons
  and numbers on the faces are what compares them at a glance.

### Words

- **Order**: the creature and "choose a spell"; its place, its tempo, its energy; each group's title; each spell,
  its portrait beside its name, its targeting, its chips, its availability, its effects' icons and numbers.
- **Budget**: 110 words at 390 px, 98 at 320 and 119 at 1280, F4's film on `b359ddd`; the (i) left them as they
  were, and F4's after-film reads 125 at 1280 only because Strike's hover form is open (its 6 words). This corrects P6's 108 and 94
  below; the (i) adds no word (an icon, its name spoken, not shown). P6's count follows. 108 words at 390 px (108 then, at Instinct), 94 at 320 (94 then). The film proves P1's 106 and 92
  wrong for this walk: on `main`, at Instinct, the same screen is 107 and 93 words; P8's grey chip adds its chance
  ("75%", 1 word), which the owner asked for. 131 and 117 before P3. What leaves the faces is 25 words: Pummel's
  crit note (15, "Instinct cannot crit. At Precision, …"), its hint "at this tempo" (3), and the effect lines' words
  (7: Damage twice, Energy, Defense twice, rounds twice). They are counted on the targets screen, on the chosen
  card, at most 20 there (Pummel's). The pictures add no word.
- **The crit note**: the host's catalogue, not the page's; its place is under **Left**.
- **The crit chip at Instinct**: its chance alone is written ("75%"); "at Precision" is spoken and in its title,
  not shown, so the chip adds no word to the face.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| Strike's portrait on its card, left of its name and targeting. | 40 by 40 px at 390 by 844; 24 by 24 px at 320 by 568 | Which spell is this, at a glance, before its words? | `docs/art/spell-portraits/strike.webp` |
| Pummel's portrait. | 40 by 40 px at 390 by 844; 24 by 24 px at 320 by 568 | The same, for Pummel. | `docs/art/spell-portraits/pummel.webp` |
| Focus's portrait. | 40 by 40 px at 390 by 844; 24 by 24 px at 320 by 568 | The same, for Focus. | `docs/art/spell-portraits/focus.webp` |
| Brace's portrait. | 40 by 40 px at 390 by 844; 24 by 24 px at 320 by 568 | The same, for Brace. | `docs/art/spell-portraits/brace.webp` |

The rule of 660 px still holds, and the screen's height alone decides the size (the opening): on a screen 660 px
tall or more, as at 390 by 844, 40 by 40, left of the name and the targeting, which keeps the name about 100 px of
a 170 px column; under 660 px tall, as at 320 by 568, 24 by 24 in the card's head before the name (the next
screen). No third size: 24 and 40 px are the two the plan declares.

### States

- **First paint**: not reached: the sheet opens on the host's question.
- **Empty**: not reachable: a creature always knows a spell; one that cannot be cast is shown disabled with its
  availability.
- **Loaded**: the groups and their cards, two a row, the portraits drawn; a group with an odd count leaves its
  last cell empty, the card keeping its column's width. At Instinct, as filmed, Pummel's crit chip is grey with
  75%; at Precision (seen on `order-revealed`, Creature 2's spellbook) it is gold.
- **Waiting**: after a card is tapped, the targets on the field (the match's `targets`), the chosen card in full.
- **Error**: `#combat-dialog-error` at the foot, the cards unchanged (read in the code, not seen).
- **Offline**: `#connection` and the field dimmed; a portrait not yet loaded keeps its room empty.

### Motion

None of its own: a portrait appears in its held room when it arrives. The sheet docks by the family's form (the
opening).

### Less motion

None.

### Accessibility

- **Focus**: on the first spell that can be cast, as today (`battle/src/spellbook.ts`); then the next card in
  reading order, left then right, row by row. F4: each face, then its (i), then the next face; the focus back from
  a detail lands on the (i) that opened it.
- **Names**: each card's button is named by the spell's name first, as written on it, then its cost, targeting,
  availability and each effect in words (the icon's text alternative), so the words the face leaves are still
  said. The portrait's `alt` is empty. At Instinct the crit chip is heard "75% crit at Precision"; at Precision,
  "75% crit". The grey is never the only sign: the words say which tempo the chance holds for. axe finds nothing
  at either width on P6's walk.
- **Announced**: nothing new.
- **Targets**: 27 controls at 390 and 25 at 320 on P6's walk, none under 44 px. A card in a column of 140 px stays
  44 px tall and wide at the least; the gap between two cards of a row is at least 8 px. F4's film before the (i):
  25 at 320, 26 at 390, 28 at 1280; overlaps 0, 0 and 3 (the 3 at 1280 are the header's, F5's). With the (i): 4
  more controls (29, 30, 32), each "Details of <spell>", 44 by 44 px, and one overlap per (i) in view (2, 4, 7 on
  F4's after-film: at 320 only the first row's two are in view): each (i) lies over its own face's button, which a
  rectangle cannot leave a corner of. Accepted, not avoided: a strip of its own
  under the face would add 44 px to each row, and the foot of a 568 px tall phone holds no more. The critique reads
  one overlap per (i) and no other.

### Cost

- **Bytes**: unchanged per spell by the columns: 0 before any scroll of the page. Open at 390, the window takes
  7,482 B: the four portraits from their 80 px files.
- **Largest paint**: not this screen's: the sheet opens after the page's first paint.
- **Shift**: 0.10 at 390 and 0.03 at 320 on P6's walk, summed over the walk; 0.01 and 0.03 on `main`. The 0.09 more
  at 390 arrives between `tempo-reference` and this screen, from the field (**Left**), not from this sheet. Each portrait's room
  is held, and a card's height does not change when its cost and availability arrive, nor when its crit chip turns
  from grey to gold (AU9: the card does not grow under the pointer).

### Left

- **The two columns amend AU9**: in `docs/tabletop/battle-ux-parity-plan.md`, its "explicit full-details mode"
  and "full details exposes … complete card text" become the face in a column and the chosen card in full on the
  targets step, read before Declare spell. Built by P3, which amended AU9's row and paragraph in that plan. The
  numbers of an effect line are the host's (`CardMark.Figures`), never read from its words by the page.
- The chosen card in full on the targets step adds up to 20 words to the match's `targets` screen ([the match's
  brief](match.md)); its budget is that brief's.
- The crit note on Pummel's card states a rule in the catalogue's words; a link to the rulebook in its place is
  the `rulebook-writer`'s and the host's, not the page's.
- Text under 11 px: none on P6's walk, the smallest 11 px at both widths (3 elements at 10 px before P3, the crit's
  `d20 6+` and `at this tempo`).
- **The field's shift after the Tempo sheet (UX12's)**: P6's critique asked what moved the 0.09 at 390 between
  `tempo-reference` and `spell-choice`. The walk, made to name each shift's elements, found the field's five creature
  captions moving down 120 px as the docked Tempo sheet closes and the field grows. Not a portrait, not the chip.
  `main` walked the same way shows the same 0.09 on one walk and none on the next: it counts only when the host's
  answer lands more than 0.5 s after the confirming tap. Holding the field still while a sheet closes is not part A's: the sheet now leaves at once, which does not
  move the field less. A later pass's, with the field's resizing. Done (#1035): a caption and its tag hang from their
  button by a translation, so they move by a transform and cause no layout shift. At 390, on a late answer, a shift of
  0.013 remained: the caption's health bar and numbers changed places as the caption left its docked form. Done
  (#1112): a caption that changes form is drawn afresh in the same frame (`renewCaption`, `battle/src/targets.ts`),
  so nothing inside it moves, and `battle-tempo.spec.js` now allows no shift at all. The field first eased into
  the room the sheet left over `RETURN_MS`. The owner found the figures' drift down after every Tempo and Mutation
  Tree too slow. The field now takes its room at once, as it does when the spell choice closes (`battle/src/scene.ts`).

## The spellbook's foot on a short screen (`spell-choice-foot`)

### Job

The same spellbook scrolled to its last spell, on a screen 568 px tall: the place where the docked sheet must keep
its foot (`#combat-dialog-error`, and Declare spell, which shows only when an intent is declared) on screen with
the pictures in.

- **Filled action**: none, as on the spellbook; Declare spell, when it shows, is the foot's.
- **Two a row**: as the spellbook, the 4 spells of the walk are two rows, Strike and Pummel under Offensive, Focus
  and Brace under Defensive.
- **What the sheets show**: the foot is pinned outside the cards' scroller (`table/battle.css`), so it
  stays on screen whatever the cards' height; at 320 by 568 the sheet is 352 px tall (`min(62dvh, 490px)`), and its
  header and chips take about 130 px of it on the sheet, leaving about 220 px to the cards. A card in full in one
  column is 110 to 130 px tall today (Strike, Brace on the sheet). **Not measured**: a face's height in a column of
  140 px, so whether both rows and both group titles fit in 220 px without a scroll. P3's film measures it at 320;
  if they do not, the second row scrolls under the header, the foot still in view.

### Words

- **Order**: as the spellbook; the last row's cards, then the foot.
- **Budget**: 94 words at 320 px (94 today), 108 at 390 (108 today): the spellbook's, the same cards. The
  pictures add no word. F4's films read 98, 110 and 119 at 1280 (the spellbook's); the after-film 145 at 1280,
  Pummel's hover form open (its 26 words: the critique's finding).

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| Each spell's portrait beside its name, in the card's head (Focus and Brace in view here). | 24 by 24 px, at 320 by 568 (40 by 40 at 390 by 844) | Which spell is this, where the foot must stay on screen? | `docs/art/spell-portraits/brace.webp`, and `focus.webp`, `strike.webp`, `pummel.webp` |

Under 660 px tall the portrait sits in the card's head, before the name, in a column of about 140 px: the name has
about 100 px beside it and wraps to a second line rather than being cut; the targeting, the chips, the availability
and the effects' icons take the column's width under it.

### States

- **First paint**: not reached.
- **Empty**: not reachable, as the spellbook.
- **Loaded**: the last row whole above the foot.
- **Waiting**: the targets screen, the chosen card in full, as the spellbook.
- **Error**: the alert at the foot, in view without scrolling the cards (read in the code, not seen).
- **Offline**: as the spellbook.

### Motion

None: a portrait appears in its held room when it arrives.

### Less motion

None.

### Accessibility

- **Focus**: the card the player was on is kept when the sheet is opened again (`battle/src/spellbook.ts`).
- **Names**: each card's button speaks the spell's name first, as on the spellbook; the portrait's `alt` is
  empty.
- **Announced**: `#combat-dialog-error` is an alert, said without moving the focus.
- **Targets**: 25 controls at 320 on P6's walk, none under 44 px; a card with its 24 px portrait, in its column, stays
  44 px tall and wide at the least. F4: 29, 30 and 32 with the (i), overlaps 4, 4 and 7 (one per (i), and the
  header's 3 at 1280).

### Cost

- **Bytes**: unchanged per spell by the columns: 0 before any scroll of the page. Open at 320 by 568, the window
  takes 3,502 B: the four portraits from their 48 px files (against 7,482 from the 80 px files at 390).
- **Largest paint**: not this screen's.
- **Shift**: 0.03 at 320 and 0.10 at 390 on P6's walk, summed over the walk (the spellbook's **Left**); the portrait's room in the head is held, so the name does not move when it arrives.

### Left

- Overlaps 1 at 320 and 0 at 390 on P6's walk (18 and 5 on P1's, before the columns): at 320 the first row's last
  line (Strike's and Pummel's numbers) runs under the sheet's chips row, the walk's own scroll, and is reached by
  scrolling back.
- Read on P6's film at 320 by 568, as P3 measured it (`battle-spellbook.spec.js`): the second row (Focus, Brace)
  whole in view under the header, and no foot drawn, since nothing is declared. Declare spell and the alert in
  the foot are read in the code, not seen.
- The two columns amend AU9: the spellbook's **Left**.

## A spell's details, opened from its face (`spell-detail`)

### Job

The player is choosing a spell (or a tempo, or a mutation) and wants a spell's words before deciding: what each
effect does, the crit note, where the creature learned it. A press on the (i) of a face (`spell-choice`), or of a
compact card (`tempo-reference`, a mutation's preview in the pick), opens the full card in place and does not pick
the spell. It is the 19th `<dialog>` of `table/battle.html`,
`#spell-detail-dialog`, a window of the family (`battle/src/windows.ts`). The walk's name for it: `spell-detail`,
Pummel's (i) pressed on `spell-choice`, at 320, 390 and 1280. The creature's sheet (the inspection) stays the
reference for another creature's spells: no (i) on the inspection's cards, nor on the Mutation Tree's detail, whose
cards are already full.

- **Filled action**: none: the detail is read. Close (an icon, top right) is quiet; the face under it still picks,
  once the detail is closed. No Choose in the detail (**Left**).

**What it holds**: the same `spellCard` of `battle/src/spell-card.ts`, neither `brief` nor `compact`: the portrait
and the name; the cost and crit chips as the place it was opened from gives them (on the spell choice at Instinct
the grey chip, `75%` with its hint `at Precision`; at Precision `75%` and `at this tempo`; on the Tempo sheet's
reference, `Precision · current`); the targeting; each effect line in words with its icon; the crit note, the
catalogue's; then one line of where the spell was learned. No second rendering, no word the page writes of a rule.

**The forms**, by the screen's width (the 760 px the docked sheets already turn at):

| Width | Form | Where | Width of the detail |
| --- | --- | --- | --- |
| Under 760 px (320, 390) | A sheet at the screen's foot, over the docked choice, the family's backdrop dimming the rest. | Its foot on the screen's foot, full width; never taller than the docked sheet it covers (`--spell-height` for the spellbook, the planning sheet's own height for the Tempo sheet and the pick), Close pinned top right, the whole card scrolling under it if the card is longer (no separate pinned head). 176 px tall for Pummel on the film, at every width. | 320 px at 320, 390 at 390 |
| From 760 px (1280) | A popover beside the docked panel, over the field, a backdrop that dims nothing; the modal and the hover forms in the same place. | Its right edge 4 px left of the panel, its top level with the face's (clamped to the screen); where the field leaves under 260 px, under the face's row instead (above it when the room under is short), its body scrolling. Placed by script from the face's and the panel's rectangles, again on a resize; no CSS anchor positioning (`battle/src/spell-detail.ts`). | min(380 px, the room left of the panel); in the fallback, the width of the grid the face is in |

The first choice was under the row, the grid's width. The build refused it: with the detail under the row, a mouse resting
on a face opened the hover form over the next row's faces, and the first after-film at 1280 could not press a spell
there; a player would have had to dodge sideways. Beside the panel it covers the field, never a face, and the face's
row and the rows under it stay in sight and in reach.

**By hover** (only from 760 px, where `(hover: hover) and (pointer: fine)`, a pointer of type `mouse`, never on touch): a pointer
resting on a face of the spell choice (the face and its (i)) shows the same element, in the popover's place, opened
non-modally (`show()`): no backdrop, the focus not moved, no Close; a click on any face picks and closes it. It stays
while the pointer is on the face, on the detail, or on the way between the two (the rectangle between them, since the
detail no longer touches its face), and closes `--motion-fast` (120 ms) after the pointer is on none of them, on Escape,
or when the choice scrolls. A press on the (i) while it shows makes it the modal form where it stands, with no second
entry. Hover never opens it over another open window. Hover serves the spell choice's faces only: a compact card
already shows its words, and the (i) is its one way (**Left**).

### Words

- **Order**: the portrait and the spell's name on its own line; the chips under it (beside the name, a long name
  was left a one-word column at 390); the targeting; the effect lines; the crit note; where it was learned. Close,
  pinned top right, is last for the eye and first for the focus.
- **Budget**: 26 words for Pummel at every width, F4's after-film (32 asked before the film). Counted: the name 1,
  the chips 4 (`1`, `75%`, `at Precision`), the targeting 2, its one effect line 2, the crit note 14, the learned
  line 3. A spell with three effect lines and two sources may reach about 40.
- **The learned line**: in `spell-card-source`, the inspection's words (`battle/src/inspection.ts`):
  - the creature in hand, on the spell choice and the Tempo sheet: `Learned from Brute`, several joined by a comma
    (`Learned from Brute, Predator`), from the creature's public `acquiredTiers` and each acquired mutation's spells
    as the catalogue serves them (`creatureInspection`'s `sources`, `table/battle-inspection.js`): the page reads
    which acquired mutation lists the spell, and decides nothing;
  - a mutation's preview: `Learned from Brute`, the mutation previewed;
  - no source served (a starting spell, or the creature's mutations not recorded): the line is left out. Not
    "Known spell · no acquired mutation source recorded", the inspection's line: a detail says what it knows.
  - New is not repeated: the face already says `New · Available`.
- **Close**: the close icon, named "Close details".
- No "d20", "roll" or die (ADR 0208); the chips say a percent.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| Pummel's portrait, left of its name, in the detail's head. | 40 by 40 px at 390 by 844 and 1280 by 800; 24 by 24 px at 320 by 568 | Is this the spell whose (i) I pressed? | `docs/art/spell-portraits/pummel.webp` |

The size follows the opening's rule of 660 px tall (`SPELLBOOK_PORTRAIT_SIZES`), never the form: the detail opened on
a short phone draws 24 px, the file the face already loaded. F4's after-film disagrees at 320 by 568: the detail's
portrait is drawn about 40 px, beside a 24 px face, and the measure counts it undersized (1; 0 at 390 and 1280): the
48 px file stretched. The build is asked to draw 24 there (the critique).

### States

- **First paint**: not reached: the detail opens on a press, after the page.
- **Empty**: a spell the catalogue does not hold: its name (the id), the chips the face had, "Spell details
  unavailable." (the card's own line), no learned line (read in the code, not seen).
- **Loaded**: Pummel, as above: `⚡ 1`, the grey `✦ 75%` with `at Precision` (the walk's creature is at Instinct),
  One enemy, Damage 2, the crit note, `Learned from Brute`.
- **Waiting**: none: the detail sends nothing. When the host's stream changes what the face shows (its cost, its crit
  chip, a new snapshot), the open detail is drawn again in place, without moving its scroll or the focus. When the
  question ends (the choice closes, the turn passes), the detail closes with it and the focus goes as the family's
  contract says.
- **Error**: a face whose spell the host no longer offers keeps its (i): the detail reads; only the face is disabled.
  `#combat-dialog-error` stays the choice's (read in the code, not seen).
- **Offline**: `#connection` and the field dimmed, as today; the detail keeps what it holds, and its portrait not yet
  loaded keeps its room empty.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The detail enters | A press on an (i); the page calls `showModal()`. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Details on a tap](../ux-craft.md#details-on-a-tap) | `--motion-normal`, `--motion-enter` |
| The detail leaves | Close, Escape, or a press outside it. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Durations](../ux-craft.md#durations) | `--motion-fast`, `--motion-exit` |
| The hover detail shows | The pointer rests on a face for the rest (a pointer, never a clock of the host's). | `opacity` | [Details on a tap](../ux-craft.md#details-on-a-tap), [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves) | `--motion-rest` before it shows; then `--motion-fast`, `--motion-enter` |
| The hover detail goes | The pointer is on none of the face, the detail and the way between, for `--motion-fast`; Escape; a scroll; a click on a face. | `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Durations](../ux-craft.md#durations) | `--motion-fast`, `--motion-exit` |

The modal forms are the family's: a fade and, under full motion, the last 8 px of rise, the sheet from below as the
popover. The hover form fades only: it is seen often and passes by, so it is the shortest and does not travel
([Durations](../ux-craft.md#durations)). The rest is the time a pointer must stay before anything shows, so a pointer
crossing the panel opens nothing; the script reads it from the token, never a number.

### Less motion

| Beat | Form |
| --- | --- |
| The detail enters | A fade over `--motion-normal`, no rise. |
| The detail leaves | A fade over `--motion-fast`, no fall. |
| The hover detail shows | The same fade, after the same rest. |
| The hover detail goes | The same fade. |

### Accessibility

- **Focus**: on `showModal()` the focus goes to Close, the window's first control; Tab and Shift+Tab stay in the
  detail (the family's hold), its body scrollable by keys when it scrolls. Escape, Close, or a press on the backdrop
  closes it, and the focus returns to the (i) that opened it; if that (i) is gone (the choice closed), to the frame's
  control that reaches the choice. The hover form takes no focus and holds none.
- **Names**: the (i) is a `<button>` named "Details of Pummel" (`aria-label`), `aria-haspopup="dialog"`,
  `aria-expanded` while its detail is open; its drawing is a new icon of `table/icons.js`, `info` (a circle and a
  short upright with its square point above, in the set's line), `aria-hidden`; no emoji, no glyph. The dialog is
  named by the spell's name (`aria-labelledby` on the card's name). Close is "Close details". The portrait's `alt`
  is empty. The chips speak as on the face ("75% crit at Precision").
- **Announced**: nothing: the modal detail is read where the focus is. The hover form announces nothing; a reader
  reaches the same words by the (i).
- **Targets**: two controls in the modal detail, Close and the scroller when it scrolls; Close 44 by 44 px. F4's
  after-film: 1 control (Pummel does not scroll), none under 44 px, 0 overlaps, axe nothing, at all three widths.
  WCAG 1.4.13 for the hover form: dismissable (Escape, and it stays dismissed while the pointer stays where it was),
  hoverable (the way between face and detail keeps it, so the pointer can move onto it), persistent (it stays until
  the pointer leaves all three). axe is run on the open detail
  (the plan's test).

### Cost

- **Bytes**: 0 before any scroll of the page. Open, the detail draws the portrait the face already loaded at that
  screen's size: no new request at 320 (24 px, the 48 px file), at 390 (40 px, the 80 px file) or at 1280.
- **Largest paint**: not this screen's: the detail opens after the page's first paint.
- **Shift**: 0 from the detail: it stands over the choice in the top layer, and nothing under it moves. Its
  portrait's room is held.

### Left

- Done by F4: [Details on a tap](../ux-craft.md#details-on-a-tap) gained the hover's conditions (WCAG 1.4.13)
  and the rest of 400 ms (*house* until a source is read); `--motion-rest` is in `docs/art/branding.css` and
  `table/motion.test.js`; `info` is in `table/icons.js`; `spell-detail` is in `scripts/ux/journeys.mjs` (after
  `spell-choice`: press Pummel's (i), film, Escape) and in `baseline.md`.
- No second screen: the Tempo sheet's (i) is seen on `tempo-reference` (its detail is the same element, held by
  `battle-tempo.spec.js`), and the preview's on no sheet (`battle-mutations.spec.js` holds it). The hover is filmed
  only as a still at 1280, where the walk's mouse rests (`spell-choice`, `spell-choice-foot`);
  `battle-spellbook.spec.js` holds it. What a critique cannot read: the hover at full speed, the rest's feel, the
  way between face and detail under a real hand.
- **A choice the owner may refuse**: modal at every width. From 760 px a reader must close the detail (Escape, or a
  click outside, which the backdrop takes) before the click that picks: two clicks. The other choice is a non-modal
  popover there, the click outside passing through to the face it lands on: one contract less held, and Tab not kept.
- **A choice the owner may refuse**: no Choose in the detail. A phone reads, closes, taps the face: one tap more,
  but one way to pick, and the detail stays a reading.
- **A choice the owner may refuse**: from 760 px the detail beside the docked panel, over the field, at most 380 px
  wide, its top level with the face. Refused while building: under the face's row, the grid's width (the brief's
  first choice), because the hover form then covered the next row's faces and a resting mouse blocked the pick.
  The cost of the place kept: the detail no longer touches its face, so the way between the two keeps it open, and
  it covers the field's creatures on that side while it shows.
- **A choice the owner may refuse**: hover on the spell choice's faces only, not on the compact cards, which already
  show their words.
- **A choice the owner may refuse**: `Learned from Brute` on a mutation's preview repeats the preview's title. It is
  kept so the detail reads the same everywhere. A starting spell has no learned line rather than a line the host
  does not serve.
- **The owner's answers (2026-12-01, #1325)**: the five choices above are kept. One change: a face no longer
  carries the spell's name as its `title`, so a mouse resting on it gets the detail alone, not the browser's tooltip
  too (built in M6 of `docs/art/match-frame-follow-ups-plan.md`).
- The crit note states a rule in the catalogue's words (the spellbook's **Left**): the detail shows it unchanged.
- **M7, read**: filmed again after F4's critique, it agrees. At 320 the portrait is drawn 24 px (undersized 0, was 1).
  At 390 the sheet stands at the foot, full width, about 178 px tall, under the docked choice. At 1280 the popover
  stands about 5 px left of the panel, its top level with Pummel's face, about 380 px wide, the field not dimmed.
  At every width: 26 words, 1 control, 0 overlaps, axe nothing. At 700 it takes the sheet's form, as under 760 px.
- **M7, read, `spell-choice` around it**: at 1280 the walk's mouse rests on Strike and shows its hover form, with no
  Close and no backdrop. A browser's tooltip never shows in a screenshot, so M6's dropped `title` is held by
  `battle-spellbook.spec.js`, not by the film. 110 words at 390 and 122 at 1280; overlaps 4 at 390 (one per (i))
  and 6 at 1280 (7 on F4's after-film).

## The order of play, spells face up (`order-revealed`)

### Job

A later turn of the round: the order of play is the strip at the field's foot (`#timeline`,
`battle/src/order.ts`), under the header, scrolled to its start; Creature 2's spellbook is docked under the field,
at Precision. A slot whose action the host has revealed (`board.revealedActions`: the slots already played, of
both teams) shows the spell's portrait at 24 px after its place badge, a tick once played. The picture answers
"what did that creature just cast?" at a glance, before the player chooses.

- **Filled action**: none: the strip is read. A slot's entry lights its creature on the field; Order opens the
  order window; both are quiet. The spellbook docked below is the spellbook's screen, its cards the choice.

### Words

- **Order**: Order; each slot from the first: its place badge (a tick once played), the revealed spell's portrait,
  the creature's name, its side (with its tempo and initiative at 390; under 360 px they leave the line); then the
  field, then the spellbook.
- **Budget**: 105 words at 390 px (105 today), 91 at 320 (91 today), as on `main`: the portraits add no word. The
  smallest text 11 px at both widths, none under.
- **The spell's name**: it is in the entry's accessible name ("…, revealed Strike, highlight on the field") and in
  the order window's card ("Revealed · Strike"), not written in the strip itself.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The revealed spell's portrait on each slot already played, after its tick, of either team (filmed: Creature 1's Brace and Creature 5's Strike, at both widths). | 24 by 24 px, at both widths | What did that creature cast? | `docs/art/spell-portraits/brace.webp` and `docs/art/spell-portraits/strike.webp`, each revealed spell's own `portrait`, as `data/presentation/spell-art.json` names it |

The spell is the host's: `board.revealedActions`, the actions already played, which `presentation.js` passes on.
No private intent is ever shown: a slot not yet played, the player's own included, has no portrait, whatever the
player has drafted. A portrait that fails to load is hidden and leaves no gap.

**Does it hold "a picture never carries a fact alone"?** Not to the letter. With the pictures hidden, the strip no
longer shows which spell a slot cast: the fact is spoken (the entry's name) and one tap away (Order, "Revealed ·
Strike"), and the field and the journal show the cast too, but it is not written beside the picture. The brief takes
it as the rule's one exception, named, since the strip has no room for a name at 320 and the fact is not lost to
anyone; the choice is the owner's (**Left**).

### States

- **First paint**: not reached: the strip fills after the page, on the host's order.
- **Empty**: before the order is set, "Set once both teams have picked their tempos" in place of the strip, and no
  portrait (seen on `tempo-reference`).
- **Loaded**: the slots in order, a tick and a portrait on each slot played, as filmed.
- **Waiting**: a slot not yet played shows its place badge and no portrait; its portrait comes when the host's
  stream reveals its action, never on a clock.
- **Error**: no state of its own: a portrait that fails to load is hidden, the entry keeps its name and its spoken
  spell.
- **Offline**: `#connection` and the field dimmed; the strip keeps what it holds, and reveals nothing new.

### Motion

None: a portrait appears with its slot's reveal, in a room held by its `width` and `height`. How a newly revealed
order is read on the field is the battle craft's.

### Less motion

None.

### Accessibility

- **Focus**: unchanged: Order, then each slot's entry in the order of play, then the field and the spellbook.
- **Names**: the portrait's `alt` is empty; the entry's name carries the spell: "Creature 1, of your team, position
  1, …, revealed Brace, highlight on the field" (its form, read in the code: the sheet cannot say it). axe finds
  nothing at either width on P6's walk.
- **Announced**: nothing new: a newly revealed order is read on the field and in the dock's card, as today; a
  picture says nothing.
- **Targets**: 27 controls at 390 and 25 at 320 on P6's walk, none under 44 px, as on `main`.

### Cost

- **Bytes**: 0 before any scroll of the page. The screen draws 8 pictures (4 on `main`): the strip's revealed
  spells and the spellbook's 4. Each revealed spell's portrait comes from its 48 px file (568 to
  1,254 B each, P1's measure), once per distinct spell, and is shared with the spellbook's and the journal's. The
  page's total does not move: P2 counted the 24 and 48 px files (322,218 B against 327,680 B).
- **Largest paint**: not this screen's: the strip fills after the page's first paint.
- **Shift**: 0.10 at 390 and 0.06 at 320 on P6's walk, summed over the walk (0.02 and 0.06 on `main`): the 0.09
  more at 390 is the field's, after the Tempo sheet (the spellbook's **Left**), none on this screen. A slot's entry widens by the portrait
  when the host reveals its spell, an arrival, not a load: the picture's own room is held.

### Left

- The portrait widens each played slot by its 24 px: at 390 the second slot's side is now cut at the strip's edge
  ("Opponent ·", its tempo and initiative gone, whole on `main`), and at 320 the second slot shows "Crea" and its
  portrait. The strip scrolls sideways, and the cut words are in the entry's name and the order window: accepted
  as the price of the picture, unless the owner prefers the side's tempo kept over the portrait.
- **A choice for the owner**: the revealed spell's name is not written in the strip, only spoken and in the order
  window. Either the brief's rule takes a named exception for the strip (the brief's choice: the strip has no room for
  a name at 320, and the fact is one tap away), or the name is written under the creature's, at the cost of the
  side's words or the strip's height.
- The shift at 320 (0.05) is summed over the walk; whether a reveal's widening moves the strip under the player's
  finger is read on a strip of the order, not on this sheet.

## The inspection (`inspect`)

### Job

A creature read in its window: the player taps a slot of the order strip, then Inspect on the card that opens under
it (`#order-why-inspect`), after `order-revealed`. The same window opens from a creature tapped on the field and from
the upkeep. It shows the creature as the host gives it: its side, its health, energy, defense and initiative, its
conditions, its acquired mutations, its known spells and its last public action. It is the family's centred window
on a phone, so it carries the family's contract where a player reaches it most.

- **Filled action**: none: the window is read. Close, at its foot, is quiet; Explore Mutation Tree, Read action in
  History and the portrait's zoom are quiet too.

### Words

- **Order**: the portrait, the side ("YOUR TEAM") and the name, the round and "Current state"; the four tiles; the
  conditions; the acquired mutations and Explore Mutation Tree; the known spells and their note; the last public
  action; Close, pinned at the foot.
- **Budget**: 155 words at both widths (155 today, on UX12's walk). No word changes: part A moves none.
- **Small text**: on UX12's walk, before the floor, the smallest 9.17 px and 4 words under 11 px (the crit chip's
  "Precision only · d20" on a known spell); the tiles' labels (HEALTH, ENERGY, DEFENSE, INITIATIVE, at 9 px in the
  sheet) and the side's eyebrow (10 px) are in the floor's block too. Built, none under 11 px
  (`studio/browser/battle-windows.spec.js`); the critique reads it on the film.
- **The note**: the one under Known spells ("Catalogue reference. Known spells do not reveal a planned spell or
  its targets.") states what the window does not show, not a rule: it stays.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The creature's illustration in its present form, on the portrait button at the window's head (Brute's form for Creature 1). | 104 by 70 px, at both widths (under 620 px wide) | Which creature am I reading, and in what form? | `table/battle-art/evolutions/brute-base.webp`, the form's `artwork` the host names (`artworkFile`), the field's own illustration (ADR 0151) |
| Each known spell's portrait on its card (Strike, Pummel, Focus, Brace; Strike in view at 390, none at 320). | 40 by 40 px at 390 by 844; 24 by 24 px at 320 by 568 | Which spell is this, before its words? | `docs/art/spell-portraits/strike.webp`, and `pummel.webp`, `focus.webp`, `brace.webp` |

The portrait is a CSS background on a button, not an `<img>`: the measure counts it as a background, and its
oversize is not counted (**Left**). The spell portraits follow the spellbook's rule of 660 px (the opening); at 320
they are below the first screen and were not seen.

### States

- **First paint**: not reached: the window opens over the field, on a press.
- **Empty**: a creature with nothing to list says so in each section: "No ongoing effects", "No publicly acquired
  mutations.", "No known spells." (read in the code, `battle/src/inspection.ts`, not seen).
- **Loaded**: as filmed: Creature 1, 30/30, energy 1, defense 2, initiative 6; two DefenseBuff conditions from Brace;
  Brute acquired; four known spells.
- **Waiting**: none: the window sends nothing. When the host's stream changes the creature (a new snapshot), the
  window redraws what changed in place, without moving the scroll or the focus.
- **Error**: a creature the host no longer gives closes the window, and the focus goes to the receipt being read
  (`#reading-open`), else to the recap (read in the code, not seen). A record the host did not keep says so
  ("Conditions not recorded").
- **Offline**: `#connection` and the field dimmed behind the backdrop; the window keeps what it holds.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The inspection enters | A press on Inspect (the order's card), on a creature of the field, or in the upkeep; the page calls `showModal()`. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves) | `--motion-normal`, `--motion-enter` |
| The inspection leaves | Close, or Escape with the portrait not zoomed. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Durations](../ux-craft.md#durations) | `--motion-fast`, `--motion-exit` |

The family's form (the opening). The portrait's zoom opens and closes at once, as today: no beat. The strip
`inspect-window` (Escape, then Inspect again) filmed before the change shows the window whole from its first frame,
`0 animating` on every frame, and the gold focus ring on the portrait from 40 ms.

### Less motion

| Beat | Form |
| --- | --- |
| The inspection enters | A fade over `--motion-normal`, no rise. |
| The inspection leaves | A fade over `--motion-fast`, no fall. |

### Accessibility

- **Focus**: in on the window's first control, the portrait's button ("Show the illustration large"), as the strip
  shows; then the details region (`#inspect-body`, "Creature details", scrollable by keys), its buttons, and Close.
  Tab and Shift+Tab go round them. Escape closes the zoom first, then the window. On close the focus goes back to
  Inspect on the order's card, or to the creature on the field it was opened from; if that creature is gone, to
  the receipt being read, then to the recap (`battle/src/live.ts`).
- **Names**: the window is named by the creature's name (`aria-labelledby="inspect-name"`); the four tiles are hidden
  from a screen reader and said once in a sentence (`#inspect-stats`); Close is "Close inspection". axe finds nothing
  at either width on UX12's walk.
- **Announced**: nothing: the window is read where the focus is. A snapshot that changes the creature is redrawn
  without an announcement.
- **Targets**: 5 controls at both widths on UX12's walk, none under 44 px.

### Cost

- **Bytes**: 0 before any scroll of the page. Open, the window takes the illustration the field already draws (not
  measured whether it is a second request) and the known spells' portraits, the spellbook's files.
- **Largest paint**: not this screen's: the window opens after the page's first paint.
- **Shift**: 0.06 at 320 on both walks, and 0.02 and 0.10 at 390, summed over the walk: the 0.09 more at 390 on
  one walk is the field's, after the Tempo sheet (the spellbook's **Left**). The window's rise is a `transform`.

### Left

- **A choice the owner may refuse**: the focus lands on the portrait's zoom, the window's first control, as it did
  before. It stays: its name says what it does, and the creature's name is read with the window. The other choice
  is `autofocus` on the details region, so a keyboard player scrolls the details at once.
- The portrait is drawn at 104 by 70 px from a file 1,536 px wide (`brute-base.webp`, 314,646 B): over twice its
  size, and not counted by the measure, which reads `<img>` alone. A smaller declared file is the pictures' plan's
  ([the pages' pictures](../page-pictures.md#declare-a-picture)), not part A's.
- The window is 1,271 px tall at 320 and 1,130 at 390 in all; its body scrolls under a pinned head and foot. At 320
  by 568 the first screen shows the tiles, the conditions and the head of Acquired mutations; the known spells and
  the last action are below.
- The order strip's card (`#order-why`) is the frame's, [the match's brief](match.md); the walk reaches the window
  from it because it is the path a player taps on a phone.
- **M7, read at 700 by 900**: two words break inside themselves. The Initiative tile reads `INITIATIV` / `E`, and
  Pummel's name in Known spells reads `Pumm` / `el` beside its two chips. A name is written whole (the spellbook's
  rule); the tile's label and the card's head should make room (#1377). 320 and 390 do not break. Built in M7: the
  body is a container, and under 720 px of it the stat tiles go two a row; a tile's label and a known spell's name
  never break inside a word, the name's chips wrapping under it, as on the spell choice. Filmed at 700: `INITIATIVE`
  and `Pummel` whole, the tiles two rows (Known spells starts about 70 px lower, in the body's scroll); 153 words, as
  before.

## The journal (`history`)

### Job

Opened from the header's History after round 1, in Summary: the main moments, latest round first. The player
scrolls the rounds to find what was cast on whom. A spell's portrait in a cast answers "which spell was this?"
while scrolling.

- **Filled action**: none: the journal is read. Close, Summary and All events, a round's All events, Load
  earlier rounds and Latest are quiet.

### Words

- **Order**: the eyebrow and History; the rounds loaded; Summary and All events; the round, its mutations
  revealed, then each cast, actor, portrait and spell, and its outcome; the foot.
- **Budget**: 114 words at both widths (114 today). The pictures add no word.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The spell's portrait before its name in a cast's title (`Creature 5 → Strike`). | 24 by 24 px | Which spell was cast, while scrolling the rounds? | `docs/art/spell-portraits/strike.webp`, and `shock.webp`, `brace.webp`, `pummel.webp` |
| The same portrait in a cast's line under All events. | 24 by 24 px | The same. | `docs/art/spell-portraits/strike.webp` |

The acting creature gets no picture (the owner's answer 3): its name opens the row. The journal's 22 px today
becomes 24 px, sent from its own 24 and 48 px files.

### States

- **First paint**: not reached: the window opens over the field.
- **Empty**: "No public events received for these rounds yet." (read in the code, not seen).
- **Loaded**: the summary of round 1 as filmed, a portrait before each spell's name.
- **Waiting**: after Load earlier rounds, the rows it adds; their portraits arrive in their held room.
- **Error**: `#history-load-error`, an alert in the foot (read in the code, not seen).
- **Offline**: the journal keeps what it holds; a portrait not yet loaded keeps its room empty.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The journal enters | A press on History, on the bar or in Help's window, and the page calls `showModal()`. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves) | `--motion-normal`, `--motion-enter` |
| The journal leaves | Close, or Escape. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Durations](../ux-craft.md#durations) | `--motion-fast`, `--motion-exit` |

The form is the family's (the opening): a fade and the last 8 px of a rise, its backdrop fading with it. A portrait
appears in its held room when it arrives, with no beat. The strip `history-window` filmed before the change shows the
journal whole from its first frame; the strip after the change is the critique's.

### Less motion

| Beat | Form |
| --- | --- |
| The journal enters | A fade over `--motion-normal`, no rise. |
| The journal leaves | A fade over `--motion-fast`, no fall. |

### Accessibility

- **Focus**: in on Close (`autofocus`). Tab and Shift+Tab go round the journal's controls, Close to the foot's
  Latest and back; the field behind is inert. Escape closes it, as Close does. The focus goes back to History on
  the bar; opened from Help's window (under 360 px wide), it goes back to Help's History, Help still open; and if
  neither is left, to History on the bar, then to Help (the family, the opening).
- **Names**: the portrait's `alt` is empty: the row speaks the actor and the spell. axe finds 6
  `label-content-name-mismatch` at 390 and 3 at 320: the row's name begins with the visible words. Done (#1087): a
  cast line has no `aria-label`; "Creature 4 → Strike · Crit" is heard as "Creature 4 cast Strike, critical. Inspect
  event", the arrow and the chip are not read; "cast" and "critical" are written for the
  ear only.
- **Announced**: a row added by Latest is said through the journal's region, as today; a picture says nothing.
- **Targets**: 12 controls; 9 under 44 px at 390 and 7 at 320 (the revealed mutations' chips, a round's All
  events, Summary and All events); none under 24. Since #1029, the Summary and All events buttons, a round's All
  events button and a cast line are at least 44 px tall, at 320 and 390 (`battle-history.spec.js`). A revealed mutation is a line of
  text, not a control: it takes no tap.

### Cost

- **Bytes**: 0 before any scroll of the page. Open, the window takes 3,528 B: the 4 distinct portraits from their
  48 px files, against 7,712 B today from the 80 px files.
- **Largest paint**: not this screen's: the window opens after the page's first paint.
- **Shift**: 0.39 at 390 and 0.25 at 320 on P6's walk (0.30 and 0.25 on `main`), summed over the walk; the 0.09
  more at 390 is the field's, after the Tempo sheet (the spellbook's **Left**). The rest is the round's end moving the frame (the match's
  brief), not the journal's rows. Each portrait's room is held.

### Left

- One element animates at rest (`animating` 1 at both widths on UX12's walk, at 390 alone on P6's): the measure
  does not name it. The critique names it; until then it is not counted as the journal's. It is not the window's
  entrance, which ends in `--motion-normal`. Done (#1087): it was the new round's announcement (`#round-toast`, 2.6 s)
  playing on beneath the journal; a window over the field now stops it (the docked sheets and the turn order's reveal do not),
  and it stays in the page for a screen reader. The journal's 9 and 7 targets under 44 px were already dealt with on
  `main` (#1029), and its text is 11 px at the least.
- **Shift on UX12's walk**: 0.39 at 390 and 0.11 at 320 on one walk, 0.30 and 0.19 on the other, summed over the
  walk. The window's rise is a `transform` and moves no layout, so it adds nothing to the measure.


## The match's result (`match-result`, `match-won`)

### Job

The match is over: the result opens by itself once (ADR 0145), when the last result has been read, over the field,
or from Match result in the dock. It says how the match ended, the verdict, its reason and (UX12b) the blow that ended
it, then each team's standing, the battle report, and the ways on. S11 gives it a head: the ground after Crushing
Stomp. `match-result` is a loss: Walker concedes in round 2 against the bot. `match-won` is a win: the friend concedes
in round 1, so no battle report shows.

- **Filled action**: Rematch against a bot (the loss), Invite to rematch against a friend (the win); a tutorial's end
  fills Play again or Leave the tutorial instead. Filled 1 on both screens at both widths. Replay the match, Lobby,
  Report or suggest and the × are quiet.

What UX12b adds, from what the host recorded:

1. **The focus goes to the heading.** On every opening, by itself or from Match result, the focus goes to the
   verdict (`#match-title`, focusable by script only), the owner's answer on #1076: a key held from the last OK lands
   on words and starts no rematch. Tab goes on to the ×, the report, the filled action, Replay the match, Lobby,
   Report or suggest, in the window's order (the family). Closed, the focus goes back to Match result.
2. **The blow carried into the verdict.** A match ended by elimination writes one line under the reason, from the
   host's feed: the last `CombatActionResolved` before `MatchEnded` whose changes mark a creature defeated, named as
   the journal names them: "Creature 5's Strike defeated Creature 3." (two defeated: "… defeated Creature 3 and
   Creature 2."). A concession, a timeout or the round cap writes none: the reason says who conceded or why. A feed
   that does not hold that entry writes none; the page never infers it from health. The line is read from the live
   feed, which holds the match's last round, the owner's answer on #1073: it is written before the window opens, and
   nothing waits on the seat's whole feed, which only the battle report reads.
3. **Who conceded, in a player's words.** In a seat's own view the other seat is "your opponent", never "Player 2"
   (`table/outcome.js`, which the classic table shares): "Your opponent conceded · you win." and "You conceded ·
   your opponent wins."; a replay keeps the seats' names.
4. **Read with the pictures hidden.** The verdict, the reason, the blow's line and the filled action are text on the
   band's soot room, readable at 4.5:1 at the least with no painting; the tone is never the only sign (the verdict is
   the word). The dialog is described by the reason and the blow's line (`aria-describedby`).
5. **Once.** A repeated snapshot does not open the result again once closed (today's `open()`), nor rewrite the blow's
   line.

### Words

- **Order**: the eyebrow (MATCH COMPLETE · ROUND 2), the verdict, its reason, the blow's line; each team's standing;
  the battle report; the filled action, Replay the match, Lobby, Report or suggest.
- **Budget**: 112 words at both widths for the loss (112 today), 35 for the win (35 today): "Player 2" becomes "your
  opponent", word for word. A match ended by a blow adds its line, at most 9 words; not filmed.
- **The words**: as in 2 and 3 above. "Defeated" is the journal's word; no rule is restated.

### Pictures

| Picture | Drawn at | Answers | From |
| --- | --- | --- | --- |
| The ground after Crushing Stomp as the window's head, the verdict on its dark end, as S11 built it (both screens). | 352 by 117 px | How did it end? The ground the last blow left. | `docs/art/sources/pages/scenes/crushing-stomp-aftermath.webp` |
| The creature of the match in the battle report (the loss only; the win has none, nothing was cast). | 64 by 64 px | Who carried the match? | `table/battle-art/base-creature.webp`, or the creature's own illustration under `table/battle-art/` |

The band is 282 by 94 at 320, 352 by 117 at 390, and holds its room in `--soot` with or without the painting. No new
picture; every fact stays written beside its picture, and both `alt` are empty.

### States

- **First paint**: not reached: the window opens over a field already drawn.
- **Empty**: cannot be: a finished match always has its verdict and its two teams. A win in round 1 has no report,
  as filmed.
- **Loaded**: as filmed: Defeat, "You conceded · …", 3/3 and 3/3, the report, Rematch; Victory, "… conceded · you
  win.", Invite to rematch. Built, the focus on the verdict (#1076), with no ring: a heading is no control (held by
  `battle-live.spec.js`).
- **Waiting**: the filled action, once pressed, says Starting… on itself (`battle/src/match.ts`); the focus stays on it.
- **Error**: a refused rematch says why under the ways on; the verdict stays (read in the code, not seen).
- **Offline**: the window stays open on what it holds.

### Motion

| Beat | When | Moves | Pattern | Token |
| --- | --- | --- | --- | --- |
| The result enters | The match is over and its last result read (the host's stream), or a press on Match result; the page calls `showModal()`. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves), [Little victories](../ux-craft.md#little-victories) | `--motion-normal`, `--motion-enter` |
| The result leaves | The ×, Escape with no zoom open, or a way on. | `transform`, `opacity` | [A window that enters and leaves](../ux-craft.md#a-window-that-enters-and-leaves) | `--motion-fast`, `--motion-exit` |

The family's form, built by UX12; UX12b adds no beat. The last blow itself plays on the field before the window, the
battle's (`table/battle-timing.js`). The band does not move by itself.

### Less motion

| Beat | Form |
| --- | --- |
| The result enters | A fade over `--motion-normal`, no rise. |
| The result leaves | A fade over `--motion-fast`, no fall. |

### Accessibility

- **Focus**: on the verdict (1 above); held by Tab; Escape closes the report's zoom first, then the window;
  back on Match result.
- **Names**: the window is named by the verdict (`aria-labelledby="match-title"`) and described by the reason and the
  blow's line, so a screen reader landing on the verdict hears "Defeat, You conceded · your opponent wins." first. axe
  finds nothing at either width.
- **Announced**: nothing more: the window is read where the focus lands.
- **Targets**: 12 controls, 6 under 44 px on the loss (the report's rows), 5 and none under 44 on the win; none under
  24. Overlaps 3 at 320 and 4 at 390 on the loss, 0 on the win.

### Cost

- **Bytes**: the band's 716 px file on a phone (16,084 B), lazy; the loss's report creature as before.
- **Largest paint**: not this screen's: the window opens after the page's first paint.
- **Shift**: 0.25 at 320 and 0.29 at 390 on the loss, 0.02 and 0.01 on the win, summed over the walk. The blow's line
  is written before the window opens, so it moves nothing in it.

### Left

- The owner's answers (2026-11-22, #1076). Changed and built: the focus on the verdict, not on Rematch. Kept: "your
  opponent" in place of the friend's name. The blow's line from the live feed (#1073, built).
- A match ended by a blow and both results with their pictures hidden are not filmed: `battle-live.spec.js` holds
  them (a feed with the deciding blow; images refused). A walk that ends a match by a blow is a later walk's.
- A defeat by an effect at a round's turn (a bleed) writes no line: the journal names it. Whether the host should
  name the deciding entry in its outcome is the host's (`docs/tabletop/battle-ux-parity-plan.md`).
- The report's creature is sent over twice its size (oversized 1 on the loss), as before: the battle's intake.
