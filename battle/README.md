# Phaser battle presentations

Two Phaser pages: a viewport-bound visual experiment at `/battle-lab`, isolated from the actual `/play` client,
and `/battle`, the opt-in complete game loop for one authenticated seat (ADRs 0125–0128).
Pinned Phaser 4.2.1 + TypeScript, bundled locally with esbuild. [ADR 0123](../docs/adr/0123-prototype-the-arena-as-an-isolated-presentation.md)
records the choice; the [delivery plan](../docs/tabletop/browser-battle-plan.md) covers live integration.

## Build and run

From the repository root (Node 22 and .NET 10):

```bash
npm --prefix battle ci --ignore-scripts
npm --prefix battle run build
dotnet run --project src/DownfallArena.Cli -- table --lobby
```

Open the printed host URL at `/battle-lab`. For a static preview after building:
`python3 -m http.server 8765`, then `/table/battle-lab.html` on that server.
For the horizon study, open `/battle-lab?study=horizon` (static preview: `/table/battle-lab.html?study=horizon`).
Use **Enter round 2** and the subsequent even-round buttons to advance. **Reset scene** returns to round 1.
The right leg of the arch and its span collapse at 2. At 4 a section of the far ledge gives way between the teams.
Storm clouds gather over the collapsing city at 6, and the remaining pier falls at 8.
The eclipse splits at 10 and wide chasms cut through the center of the floor at 12. Another fissure opens on each later even round.
The live battle uses the displayed round. Odd rounds keep the previous damage. Reduced motion and replay navigation
show the settled view. The additional WebP tiles load on demand, starting one round before their reveal.

Rebuild after changing TypeScript or the imported shared table modules; there is no watch server.

`build` type-checks and emits `table/battle-build/game.js`, `live.js` and the effects kit `fx.js` (below), legal
comments and the Phaser MIT license.
Output is ignored, never committed. CI builds before route/browser tests. Docker uses a Node builder
stage and copies only the bundle/notices into the .NET runtime alongside the local WebP assets.
No CDN, remote fonts or browser package downloads are needed at runtime.

## Boundaries

- `src/main.ts`: opens the sample action (`src/lab.ts`) or, with `?bench`, the effects bench (`src/bench.ts`).
- `src/lab.ts`: accessible DOM controller, input, dialogs, lifecycle and optional synthesized sound.
- `src/bench.ts`: the effects bench and its film clock (below). Laboratory bundle only.
- `table/battle-bench.js`: what the bench lists and the frames it presents, from the fixture. No rule.
- `src/scene.ts`: Phaser scene, local assets, creature figures, cancellable tweens and camera effects.
- `src/body-motion.ts`, `src/view-shake.ts`, `table/battle-motion.js`: how a figure loads, strikes, is struck,
  falls and breathes, and how the view trembles ("The movement", below).
- `src/ground.ts`, `table/battle-ground.js`: the fog and the embers at rest, the depth of the far layers when the
  view moves, and the eclipse's light answering a blow ("The ground", below).
- `src/types.ts`: presentation types only.
- `src/spell-effects.ts`: bounded, cancellable vector motifs for confirmed spell outcomes, and the beats of a
  staged spell, handed to the effects kit (below).
- `src/fx/`: the effects kit, one file a primitive. It is built as its own bundle, `fx.js`. The engine is not in
  it, and no other bundle holds it.
- `src/fx-loader.ts`: fetches the kit after the first frame.
- `table/battle-staging.js`: reads a card's `staging` into beats, or into nothing, which means the motif.
- `data/presentation/spell-art.json`: each spell's visual family, motif and delivery, published by the builder
  and served on the card; `table/battle-playback.js` reads it off the card, with neutral and fizzle fallbacks.
- `table/battle-art.js`: audited sprite manifest, the body and accents a creature's acquired packages give it (read off the
  catalogue's packages, authored in `data/presentation/mutation-art.json`), and mirrored geometry.
- `table/battle-lab-state.js`: the deterministic sample state machine, which carries the one action it offers,
  and the cancellation generation.
- `table/battle-layout.js`: the portrait/landscape geometry, shared by the Phaser figures and the HTML hit
  targets so the two cannot drift.
- `table/battle-lab-fixture.js`: fictional before/after frames. Never import this into a live adapter.

The `table/` modules are plain JavaScript so `node --test table/*.test.js` covers them without a build:
the TypeScript imports them and owns Phaser and DOM integration.

No rules, legality, damage or random resolution are reimplemented here. `/battle-lab` keeps its fixture
and makes no API requests. `/battle` is the opt-in live entry point: choose an accepted seat, inspect its
board, and complete planning, combat, review and replay. `/play` remains the classic alternative. It shares [`table/presentation.js`](../table/presentation.js)
with the table. [ADR 0125](../docs/adr/0125-read-one-authenticated-seat-in-the-live-arena.md) describes
seat discovery, explicit viewpoints, read-only transport, arrival behavior and recovery.

- `src/live.ts`: live DOM adapter and lifecycle; no lab imports.
- `table/battle-live.js`: snapshot adapter and fenced polling/SSE connection.
- `table/battle-playback.js`: bounded confirmed-action queue; pure historical frames, motifs and cancellation.
- `table/battle-history.js`: public recent-event journal, independent of playback; `src/history.ts` renders its accessible drawer.
- `table/battle-seats.js`: read-only capability discovery and return links.
- `table/battle-layout.js`: shared geometry for 1v1, 2v2 and 3v3.

Opening combat controls acknowledges the visible asking. Explicit confirmation sends Action, Intent or
Target through the existing transport; inspection alone remains read-only. `table/battle-combat.js`
fences drafts and pending commands, while `src/combat.ts` draws their accessible controls.
[ADR 0126](../docs/adr/0126-answer-combat-questions-in-the-live-arena.md) records this extension.
Invitation acceptance stays at `/play`.
401/403 clears private content; a transient failure labels the last snapshot stale. A hidden page
stops and clears its display, then reconnects from a new snapshot. The host's existing reads mark an
accepted seat as arrived, which may start a waiting match.
The live bundle measured 1,556,136 bytes uncompressed in AU14 (425,910 with local gzip). Four creature WebPs total 1,212,726 bytes,
plus the eclipse background; the old three-frame sheet is no longer loaded. Device performance and transfer compression remain to be measured before release.
The build enforces raw/gzip bundle and initial-art budgets (A8); transfer compression and physical-device
performance still require release measurement.

## Verify

```bash
node --test studio/*.test.js table/*.test.js showcase/*.test.js
npm --prefix studio/browser ci --ignore-scripts
npm --prefix studio/browser exec -- playwright install chromium
npm --prefix studio/browser test -- battle-lab.spec.js battle-live.spec.js battle-combat.spec.js battle-playback.spec.js battle-loop.spec.js battle-history.spec.js battle-guidance.spec.js battle-upkeep.spec.js battle-spellbook.spec.js battle-mutations.spec.js battle-evolution.spec.js battle-tempo.spec.js battle-pacing.spec.js battle-growth.spec.js battle-order.spec.js battle-targets.spec.js battle-inspection.spec.js battle-services.spec.js battle-parity.spec.js battle-reactions.spec.js battle-tutorial.spec.js
dotnet build
dotnet test --no-build
dotnet format --verify-no-changes
```

The browser suite checks actual Phaser startup, both orientations, 320px width, 44px target bounds,
no document scrolling, rotation, all three outcomes, cancellation/reset, keyboard/skip, reduced motion,
2× settings, missing-art fallback and no API requests. Route tests verify WebP binary handling and the
packaged bundle. Screenshots in the delivery plan come from the actual .NET host.

The lab remains one authored action. The live scene plays the host's confirmed before/after frames in
sequence, including damage, recovery, energy, conditions, fizzles and defeat. Skip, opening combat controls,
resize and connection interruption return immediately to the current snapshot. First loads and hidden-tab
returns never replay history. Legacy events, and one read bringing more than twelve actions, use confirmed
text on the latest board. Result details remain available in an accessible overlay. Both pages use four audited forms with uniform scaling and explicit ground anchors ([ART-3](../docs/art/runtime-sprites.md)). Real-device Safari,
Android GPU/performance, screen readers and high zoom remain future acceptance.

A7 completes planning and the match result in the scene shell ([ADR 0128](../docs/adr/0128-complete-the-game-loop-in-the-arena.md)).
`table/battle-planning.js` fences mutation, tempo and tie drafts; `src/planning.ts` renders the private mutation tree
with explicit confirmation and a separate read-only reference (AU4). AU5 adds editable team tempo tabs and one
confirmation over the host's sequential questions, with simultaneous reveal still owned by the host (ADR 0135).
`table/battle-match.js` and `src/match.ts` provide two-round upkeep/aftermath review,
concession, the host outcome and a manual whole-match replay. Replay steps distinguish recorded action frames,
labelled reference frames and missing battlefield snapshots. `/battle?replay=<session>&seat=player2` opens a
finished recording off `GET /api/lobby/tables/<table>/replay`: any for the operator, by the admin panel's token or
the platform's sign-in, or a player's own game by their account. The lobby's finished games open it ([ADR 0156](../docs/adr/0156-replay-a-finished-game-in-the-battle-view-for-its-players.md)).

`node node_modules/playwright/cli.js test --config table.config.js battle.loop.js` (from `studio/browser`)
plays complete 3v3 games in both declarations, reads recorded sessions, and checks two independent seats'
simultaneous choices and concession against the real .NET engine.

## AU1: recent match history

The **History** button previews the latest public event and opens a chronological journal of the current
and previous round (up to 200 events). Expand an attack to read its caster, spell, targets, critical/fizzle,
applied effects, dropped targets and recorded before/after values. Upkeep ticks, public mutation reveals,
intent reveals, the turn order with each slot's tempo, skipped turns, aftermath and the outcome share the
same list; a round or phase beginning is a marker read in place. Creatures are named the way the scene names
them (the id only tells namesakes apart) and the outcome is read for this seat, although the feed names slots
the way the engine does. Unknown event payloads and unrevealed choices are never rendered; a generic notice
identifies unsupported event types. Missing action frames are labelled rather than inferred from the current board.

History is available from the header, planning/combat choices and action result. Opening it settles
playback without sending a decision or acknowledging a question. Command drafts and focus return on close;
expanded entries and reading position survive polling. New events follow the bottom only when the reader
is already there; otherwise **Latest** announces their count. First loads populate history without replaying
animations. Switching viewpoint, hidden tabs, lost access and renderer failure clear every journal surface.

This implements AU1 of the [UX parity plan](../docs/tabletop/battle-ux-parity-plan.md).
Automatic upkeep is presented by AU3b below; AU6 adds older-round loading, filtering and
recorded-event inspection below. The existing upkeep review remains available. This slice adds no domain
rules, transport contract or storage. Browser tests cover 320px portrait and short landscape, focus/drafts,
read-only access, deduplication, scroll retention and clearing on access loss. The real-host complete-match
journeys compare journal action identities against actual seat responses in both declaration modes.

AU1 captures from the real .NET host (seed 7, 3v3, at-activation; provisional artwork):
[desktop history](../docs/tabletop/images/battle-history/desktop.jpg) ·
[phone history](../docs/tabletop/images/battle-history/phone.jpg).

[ART-4](../docs/art/spell-vfx.md) supplies 44 spell profiles for confirmed-action playback, with distinct
physical, biological, elemental, necromantic and astral shapes. It preserves queue timing and accessible
outcomes; reduced motion bypasses all VFX. The browser playback suite also boots the production scene
in an isolated test harness to verify actual vector objects and their cleanup.

## AU2: objectives and contextual help

The command bar names the current objective: shared mutation picks, the creature choosing its tempo,
a tied group, an on-turn spell, a hidden intent, or targets for an already revealed spell. Waiting rooms,
opponent turns, sent choices, lost connections and recorded playback have separate instructions.
The **Help** button opens the current explanation and a four-phase round guide. The next mutation
round comes from `board.nextEvolutionRound`, and from `board.followingEvolutionRound` once this round's
mutations are revealed (`mutationSchedule` in `table/battle-growth.js`); the guide follows the catalogue's declaration mode, where
a stamp that names none plays hidden intents (ADR 0110), and names creatures the way the scene does.
**Read the rules** opens the official rulebook in a new tab, at the section the tip shortens (`/rules#tempo`) or,
with no tip, at the round (rulebook-plan.md R4); the build of the book refuses a link to a section it lacks.

Each instructional subject opens automatically once in each game, after playback and other dialogs have settled
([ADR 0142](../docs/adr/0142-teach-each-phase-once-per-game.md)). **Phase tips** in Game settings turns them on
or off for every new game; **Do not show phase tips in this game** mutes them for this game only (ADR 0140).
Help remains available from the timeline, planning/combat choices and settings. The subjects read are kept
per game, for the latest twenty games, under `downfall.arena.help.v1`; no seat, token, question or choice is persisted. Denied storage falls
back to the current page's memory. Opening Help preserves drafts, restores focus on close and never
acknowledges a question or sends a command. Access loss clears its text.

`table/battle-guidance.js` derives this read-only model; `src/guidance.ts` owns the native dialog.
The UI's pass label now says **Pass remaining picks**, matching the engine's existing whole-round pass.
The AU3b receipt precedes first-use tips; the mutation chooser is covered by AU4 below and team tempos by AU5.

`battle-guidance.spec.js` covers default-on first-use behavior, persistence, mute/reopen, pending commands,
waiting/access loss, playback boundaries, both declaration modes, short orientations and enlarged text.
`battle.loop.js` completes real-host matches in both modes with tips enabled. Other focused battle journeys
set an explicit returning-player preference so they continue exercising their original controls.

Real-host captures: [desktop help](../docs/tabletop/images/battle-guidance/desktop.jpg) ·
[phone help](../docs/tabletop/images/battle-guidance/phone.jpg).

ART-5 adds [mutation cues](../docs/art/mutation-cues.md): one dominant body selected from the displayed
acquired tiers, two branch slots and an owner-only capstone accent. `mutation-cues.ts` follows the figure
transform, retains static cues under reduced motion, and suppresses them if the requested sprite is missing.
The live suite checks all nine branch pairs and lifecycle behavior with the production scene.

ART-6 adds [playback polish](../docs/art/battle-polish.md): shared timings, live 0.5×/1×/1.5×/2× playback and
opt-in synthesized sound. `audio.ts` owns one short voice, cancels pending resumes, and is shared with the
lab. Reduced motion keeps a 650 ms readable result at every speed. The playback suite exercises the
production audio owner and instrumented browser audio alongside the renderer.

## AU3a: recorded ordinary energy

New matches include **Round start · energy** in History, with each recipient's actual gain, before/after
energy and base/passive request amounts. Zero gains are visible. These facts are captured before ongoing
energy, healing and bleed; a creature killed afterward retains its earlier receipt. Journal reads remain
read-only and deduplicated. Old recordings and resumed legacy matches have no ordinary-energy receipt;
the UI does not invent one from the default allowance. See [ADR 0132](../docs/adr/0132-record-ordinary-round-energy-without-renumbering-old-tables.md).

## AU3b: automatic upkeep receipts

Once human arrivals clear, the battle view presents one grouped **Round 1 · Start** receipt. Each observed
round transition gets the same receipt, after confirmed-action playback finishes and before a phase tip.
An open reference or command draft delays it; Continue and Escape only dismiss presentation. Reading it
never acknowledges an asking or submits a choice. A first visit to an advanced match does not replay old
round announcements; the next observed round does. Catch-up keeps the latest round, not a queue of old popups.

`table/battle-upkeep.js` combines only public ordinary-energy and ongoing-effect events by their own
round IDs. Ordinary gains show before/after energy and base/passive requests, including zero. Ongoing
energy, healing (including capped zero healing), then damage follow the engine's order. The receipt waits
for the ongoing event so it does not announce half an upkeep. Missing ordinary energy in a legacy feed
is explicitly unknown. Neither catalogue defaults nor current boards supply historical totals. No-tick
rounds still show their ordinary grants. Expired conditions are not reconstructed as current effects.

Creature links open the existing **current** inspection, including present condition durations; this is
labelled separately from the historical receipt. History and round review retain the facts after dismissal,
and replay uses the same tick extraction and wording, preserving zero results and legacy missing-data text.
AU7 still owns paced aftermath/upkeep choreography.

`src/upkeep.ts` renders a native modal with a scrollable body and reachable Continue button. Polls preserve
nodes and focus. Viewpoint changes, hidden tabs, access loss and renderer failure erase the receipt and
inspection. `sessionStorage` key `downfall.arena.upkeep.seen.v1` keeps at most 32 table/seat round high-water
marks, never tokens, questions, choices or event facts. These prevent duplicate announcements on reconnect
and reload in the same tab; blocked storage falls back to memory. A new browser tab can announce its first
round once. Marks record presentation, not a host acknowledgement. `sessionStorage` key `downfall.arena.arrival.v1`
is the lobby's cue (`table/arrival.js`, UX9): the line of the game its featured space opened, with that address's
seat tokens and when, which the dock's headline shows from the start of discovery until the board arrives. It is
spent once read for its table, and stale after a minute.

`battle-upkeep.spec.js` covers arrivals, recorded amounts, zero healing, inspection, History, deferred drafts,
closing-action boundaries, legacy data, reconnect/reload, access loss, renderer interruption, 320px portrait,
short landscape and 200% text. Real-host journeys in both declaration modes read every new-round receipt
before answering and still verify that presentation sends no command or acknowledgement.

Captures: [real-host opening receipt, desktop](../docs/tabletop/images/battle-upkeep/desktop.jpg) ·
[phone receipt with non-default/passive/zero fixture values](../docs/tabletop/images/battle-upkeep/phone-fixture.jpg).

## AU6: filter and inspect match history

History filters by loaded round, involved creature (caster or recipient), team and event kind, using
public event fields rather than parsed narration. A filtered-empty result is distinct from no events,
a failed history request or the beginning of available history. The header counts unread public events;
Latest clears filters and returns to the recent window. Reading history never acknowledges a covered
live question or submits a decision.

**Inspect event** opens a separate read-only pane: caster/spell, targets/result, applied effects,
dropped targets and recorded changes. Previous/Next follows the filtered events; Before/After displays
sanitized creature stats and condition durations from that event's exact boundary snapshots. Missing
snapshots are explicitly unavailable, even when current creature stats exist. The live battlefield
underneath continues to update; the inspection stays on its selected event until the player navigates
or returns to Latest. Closing returns focus and preserves the command draft. This is manual journal
inspection; AU7 still owns playback pacing.

**Summary** is the view History opens on: one card a round, the latest first, with the mutations revealed,
each spell in order with its caster's side, a Crit or Fizzled mark and its applied effects (four, then a count),
the creatures defeated, the turns skipped and the result. `historySummary` builds it from the same public rows,
so it never says more than the journal. A cast opens its own inspection; a round's **All events** opens the full
journal filtered to it. The reader's choice of view is kept on the device (`downfall.battle.history-view.v1`);
an inspected event is always read in the full journal. While the summary is open every loaded round is on
screen, so new events are read at once. On a phone the closed launcher marks unread events with a dot, not a
count: two rounds hold fifty events.

**Load earlier rounds** explicitly calls the existing selected-seat `history()` read from zero. Its
response only replaces the reading page: it cannot rewind the live cursor, board, options or playback.
Requests are single-flight and generation-fenced after close, Latest, viewpoint/access loss and hiding.
403/401 still clear the whole seat through the connection. No other seat or unrestricted trace is read.
Unknown and unrevealed planning payloads are excluded before normalization; nothing is persisted.

The live cache holds at most 200 events from the current/previous round; an open reading page holds at
most another 200. A selected event is pinned within that page's cap across rollover. Polls preserve
existing DOM nodes, disclosures, focus and scroll; older-page loading never auto-reads incoming events.
At most 200 list rows and one inspection are rendered. Very large rounds may span multiple pages;
filters describe the loaded page, not a whole-match server search.

Long-session measurement on this workspace: **10,000 action events / 100 rounds / six creatures**,
115 ms initial normalization, 64 ms earlier-page normalization. The serialized view model was
1,130,268 bytes (including repeated references serialized as `rows` and `all`; this is not a heap
measurement). Cache caps remain 200 + 200 regardless of session length. The existing full-history
response was **19,268,091 bytes** in this synthetic case: the UI cache is bounded, but transfer and JSON
parsing still scale with the entire feed. Pagination on the same seat-filtered endpoint is the measured
follow-up for sessions of this size; it must retain the examined-entry cursor semantics and privacy fence.

Validation includes late older reads after newer live events, reload, failed loading/retry, exhausted and
filtered-empty states, stale response cancellation, pinned exact values after rollover, loss of access,
200-row rendering, both declarations' final attacks, and the existing command/receipt/playback journeys.
Captures: [desktop, recorded-event fixture with live rollover](../docs/tabletop/images/battle-history-review/desktop.jpg) ·
[phone, final attack from the real host](../docs/tabletop/images/battle-history-review/phone.jpg).

## AU4: compare offered mutations

The mutation phase opens its private tree by itself once the board is clear: after the upkeep receipt, the
turn order and a first-use tip ([ADR 0138](../docs/adr/0138-open-the-mutation-tree-with-the-mutation-phase.md)).
A pick that leaves team picks keeps the tree open on the next creature with offers and its remaining picks;
the last pick or a pass closes it. A note opens the tree and scrolls with it: a token per pick of the phase (filled while unspent)
and the count left; when fewer picks remain than creatures that could take one, a line says the player chooses which
mutate now, one pick each, and that later Mutation phases bring new picks for any of them (`pickPlan`). Tap an eligible ally, or use **Mutation tree** after closing it, to reopen.
The graph docks below the scene on phones and beside it on wider screens, always at its full height: there is
no Expand or Compact. Its header holds **Full mutation tree** and **Pass remaining picks**; Help and History stay in
the field's header, which a docked sheet leaves in view. A short portrait keeps the confirmation in reach by letting
the creature tabs give way: tapping a creature on the field switches the recipient there. Each selectable node corresponds to an offer from the host. Acquired paths and connections
use catalogue prerequisites, including shared capstones. Unknown offers stay selectable by id.

Selecting a branch previews its initiative, its spells as compact spell cards, passives and what it opens. Phaser previews
available art only for that creature in the private command. Public inspection and replay keep their
recorded forms. Confirm spends one team pick. Switching creatures clears the draft, and passing requires
explicit confirmation for all remaining team picks. **Full mutation tree** opens the whole tree full
screen ([ADR 0146](../docs/adr/0146-one-full-mutation-tree.md)), on the mutation in hand when one is drafted,
with nothing selected otherwise; an offer can be chosen from its card there, by a **Choose** under its name that
stays pinned to the top of the card while its spells scroll. AU8 also exposes a public reference outside this phase.

`table/battle-mutations.js` supplies the host-filtered offers. `src/mutation-tree.ts` draws the graph
and `src/mutation-scene.ts` projects the private preview. The existing planning controller still owns acknowledgement,
host legality checks and duplicate/stale-command protection. `battle-mutations.spec.js` covers
comparison, late offers, recipient changes, passive capstones, missing content, effective budgets,
poll stability, pending acknowledgement and small/landscape layouts. `battle.loop.js` exercises the
chooser in complete real-host matches, including two-seat private choices.

Original AU4 card layout: [desktop](../docs/tabletop/images/battle-mutations/desktop.jpg) ·
[phone](../docs/tabletop/images/battle-mutations/phone.jpg).

## AU5: team tempo drafts

The team's tempos open by themselves with their phase, once per asking, and dock where the mutation sheet docks:
a sheet under the field on a phone, a panel at its side on a wider screen
([ADR 0150](../docs/adr/0150-open-the-team-tempos-with-their-phase.md)). Closing them leaves **Team tempos** in
the dock. They show a tab for every remaining eligible creature, wearing the tempo drafted for it (Instinct's bolt
in gold, Precision's star in blue, or "Not chosen"). Choose Instinct or Precision for each from two tempo cards,
return to edit any tab, then **Confirm tempos** once. The creature in hand carries the spell choice's energy chip,
and its known spells are the spell choice's cards, with the Precision crit chance on their crit chip. Current
creature guidance and catalogue-only values are labelled apart. The footer stays reachable while the choices and
cards scroll.

`table/battle-tempo.js` owns the draft and frozen batch; `src/tempo.ts` owns the tabs and references. The first
acknowledged creature's timing includes the team's draft time. Each later asking is acknowledged before its
write. A refusal, uncertainty or interruption stops automatic progress; accepted choices remain visible and
continuation requires another explicit confirmation after a fresh seat read. Hidden pages, seat changes and
reloads discard local drafts. No opponent choices or public history are altered before the host reveal.

`battle-tempo.test.js` exercises protocol interleavings; `battle-tempo.spec.js` covers actual controls,
references, errors, keyboard navigation, mobile layout and screenshots. `battle.loop.js` verifies full games
in both declarations and opponent privacy across a partial batch, reload and completion on the real host.
See [ADR 0135](../docs/adr/0135-draft-team-tempos-before-sequential-confirmation.md).

## AU9: compact grouped spellbook

The spell choice opens by itself on the player's turn, once per asking and only on an unobstructed board, and docks
beside the field as the mutation choice does: a sheet under it on a phone, a panel at its side on a wider screen
([ADR 0149](../docs/adr/0149-open-the-spell-choice-with-the-players-turn.md)). Closing it leaves **Choose spell** in
the dock. Groups follow the spell types in the order the host serves them (the domain's: attacks first). Right under
the acting creature's name, three chips say what it plays with: its place in the turn order, its tempo (Instinct or
Precision, with the rule in its title) and the energy it has to spend. Nothing sits above the name, and no context
line, sentence or toggle under the chips: the round and phase are in the field's header, and choosing then targeting
is what the panel shows. Only a hidden intent, whose targets come later, keeps a sentence. The spells are the one
scroller: the panel itself never scrolls, so a long swipe cannot carry its header out of sight.

Combat choices group the current creature's known/offered spells by the served card type, with family
accents from the shared talent palette. Compact cards show cost (including zero), positive critical chance
and availability. Current question guidance supplies current chances and unavailable reasons when present;
catalogue-only chances are labelled. An offered hidden intent that lacks energy remains selectable with
its shortfall and possible fizzle. Card cost, colour and ownership never create or revoke host offers.

The spellbook shows two spells a row at every width, the side panel included (UX12 P3, `docs/art/journeys/windows.md`). Each card is a
face in its column: the portrait and the whole name (wrapped, never cut), the targeting, the cost and crit chips on
their own row, the availability, and each effect line as its icon and the host's numbers (`CardMark.Figures`: `3`,
`+1 · 3`), its words kept for a screen reader. The button is named by those words, the name first. The card in full
(the effect lines in words, the crit chance and what it holds for, the crit note) is read on the chosen card above
the foot (`src/target-preview.ts`), before Declare spell. A portrait is 24 px, in the card's head, on a screen under 660 px
tall in portrait. Otherwise it is 40 px, beside the name and targeting. Each size has its own files
(`SPELLBOOK_PORTRAIT_SIZES`). Unknown catalogue entries keep their raw identity and remain playable
when offered. Actor, round, phase, tempo and energy stay beside the scrollable list; the explicit declaration
footer stays outside it. In at-activation mode, selecting still opens field targeting and casting still needs
confirmation. Double-tapping a card never submits a spell.

Each card is the shared spell card (`src/spell-card.ts`, ADR 0146) built of spans inside its button, in its
`brief` form: the crit chip holds the current tempo's chance when the host's guide gives one, the catalogue's
otherwise, always as a percent and never as a die's face ([ADR 0208](../docs/adr/0208-say-a-chance-as-a-percent-in-the-app-and-leave-the-die-to-print.md)).

A spell's words open in place, without picking it (F4 of `docs/tabletop/first-playtest-plan.md`; the brief is
`docs/art/journeys/windows.md`, "A spell's details, opened from its face"). Each face stands in a cell with an (i)
after it, a control of its own named "Details of <spell>", laid over the face's bottom right corner; each
reference card of the Tempo sheet and each spell of a mutation's preview carries the same (i) in its head.
`src/spell-detail.ts` opens the one window they share, `#spell-detail-dialog`, a window of the family
(`src/windows.ts`): the same spell card in full, with the chips of the place it was opened from, the crit note and
`Learned from <mutations>` (`learnedFrom`, `table/battle-spellbook.js`: the creature's acquired mutations whose
package lists the spell, as the host served both; a starting spell has no line). Under 760 px it is a sheet at
the screen's foot, never taller than the docked sheet it covers; from 760 px it stands beside the docked choice,
over the field, level with its face, where it covers no other choice. Where a mouse hovers, from 760 px, resting
`--motion-rest` on a face of the spell choice shows the same element without the focus; it stays while the
pointer is on the face, on the detail or between them, and goes on Escape, on a scroll or on a click. A poll
draws the open detail again in place; a place that draws its cards again calls `sweepDetails`, which closes a
detail whose (i) is gone.

`table/battle-spellbook.js` derives the reference; `src/spellbook.ts` owns keyed HTML rows. Availability polls
update existing nodes, preserving focus, scroll and card positions. The same asking retains
browsing when returning from field targets. A new asking, creature, seat, hidden page or access loss clears
the reference and its local state. Nothing is persisted. Group/type fallback never guesses from effect prose.

`battle-spellbook.spec.js` covers a late multiclass hand, long names, zero cost/no critical, unavailable and
unknown cards, energy plans, two columns, the chosen card in full, the 24 and 40 px portraits, stable geometry/focus/scroll through polls, changed creatures,
explicit confirmation, access loss and short portrait/landscape layouts. Existing combat and real-host
journeys continue exercising the same decision protocol. AU10 adds selected-target previews below.


## AU7: pace results and round turnover

Match settings (the gear in the header) select **Step** (default) or **Auto**; the choice
is independent of Help, reduced motion and animation speed. A new game starts from the player's **Game
settings** (under the player's name in the account menu, or in the main menu when signed out; kept with the
account when signed in, in the browser otherwise; Step, 1×, tips on by default), and the match settings change that game alone ([ADR 0140](../docs/adr/0140-keep-game-settings-with-the-account.md)).
**Skip all** is offered while two or more results remain, never while an incoming action waits for its OK
([ADR 0141](../docs/adr/0141-never-hold-the-player-s-own-cast.md)).
Every incoming action, in either pace, animates and then holds its exact applied frame until the player's
**OK** (**Next** while more follows); only then comes the next action, the turnover or the live board
([ADR 0139](../docs/adr/0139-confirm-every-action-before-the-next-choice.md)). The player's own casts
move on by themselves in either pace; Step holds the turnover receipts (aftermath, upkeep, result) for **Next**,
Auto plays them by itself. While results remain, the action, mutation and
result entries are withdrawn and nothing opens by itself. **Skip all**, rotation (an orientation change, not every resize), a motion/speed change or
connection loss immediately restores the authoritative board. Results that arrive while a dialog
covers the board queue behind a held item (an incoming action, or a receipt in Step); otherwise they settle rather than play unseen. While results are read the dock is one card, in the dock's own row so the field never resizes: whose action
it was (opponent's, the player's own, or a round summary, with how many more follow), what was cast, what came of
it, and **OK**/**Next** and **Skip all** beside it. These presentation controls never submit or
acknowledge a question. Selecting a live command still explicitly opens and acknowledges that command.

When nothing is asked of the seat because the other side is playing, the dock is that same card, in the
opponent's accent with a quiet "thinking" pulse: **Waiting for** the other player by name (a bot "is
thinking"), which of their creatures is choosing its action and which of the player's own plays next; or,
once the player's command is sent, what the other side is still choosing (mutations, tempos, tie order,
hidden spells). **Last result** stays one tap away on it. `waitingOn` in `table/battle-guidance.js` decides it
from the public board alone.

The same ordered queue now contains closing casts, meaningful condition expiry/immunity, ordinary energy,
ongoing effects and the match result. Adjacent energy/ongoing records for the same round share a receipt,
including when they arrive in separate responses. Empty cleanup is omitted; zero healing and zero energy
remain recorded facts. A missing ordinary-energy record is explicitly unknown. Round 1 retains its
arrival-gated introductory receipt.

Action frames supply their own round, phase, creatures, resources, known spells and timeline. Turnover
records do not contain an exact battlefield, so they read on a recorded one, never a later board
([ADR 0143](../docs/adr/0143-read-the-turnover-on-the-field.md)): an aftermath on its round's last action frame,
an upkeep on the board it arrived with while that board is still before combat. A plaque on each creature says
what ended or changed, and the reading card gives one line, opening the full receipt. Without such a board the
plaques stand by name alone. The match's end adds no step of its own: once its last result is read, the match
result opens by itself, once per seat ([ADR 0145](../docs/adr/0145-end-the-match-in-one-moment.md)). The journal and round notes retain all received facts.

Every effect on a creature is one chip (`table/effect-chips.js`, drawn by `chipElement`): the icon of what moved
and the amount, a drop for damage with a CRIT mark when critical, a heart for healing, a bolt for energy, a
condition's own icon for a condition applied, the same dimmed for one ending. Spell outcomes at impact, upkeep
ticks and aftermath ends all use it, above the creature and in the reading card, where they gather by the
creature they landed on. The engine's words stay in each chip, unseen, for screen readers and History.
While the caster's `Crit!` says the critical on the field, the chip over a creature says its number alone, with
no CRIT mark and no gold edge (`fieldChips`, #1309): the word, the chip and the card were three marks of one critical
on a phone. The reading card, the last result and History keep the mark beside the number. So does the field's chip
when no word is drawn: a record that kept no roll, or a caster its own cast felled (`wordCaster`). A screen reader
hears the critical once, in the result the live region tells; the field's chips are hidden from it.
A row of chips over a creature at the field's edge is shifted sideways by the least amount that keeps it whole inside the
field, 4 px clear (`keepPlaquesInside` in `src/live.ts`, `insideShift` in `table/battle-layout.js`, #1313): at 320 px
a round's end plaque over a row's leftmost creature was cut by the screen's edge.

Received sequence, presented sequence and the last explicit **Next** are separate. Auto/Skip do not claim
an item was explicitly read. A presented upkeep, or one the player passes over with Skip or by opening a live choice, suppresses the
duplicate automatic upkeep modal (the existing tab-local marker); a rotation, a motion/speed change, a lost
connection or a catch-up never showed it, so its upkeep modal still opens; receipts that arrive under an open draft/reference remain available
through the deferred upkeep notice. No receipt facts, frames or drafts are persisted. A first read baselines
existing events, unless this browser showed the seat before: it keeps the last sequence shown per table and seat
(`table/battle-seen.js`, the twenty newest games), and a page opened or brought back after that plays what came
after it, the opponent's actions held for their OK, before the player's own choice
([ADR 0148](../docs/adr/0148-play-what-a-closed-page-missed.md)). More than twelve new casts, more than two rounds in one response, or more than
sixty queued new items fall back to the latest board and summary; History remains the reading surface for
that backlog. An unframed legacy cast also falls back to confirmed text, without invented animation.
AU8 unlock receipts stay hidden during paced history; opening a live spell choice after Skip retains its new-spell badge.

`battle-pacing.spec.js` covers ordered closing actions, no future budget/spells, split receipts, Step/Auto,
Skip, current command access, match completion, rotation and revocation. Playback/upkeep unit tests cover
deduplication, late callbacks, zero/unknown energy, meaningful cleanup and bounded catch-up. Captures below
are recorded-event browser fixtures, not real-match screenshots.

![Step upkeep on desktop](../docs/tabletop/images/battle-pacing/desktop-fixture.jpg)
![Step upkeep on phone](../docs/tabletop/images/battle-pacing/phone-fixture.jpg)


## AU8: growth reference and new abilities

Help and creature inspection open the full-screen **mutation tree** (`src/mutation-atlas.ts`,
[ADR 0146](../docs/adr/0146-one-full-mutation-tree.md)) over the current draft. Inspection
selects its creature; the reference can switch between both rosters. It reuses AU4's authored
prerequisite forest, including every all-of/any-of edge, spell details, initiative and exact shared
passive wording. Acquired tiers determine family/stage progress and multiclass summaries. Only a
current host Evolution offer marks a mutation Available; the next mutation round is the host's
`nextEvolutionRound`, never a client schedule. Its inclusive current-round value says "This is a mutation
round", not "next"; once that round's mutations are revealed the next one is the host's
`followingEvolutionRound`, and a `null` says "No more mutation rounds". Finished matches offer none. Unknown
content and schedule remain explicit.

**The mutation round announced** (F3 of `docs/tabletop/first-playtest-plan.md`, briefed in
`docs/art/journeys/match.md` and `windows.md`). One name everywhere: mutation round. The new round's toast says
`MUTATION ROUND` over the round's number, and its status "Round 3, mutation round"; the round's start receipt adds
`This is a mutation round.` or `Next round is a mutation round.`; from 760 px the round's bar counts down beside
the phase (`COMMAND · MUTATION NEXT ROUND`), and the round button's name says it at every width. The pick's first
line says how often a mutation round comes and the team's picks (`pickPlan` in `table/battle-mutations.js`: a
sentence, and a label on a short portrait), the tree opened over the pick says the label, and the reveal's receipt
names the next one (`afterRevealLabel`). The gap is the catalogue's `rules.evolutionInterval` and the count the
offer's `remainingPicks`: the page adds nothing to either. On a phone the
tree shows one family at a time: a slim tab with a triangle stands at each side that still has families, nudging the
way a swipe goes, and a tap moves one family over; it steps aside while a mutation's card is open.

The standalone reference shows current **public** ownership. Pending own picks remain Picked only
in AU4's private command tree; they never enter public progress or receipts. Opening, exploring or
closing either reference does not acknowledge or submit a question. Families are columns (swiped on a
phone), stages are rows, and a node opens its card: status, initiative, requirement, passives, spell cards
with cost, crit chance and effect icons, and the mutations it opens. On a phone the card is a bottom sheet
that Escape folds back first. A labelled creature select and a fixed Close work by keyboard and on
small/short screens. Polls keep the creature, the open card and focus; closing restores the covering
Help/inspection and draft.

`table/battle-growth.js` observes only new `PurchasesRevealed` feed events. The reveal is read in three
depths. On the battlefield, `src/mutation-reveal.ts` stands a Phaser crest above each creature that
mutated: the mutation in its family's colour, the stage reached and its new spells. The crests stay while
the field is uncovered, below the floating receipt. That receipt is one dismissible line, "Mutations
revealed" with the count per side, and the status line under it speaks every reveal in full. **See**
opens the reveal sheet: one card per creature, grouped by side, with stage, initiative, new spells with
their cost and targets, and passives. Each card's **See its path** opens the full tree on that creature with
the revealed mutation's path lit from its family root. During catch-up it retains the latest reveal; History retains all public events. Its first
read is always a baseline, including reload, visibility return and seat switch, so historical unlocks
never masquerade as new ones. No extra storage, request, engine rule or host acknowledgement is added.
Private submission events and board changes alone cannot create a receipt. Access loss clears all facts.

A new spell badge belongs to its own creature's first visible Action/Intent spell choice. Existing
spells taught again by another tier are excluded. Covered controls and target-only questions do not
consume badges; closing/reopening the same asking retains them, and the next asking clears them.
Enemy reveals contribute to the public receipt but never to the player's badges.

`battle-growth.test.js` tests projection, baseline/deduplication, unknown/passive content and badge
lifetime. `battle-growth.spec.js` tests privacy, draft preservation, in-flight acknowledgement fences,
reload/access loss, keyboard and responsive layouts. `battle.growth.js` buys a real host offer and
checks its public tree, exact catalogue spell names and read-only access on desktop and phone.


## AU10: current-question target estimates

The target dock keeps the creature/spell, legal count, change/cancel controls and explicit confirmation
fixed beside a keyboard-scrollable estimate. Only this asking's host guidance supplies cost, energy after
cost, plain/critical outcomes and caster effects. Selected legal targets with equal outcomes group together;
caster effects appear once. Zero critical chance at the selected tempo suppresses impossible critical rows.
The estimate wears the spell card's design: the spell's name with a cost chip (and the energy left) and the
crit chance at this tempo, then each target's outcomes as the field's effect chips, its crit outcomes beside
them, and the caster's once.
Hidden intentions show the cost and explain that targeting happens at resolution; they never bind targets.

Missing guidance, missing target outcomes and targetless caster previews have explicit unavailable messages;
a host's explicit empty caster outcome reads "No effect on caster" instead.
A host refusal replaces hypothetical effects with its reason. Empty casts advertise no effects. Predictions
are labelled estimates before caps/stacking; recorded History remains authoritative for actual outcomes.
The preview does not veto or extend the host's offered commands. Legal, selected, unavailable and full
multi-target states have text/shape cues as well as colour, without automatic submission. A stun shows
only on the tag, so a stunned creature keeps "Stunned" behind its state's mark (`+ Stunned`); its spoken
label carries both the condition and the state, without the marks. AU7's pacing row hides while targets are
chosen: opening the choice settled playback and the host is waiting for this seat, so its height goes to the
estimate; the pacing preference stays in Settings.

`table/battle-targets.js` derives presentation from the combat controller; `src/target-preview.ts` updates
text without moving confirmation or stealing focus/scroll. New questions, page hiding and access loss clear
it. Tests cover host costs, zero critical, self/ally/enemy/multiple/no targets, missing data and refusal,
resource/target changes, privacy cleanup, explicit writes and short portrait/landscape with enlarged text.
Real-engine combat journeys verify the displayed cost against the seat response in both declaration modes.

## AU11: turn order and its ties

The app says a tie between the two teams as settled at random and shows no die ([ADR 0208](../docs/adr/0208-say-a-chance-as-a-percent-in-the-app-and-leave-the-die-to-print.md)): what follows speaks of the
order's words, not of the faces the record keeps.

**Order** opens a read-only reference from the compact activation strip; **Inspect turn order** is also
available above a tie draft. It shows every host position, tempo band and initiative, and `Tie settled at random` on a creature such a tie placed,
with explicit team labels and Completed / Now / Upcoming states. Defeated and stunned creatures stay in
their slots with their status. Creature links open the existing inspection. The strip and reference use
the presented board, so recorded replay retains its own round, order, ties and cursor. Opening the
reference during live action playback explicitly settles that queue, like History. Missing initiatives
remain unrecorded; no local sort or current-stat fallback supplies them.

A newly observed public TimelineBuilt event queues one reveal. A seat that comes back to the page (a hidden tab
shown again, a reload) counts as newly observed every order built after the last sequence it was shown
(`battle-seen.js`, ADR 0148). That seat is often the one whose creature acts first: the one told it is its turn.
An order not yet read holds that mark below it until Continue, so leaving mid-read shows it again. Its spell
choice opens only once the order is read. It waits for both teams' tie
ordering, action playback and open dialogs/drafts to finish, then reads on the field before the next first-use
tip ([ADR 0144](../docs/adr/0144-read-the-turn-order-on-the-field.md)): a numbered badge on each creature, gold
for Instinct and blue for Precision, and the dock's card with each team's tempos, whether a tie was settled at random, and
**Continue**. The card opens the full order. Until Continue nothing else plays: an opponent's action that
arrives meanwhile waits, unplayed, then plays and holds for its OK.
Reading Order manually consumes that pending reveal. Initial load, reload/reconnect and recorded sessions
are baselines, not a new announcement; duplicate events do not repeat it. Advancing beyond the round or
losing the seat clears it. No reveal preference or private data is persisted. The History entries for
TimelineBuilt and TiesOrdered retain their respective exact positions, initiatives and random ties, so the
initial order cannot be mistaken for the final same-team choices.

Tie groups explain their fixed team positions, the chosen occupant of each, intervening opponent
positions, and which team a random tie gave the earlier place. Only offered group members can move; the existing planning controller still owns confirmation,
acknowledgement and write fencing. A same-team tie does not claim to have been settled at random.
Open references retain the draft and focus and never acknowledge a covered question.

`table/battle-order.js` holds the pure projections and reveal watermark; `src/order.ts` renders stable
native controls. `battle-order.spec.js` covers private/unrevealed choices, interleaved and multiple ties,
repeat reveals, cursor/condition updates, focus/scroll, lost access and small/landscape/enlarged text.
Full real-host journeys check the order and its random ties against seat responses in both declarations and inspect a past
round during match replay. Captures in `docs/tabletop/images/battle-order/` identify their data source.

Captures from the browser fixture: [desktop](../docs/tabletop/images/battle-order/desktop-fixture.jpg) · [phone](../docs/tabletop/images/battle-order/phone-fixture.jpg).


## The opponent on the round's line

Beside the round number in the header, a chip names who the player is up against (it sat over the field at first,
and hid a creature in landscape): a person by their player name with
their place on the ladder (ADR 0124) and a heart when they are a friend (ADR 0129), a bot by its name with **BOT**.
It opens a card with the rank in full (place, rating and record, or unranked, or provisional), whether they are a
friend, and **Add friend** (or **Accept friend request**, which is asking back) when they are not. The chip reads
the table's seat summaries, `GET /api/leaderboard` and `GET /api/friends`, when a seat is chosen, again when the
opponent takes an open seat, and when its card opens; a page that cannot read the ladder or the friends says
nothing about them rather than guessing. `table/battle-opponent.js` decides what it says. Where the header is narrow (a
phone held upright, or the spell choice docked beside it) the chip folds to the opponent's medallion wearing its rank
and heart, and the field's team label ("OPPONENT · NAME") still names them; on the smallest phones the round's
phase gives up its place, since the command dock names it too.

## Reactions

Between two people, the header's **💬** opens a fixed set of eight short messages (Hello, Good luck, Well played,
Nice move, Oops, Thinking, Thanks, Good game); one tap sends it and closes the set ([ADR 0173](../docs/adr/0173-let-players-react-with-a-fixed-set-of-messages.md)).
It shows at once as a bubble on this seat's side, and the other player's newest one as a bubble by theirs, with how
long ago it was sent when they were away. A seat reacts once every four seconds; the set says so. The set also hides
the opponent's reactions for this game; Settings, in the menu, hides them for every game. No reaction is offered
against a bot, in a replay, or on a device holding both seats. `table/battle-reactions.js` decides what shows and
when; `src/reactions.ts` draws it. No notification is sent for a reaction and the bell counts none.

## The recap

**Where you are** ([async-recap-plan.md](../docs/tabletop/async-recap-plan.md), R3) is one sheet over the field. It
tells where the game stands: each side's creatures standing and health, never who leads (the round cap's reading
is the host's, #757). It also shows the two teams now, with each creature's health change. It tells the
last completed round, the round under way, and every round with something the seat has not seen: those lines are
marked **New**, and older rounds are folded. Then the seat's own choices still in force, and what it is asked now
with the opponent's reactions. `table/battle-recap.js` builds it from the seat's own view and feed; `src/recap.ts`
draws it.

It opens on its own when the seat comes back after an hour away (from the later of the host's last visit, ADR 0194, and this browser's last sight of the seat) and a line the
seat has not seen. It opens before any question sheet, and the catch-up waits until it is closed. It never opens in
a practice, a tutorial or a replay, before everyone is seated, or on a device that holds both seats. The round in
the header opens it at any time in a game under way, and marks **New** every line this page has not shown yet.

**Go to my turn**, and Escape, settle the board on the present; in a match that ended while the seat was away the
button reads **See the result**. **Replay step by step** is offered when the playback holds the opponent's actions,
and plays them as they would have played live. History marks **You left here** before the first event after the
visit. The live window keeps two rounds: the page loads the feed back to the last visit when the sheet needs it.
`battle-recap.spec.js` covers it at 320 px and on desktop.

## Evolution illustrations and capstone effects

Each creature is drawn as the evolution its purchases resolve to
([ADR 0151](../docs/adr/0151-show-each-creature-as-its-evolution.md)). The pieces:

- **Resolver** (`table/battle-evolution.js`), pure.
  - Stage 0 shows the ancestral creature.
  - With Stage 1 only, the latest Stage 1 shows.
  - With Stage 2, the family holding the most mutations shows its latest Stage 2.
  - The first Stage 3 bought is the identity for good.
  - A registered hybrid of that Stage 3 may show instead ([ADR 0152](../docs/adr/0152-choose-a-stage-3-hybrid-by-influence.md)).
    Its Ultimate shows once a Stage 2 carries each other influence drawn for it. Otherwise one influence shows:
    own-family Stage 2, then another family's Stage 2, then another family's Stage 1, the latest bought first
    within each. A double influence shows its first, as no double portrait is drawn.
  - Capstones never change the image.
- **Purchase log** (`table/battle-chronology.js`). It keeps the feed's `PurchasesRevealed` picks in order, so
  every frame, live or replayed, orders what it says the creature owns by when each purchase was made. The
  acquired-tier set's order is never used.
- **Registry** (`table/battle-evolution-art.js`). It records each illustration's file, canvas, silhouette bounds
  and ground anchor. Brute, Predator and Warped each have twelve hybrid portraits in their
  `table/battle-*-hybrid-art.js` modules. Each portrait names its Stage 3 and its qualifying influence.
  The catalogue supplies each package's illustration and effect from `data/presentation/mutation-art.json`.
- **Scene.**
  - It loads an illustration only when a creature on the field asks for one, and keeps the audited sprite until
    it arrives, or for good if it fails.
  - The ancestral Stage 0 is the audited base sprite already loaded at boot; its twin in `evolutions/` is not
    fetched.
  - It fades a changed image out over the new one, except under reduced motion.
  - It draws capstone effects (`src/capstone-effects.ts`) around whatever image shows, still under reduced
    motion.
  - Each creature button carries `data-artwork` (resolved), `data-artwork-shown` (drawn) and `data-capstones`.
- **Inspection.** The portrait shows the same illustration once it has loaded.

`battle-evolution.test.js`, `battle-chronology.test.js` and `battle-evolution-art.test.js` cover the precedence
rules, hybrids, capstones, replay sequences, missing chronology, the registry and silhouette scaling.
`battle-evolution.spec.js` covers lazy loading, the fallback for an image that fails, a purchase changing the
image in place, a Predator hybrid and an Ultimate on the field, a single-influence hybrid and an Ultimate of each
Warped line, the three Brute lines and the Ravager Ultimate on the field, and capstone effects with and without reduced motion.

## AU12: public creature inspection

Every ally and opponent, including defeated creatures and missing-art fallbacks, opens a reference with
stable scene/journal identity, current defense/initiative, conditions and named spell/caster sources.
Fresh conditions, permanent effects, remaining countdowns and immunity keep the shared board semantics.
Every caption, on every screen, carries a badge row under the full name: initiative, defense with a
shield when above zero, and one icon per kind of condition (`src/condition-icons.ts`). The icon comes
from the host's effect cue, the stat the effect moves and whether it is a loss, so the page names no
effect: a health loss is a drop, a gain a heart, defense a shield up or cracked, a stun a star. The
numbers and the engine's words are in each badge's title, the accessible label and the inspection; the
status tag above is placed from the caption's measured height. A new round seen live is announced by a
short banner at the top of the field that fades by itself.

The reference reads as a sheet, in the same visual language as the mutation tree and the spell choice: the
creature's figure and name, its stats as four tiles (health with its bar, energy, defense, initiative) wearing
the field's icons, and each status and condition as a card with its icon in a medallion coloured by what it
moves, its duration and its source. A screen reader hears the stats as one sentence. It covers the field, full
screen on a phone: nothing is chosen from it.

Acquired mutations come only from `acquiredTiers`, independently of `knownSpells`. Each mutation shows its
Stage and initiative bonus as chips, authored tags as pills, and exact passive wording, including shared
capstones. Known spells are dealt as the spell choice's own cards (`src/spell-card.ts`), in its order, attacks
first: cost and crit chips (the crit a percent naming its tempo), targeting, effect lines with their icons,
then the mutation that taught it where recorded. They answer `[data-inspect-spell]`, never the spell choice's
`[data-spell]`. A known spell never marks a mutation acquired or reveals an intention. Missing catalogue
entries keep their identifiers and explicitly unavailable detail. Aggregate passive badges reuse `board.js`.

**Read action in History** opens the exact last public cast made by that creature, including fizzles and
recorded Before/After boundaries. The journal retains at most one additional normalized cast per current
roster creature beyond its existing 200-row live/reading windows; rollover therefore keeps the link.
Historical references label their latest loaded cast and filter by the displayed sequence; they never
claim a complete search across unloaded history or show a future action. An unavailable
historical cast stays unlinked. Private submissions cannot populate this cache, and losing the seat clears it.

`table/battle-inspection.js` owns the pure reference, `battle/src/inspection.ts` owns stable cards and
a bounded scrollable body with fixed identity and Close. Ordinary polls retain focus, the cards already dealt
and reading position. Opening references never sends or acknowledges a decision. The Mutation Tree launcher is
available on current inspections; historical inspections display recorded ownership instead of opening a
current-state tree. If a text-only turnover arrives while the inspection is open, its last recorded frame
stays explicitly labelled **Pinned reference** until closed. No unrecorded stats or spellbook are supplied.

`battle-inspection.spec.js` covers both teams, namesakes, ownership versus known spells, exact action links
past rollover, condition sources/durations, missing art/catalogue, keyboard/focus/scroll, Step history,
revocation, 320px portrait, short landscape and enlarged text. `battle.growth.js` also compares both teams'
inspection to a real seat and catalogue after a public purchase, with no extra command or acknowledgement.
Captures in `docs/tabletop/images/battle-inspection/` identify fixture versus real-host data.


Captures: [desktop reference (recorded-event fixture)](../docs/tabletop/images/battle-inspection/desktop-fixture.jpg) ·
[phone reference (real host, public opening mutation)](../docs/tabletop/images/battle-inspection/phone-real-host.jpg).


## AU13 — Result, recorded notes, optional notices and resume

The Match result card says Victory, Defeat or Draw from the host's outcome, its reason and each side's
final survivors and HP. Unknown legacy fields stay unavailable; health never determines the winner in the
client. It reads like the other sheets ([ADR 0153](../docs/adr/0153-play-the-same-game-again-from-the-end-card.md)):
- a crest in the result's colour, and the round in the eyebrow;
- each team a card of how many stand and the health it kept as a bar, whose whole line is its accessible name;
- one row of pills.

Below the teams, the battle report (`battle/src/match.ts`) names the creature of the match and tables what each
creature did. A tap on a creature, its name or its portrait, shows its illustration large over the result, as the
inspection's portrait does; a tap on the picture or Escape gives the report back. On a phone the rows hide their
portraits to keep the figures readable, and the name alone is the way in.

The first pill plays the same game again (`rematchPlan`, `table/outcome.js`). **Rematch** against the bot or on a
shared device opens the same table at once. **Invite to rematch** keeps a friend's seat, or opens the lobby on a
player who is not a friend. Then come **Replay the match** and **Lobby**; History stays in the field's header.
In a tutorial the result is the tutorial's end (`docs/tabletop/tutorial-follow-ups-plan.md`, T1): its eyebrow says
**Tutorial complete**, and **Play again** and **Leave the tutorial**, the coach card's own two actions
(`tutorialControls().ending()`), take the places of Rematch and Lobby. The replay, the battle report and **Report or suggest…** stay.
Match replay now reaches the host's final public snapshot after
all recorded actions/cleanup, then returns to the scorecard. Its dock says where it stands (round, step and a thin
progress bar, before or after the recorded action) and draws each step as the last result is drawn
(`battle/src/result-card.ts`): a cast as the journal's summary draws it, whose cast in its side's colour, the spell,
a CRIT or FIZZLE badge and the field's chips gathered by the creature they landed on; an upkeep, an aftermath, a
reveal or the result under its own title. On a phone the controls sit under the card in one row: the arrows,
the round between them, and Result. The last result sheet (`#result-dialog`, from the dock's Last result) draws
the same card from the playback's `result` (`readingCard` of the item last shown), a turnover with every line
of its receipt. Empty feeds keep a readable error on that card;
legacy frameless events remain text-only. A recorded session replays for the operator, or for the players who sat at it (ADR 0156).

Settings offers selection vibration through the existing feedback helper, independently of the battle view's
session-only sound opt-in. Notification controls use the seat transport, `push.js` status/key helpers and
the same two-notice diagnostic as classic. Permission, subscription and test require a click. An existing
subscription is rebound to every held seat of the selected table so the host's shared-device suppression
still applies; no other seat's board is fetched. Unsupported/denied browsers explain the limitation.
Late service replies cannot repaint or submit additional requests for a replaced seat.

The battle view no longer offers playtest notes (Lookup, Misplay) or the end-of-match comment: nobody used
them. The classic table and the host's `/api/notes` route keep them.

One verified accepted seat resumes directly. Two held seats still require viewpoint selection; explicitly
switching viewpoints always clears the board and asks. Linked invitations still go to classic acceptance,
and existing account sign-in and revocation remain authoritative. A8 #437 is still open: its rollout
preference, refined renderer recovery and asset-budget enforcement are not yet on main.

`battle-services.spec.js` covers result variants, empty replay, seat selection/privacy, the absence of notes,
notification availability/opt-in/testing, haptics, access loss and short viewports. Controller tests cover
late service replies and shared-device endpoint rebinding. The real-host complete-match journeys compare
the final scorecard and replay frame to the engine and exercise operator replay.

Captures: [desktop result (browser fixture)](../docs/tabletop/images/battle-services/desktop-fixture.jpg) ·
[phone result (real engine, at-activation)](../docs/tabletop/images/battle-services/phone-real-host.jpg).


## AU14 acceptance

[The acceptance record](../docs/tabletop/battle-ux-acceptance.md) reconciles the merged UX and art slices,
links every gap to regression evidence, and supplies current real-host desktop/phone captures.
`battle-parity.spec.js` adds a Tab/Enter/Home/Escape journey through opening energy, mutation comparison,
editable team tempos, targeting and recorded damage. It also checks primary controls and scrolling
references at 320×568, 844×390 and 720×500. The last size is a 200% desktop reflow proxy, not native zoom.
`battle.loop.js` captures edited tempos and later spellbooks during the existing complete actual-host games.

A8 brings the release-profile checks, rollout preference and enforced byte budgets (below). Physical devices, native zoom, screen readers and a first-time human
playtest are explicit open gates; automated evidence does not certify them or switch the default client.

## A8: opt-in release candidate

A8 adds a reversible lobby preference, build-enforced asset budgets, renderer recovery to the same seat and
release browser gates ([ADR 0136](../docs/adr/0136-gate-the-arena-release-behind-a-reversible-preference.md)).
Sound is ART-6's ([ADR 0134](../docs/adr/0134-polish-confirmed-playback-with-opt-in-sound.md)). See the
[acceptance record](../docs/tabletop/battle-release-acceptance.md) for budgets, repeatable browser measurements
and the physical-device checks still pending.

## Header and dock simplification

The live view keeps its header to the round, its phase beside it, History, Help (`?`) and one gear for every
match setting: motion, sound, reading mode, playback speed, vibration, notifications and concede.
The "choose viewpoint" switch, the upkeep-and-aftermath review overlay, the dock's link back to the table and the
"provisional artwork" footer are gone; the seat is named in the dock for assistive technology only, the header
already showing whose seat it is. At rest the dock reads as a docked sheet: the sheets' panel, gold edge and rounded
top, the phase in their serif with its step as a chip, a quiet dot for a live connection (the word Live is kept for
assistive technology), at most two lines of instruction and one pill for the next step. **Next result** and
**Skip** float over the bottom of the battlefield only while results play, because a row appearing in the grid would
resize the scene, and a resize cancels playback. One resize does not: the one a docked choice or the targets' dock
owes the field. The cast on show is laid out again and nothing is passed over, whether the host answered before or
after that resize (`dockMoved`, `src/live.ts`, #1295). The scene reports a resize to the page only when the field's
own size changed; the renderer also says `resize` when it merely notices its mount's box.
On a phone the header is 48px (44px on short screens), and the
site's menu and the player's button sit at its right end, where the lobby keeps them.

Each figure stands above its caption (`placements` lifts it by up to 34px, as the stage has room), so the name,
badges and stats hang under its feet, not over its body. A creature's effect chips (upkeep ticks, a spell's
outcomes, its place in the order) sit above its head. The acting creature carries a gold halo: a saturated gold rim around
its own silhouette (its image filled with gold just behind it) and a pool of light at its feet (`src/acting-halo.ts`), breathing
slowly and still under reduced motion;
`#battle[data-halo]` names it.

The field draws no die ([ADR 0208](../docs/adr/0208-say-a-chance-as-a-percent-in-the-app-and-leave-the-die-to-print.md), `src/crit-mark.ts`). A cast that crit says `Crit!` beside its caster's head as the
action lands, in the page's ink on a dark plate, sized on the figure (14 to 20 px) and 6 px clear of the acting rim's
top (`calloutSpot` in `table/battle-layout.js` places it and keeps it inside the field). On a short stage, where the
field's top cuts that place, it stands beside the head instead, at the nearest place its plate covers no figure's rim
(`src/rim-cover.ts` reads the pictures' alpha once each), at least a quarter of it still over its caster's column. While its
caster is away from home it is drawn under the caster, so a melee caster comes home over it. The word enters over 200 ms
with the camera's punch, is simply there under reduced motion, and leaves with the result. Its storyboard is
[A critical's word](../docs/art/storyboards/movement.md). A cast that could crit and did not
shows nothing there, and a tie's draw shows nothing on the field. `#battle[data-crit]` names the caster. The record
still keeps the face of each roll ([ADR 0154](../docs/adr/0154-record-the-critical-roll-as-a-d20-face.md)); no page
reads it.

While an opponent's action waits unplayed (arrived under the turn order or another dialog), the field and the order
strip show its round as it stood before that action, not the engine's latest board.

The order strip shows each place as a badge in its tempo's colour (a tick once played), never a number run into the
name, with a quiet chevron between places, read left to right. Each place also says its initiative (⚡) and carries a
small `tie` mark when a tie settled at random placed it. A tap on a place lights its creature on the field in ice blue (a rim around
its silhouette, a pool at its feet and a blue caption line, the rest of the field a little dimmed; never the acting
gold) and opens a card at the top of the field saying why it holds its place (`orderReason` in
`table/battle-order.js`): its rank, its tempo band, its initiative against its neighbours', and the tie that placed it,
with the team a random tie gave the earlier place, or the owner's choice in a tie of one team. The card stands on the
side of the field away from the creature it lights, offers **Inspect ↗** for the full sheet, and a second tap, its ×
or Escape puts the light out. The order sheet's creature links still open the inspection. The order sheet reads like the other sheets: the round
under a TURN ORDER eyebrow, each tempo band a chip, each creature a card with its place badge, its state and its facts
as chips and a tie settled at random in gold, and one Continue.

While the seat orders its ties the field shows them in the same blue (`tieMarks`): each tied creature of its own wears
the place it takes now as a numbered badge, or a ? breathing while it is still to place, and a tap on it on the field
places it as its pill does; the opponent's places in those ties wear their number muted.

The order of tied creatures docks like the mutation pick and the team's tempos, the field above it: each tie is a card
with its shared places as gold badges and who takes each now, the creatures still to place as pills tapped in acting
order, and what a random tie and the opponent fixed in small type. Keep current order and Start again are pills;
**Inspect turn order** opens the order sheet. History and Help stay in the field's header.

## Lasting conditions on the figure

The badges under a creature name every condition it carries. The figure adds at most two of them
(`table/battle-auras.js`, pure, tested by `battle-auras.test.js`), each in its own place so they never cover each
other:

- **Above the head:** a stun, as three small stars circling it.
- **On the body:** the one condition that matters most to its life, in this order: a bleed (drops falling from
  the body), a regeneration (pale motes rising), defense lowered (an ember shell, faltering), defense raised (a
  thin pale shell, breathing).

Energy, initiative and damage changes stay on the badges alone. A fallen creature carries nothing. The scene
draws them (`src/condition-auras.ts`) from the frame's `statuses`, the badges' own icon keys, animated from its
update clock like the capstone effects, and still under reduced motion. `#battle[data-auras]` says what is drawn
(`1:stun+health-loss 2:defense-gain`).

## A match scenario's practice

`/battle?scenario=<id>` opens a match scenario as practice (ADR 0179, docs/tabletop/scenarios-plan.md, S4).
`table/battle-practice.js` (pure, `battle-practice.test.js`) reads the id, asks the host for the account's practice
of it (`GET /api/scenarios/<id>/practice`) and starts one from the cut when there is none (`POST`), and words the band.
The page opens the seat the host answers with, without the lobby's seat discovery: a practice is in no index. A band
in the field's top right corner (`#practice-band`) says it is practice, where it began and that the recorded match is
unchanged; **Restart the round** starts it again from the cut, **Leave** goes to the lobby. Signed out, the page asks
to sign in.

## A tutorial's coach

A practice whose view carries `practice.tutorial` is a tutorial (ADR 0187, docs/tabletop/onboarding-plan.md, O3b and O4).
`table/battle-tutorial.js` (pure, `battle-tutorial.test.js`) reads the lesson, and `src/tutorial.ts` draws it:

- The band says **Tutorial n of 4** where a practice says Practice. The briefing's eyebrow changes the same way. On a phone it is one
  row: its place in the series, **Restart the round** and **Leave**.
- The briefing is the first card (O4): it says what a tutorial is, and offers **Start** and **Skip the tutorial**.
  **Skip the tutorial**, and **Leave** before the host says `done`, each tell the host the account skipped it
  (`POST /api/tutorials/<id>/skip`) and go to the home page. The tutorial never opens by itself again. Leaving
  waits a second and a half for the host at most.
- The coach card (`#coach`) shows the lesson step of the question asked: the step's place, its two lines, and one
  button per concept card. It stands low on a phone's field and in the top left corner on a wider screen. Where a
  sheet docks under the field, the card stands in the sheet (`.coach.in-sheet`, #650), under the spell choice's
  heading or at the top of the command sheet. The field over a docked sheet is too short to carry it. The card steps
  aside while results are read and while targets are chosen on the field. It is inert from the start of its fade
  (#1139). What the step points at, a creature or a control (`CONTROLS`, held to the host's `LessonControls.Names`),
  carries `data-coach="true"` and a gold ring.
- A step opens its concept cards (`#concept-dialog`) once, before the question's own sheet, one after the other.
  The coach card's buttons open a card again. Nothing is kept: a reload opens them again. The cards are read from
  the rulebook the table serves (`rules.json`, through `table/concepts.js`) once a tutorial shows; until then, or
  when it cannot be read, a step shows without them. A card's label links to its section of `/rules`, in a new tab,
  so the battle stays on its question (rulebook-plan.md R4).
- An assisted question is not drawn: `withoutAssisted` gives the view without its question, so no sheet, command
  or tip shows for a question kind listed in `assisted`. Once the host hands the questions back, that list is empty.
- The phase tips are silent (`battleGuidance` returns no topic in a tutorial). Help keeps the round guide.
- Once the host says `done`, the coach card says **Tutorial complete**, with **Keep playing** and **Leave the
  tutorial**; the band keeps saying it. The page tells the host once (`POST /api/tutorials/<id>/done`), and the
  account keeps it. The end card's **Next** is the lesson the seat's view names (`practice.tutorial.next`). On the
  last lesson, the result says the series is finished when the view says the account did every other lesson
  (`othersDone`). The page asks for no list of the series (#980).

`battle-tutorial.spec.js` plays tutorial 1's own lesson to its end on a fixture board, at 320 px, 390 px and
desktop.

## The resting loop

The game loop never stops, but a still field is drawn less often (`src/rest.ts`, #842). At sixty frames a second
over a field where only the ambience breathes, a phone pays in battery, and a page whose canvas is drawn in software
leaves no frame for the rest of the page, so a browser test waits for a click to become stable. The scene's `busy()`
keeps the field at its full rate while any of these runs: a tween, a camera effect, the view's tremor, the effects
kit's particles or
objects, a `Crit!` settling in, the horizon giving way, a file loading. On the bench, a play in progress does too.

Two seconds after the last movement (`SETTLE_MS`) the field rests: the game is stepped one animation frame in four
(`REST_EVERY`), fifteen frames a second on a sixty-hertz screen. The halos' breath, the creatures' breath, the ground's
fog and embers, the capstone effects and the auras are ambience: they go on at that rate, on their own clock (`ambient`), at the same pace. Movement is
looked for on every animation frame, so a cast starts at the full rate, and a board that only changes what stands
on the field is drawn within four frames. A resize is drawn at once.

`data-resting` is set on `#battle` (the seat) and on `#lab` (the lab and the bench) while the field rests. The
bench's film steps the game by hand and is left alone. Motion that should play at the full rate goes through a
tween or the effects kit, or is counted in `busy()`.

## The movement

How a figure's body plays an action, whatever its spell (docs/art/storyboards/movement.md, BC5 of the craft plan).
The numbers are in `table/battle-motion.js`, at 1×, each divided by the playback rate; `src/body-motion.ts` plays
them as tweens of the figure's place, lean, scale about its feet, tint and alpha, and `src/view-shake.ts` keeps the
view's trauma.

- **The weight of a blow** is the health the host confirmed lost (`cue.changes`): light to 3, medium to 6, heavy
  from 7 or on a defeat. The heaviest loss sets the caster's anticipation and the stop; each figure's own loss sets
  its recoil and what it adds to the view. With no change told, a blow is light.
- **A melee blow**: the caster draws back (20, 26 or 32 px), holds, strikes so that it lands when the windup ends,
  and stretches into the contact. Both figures hold for the stop (60, 90 or 120 ms), made of the tweens' delays:
  the spell's own effects play through it. The struck figure flashes in bone when it lost health, trembles, and is
  thrown back (12, 18 or 26 px) and returns. The caster goes home a little past it.
- **A cast and a projectile**: the caster does not lunge. A cast squashes where it stands and is at its tallest on
  the contact; a projectile's caster loads, throws as the projectile leaves, and is home when it lands. A figure
  that lost health from afar answers as a struck one, on half the stop. One that lost nothing does not move.
- **A death**: the defeated figure keeps its full alpha at the contact, is thrown back and does not return, then
  falls: it slumps, tips, sinks back onto its own spot, fades to 20% and drains toward the palette's cold grey, `--brand-line` (a tint, no filter).
  It ends on the settled frame before the impact window does. While it plays, `present` leaves that figure's alpha
  to the fall.
- **The breath**: a standing figure no tween holds rises and falls by 1.5% of its height every 3.6 s, each out of
  step with its neighbour. It is computed in `update` on the ambient clock, not a tween, so it plays at the resting
  rate and is not counted in `busy()`. A fallen figure does not breathe.
- **The view**: one trauma value replaces the fixed camera shakes. Each creature other than the caster that lost
  health adds 0.25, 0.40 or 0.55, a defeat 0.10 more, to a ceiling of 0.6; it falls by 0.25 every 120 ms, and the
  offset is its square times 5% of the view's shorter side (2.5% until the owner asked for more, #910). A defeat or a critical hit also punches the zoom by
  3% for 200 ms, the critical hit only when it took health. A blood cost, a heal, a ward and a blow that took nothing add nothing. The offset is laid over the
  fitted camera and read from the action's clock, never from `Math.random`.
- **One flash a figure**: when a spell's staging flashes its targets and the kit is there to play it, the scene's
  own flash is left out.
- **Less motion**: none of it. No figure moves, breathes or flashes, and the view stays still.
- **The cancel path** (`clearMotion`): every figure home, upright, at its own scale, untinted, a fallen one at its
  settled alpha; the trauma at zero and the camera as it was fitted.

`studio/browser/battle-motion.spec.js` plays each of these on the bench, at 0.5×, 1× and 2×.

## The ground

The place the battle stands in (`src/ground.ts`, numbers in `table/battle-ground.js`,
[its storyboard](../docs/art/storyboards/ground.md), BC9 of docs/art/battle-craft-plan.md). Three things, none of
them a spell's look:

- The air. A band of fog on the painting's horizon and 24 embers rising from the floor, behind every figure. Both
  are read from the scene's ambient clock and nothing else: no emitter, no random draw, so two films of the field
  at rest agree, and a hidden tab, which stops that clock, stops them. They are ambience and play at the resting
  rate. With less motion the fog stands still and no ember is drawn.
- The depth. While the view trembles or punches, the sky's plates, the fog and the far embers are laid again each
  frame, shifted against the view's offset and scaled against its zoom by their factor (`DEPTH`, `depthPlace`).
  What lies on the floor, the painting included, is left to the camera. No scroll factor: the fitted camera has
  a zoom and a scroll of its own.
- The light. At the impact the scene reads `lightOf(cue, actor)`: the health the host confirmed lost by the
  creatures other than the caster, on the movement's bands. From 4 points the eclipse's corona brightens in the
  family's colour and the painting, the plates and the arch are tinted part of the way to it, over 100 ms, then
  back over 200 ms. The same light pools on the ground under each figure that lost health (`lightOf(...).under`),
  behind every figure: the owner asked for the answer in both places (#953). A base action's few points, a heal, a ward, a blood cost alone and a fizzle leave the ground
  as it rests. `clearMotion` puts the light out and the tints back.

`window.battleBench.motion().ground` tells the fog's drift, the embers shown, each layer's shift and scale, and the
light's strength, colour and tint; a film's `--motion` record holds it at each frame.
`studio/browser/battle-ground.spec.js` plays all of it on the bench.

## The effects kit

A spell's entry in the spell art may carry a `staging` (ADR 0196, `data/README.md`): a list of beats. The view
plays them through the kit, `src/fx/`:

| Beat | What plays | On |
| --- | --- | --- |
| `motif` | The spell's own motif, starting and lasting as the staging says. Drawn by `spell-effects.ts`. | each target |
| `burst` | Particles at once from one point, in a fan: each leaves fast, slows, falls a little and fades. Aimed `down`, they drop off the figure and fall. | a figure |
| `flow` | A steady stream from all over a figure, for as long as the beat lasts. | a figure |
| `trail` | Particles left behind a head that travels from the caster to a target. Behind a projectile, on its arc. At the feet, a crack along the ground. | caster to target; none to the caster itself (#949) |
| `gather` | Particles that start on a ring around a figure and close on its outline. | a figure |
| `glow` | One soft dot, blended as light, that swells and goes: a glow that costs one image. With `shape: ring`, a shock ring: a thin ring lying on the ground at the figure's feet, which opens to its `reach` over the whole beat and fades; aimed `along` or `back`, an arc on that side only, 120° unless its `spread` says. | a figure |
| `flash` | The figure filled flat in one colour for a frame or two. One a staging. | a figure |
| `shake` | Adds its `strength` to the view's trauma ("The movement"), on top of what the health lost adds. One a staging. The trauma's own fall sets how long the view moves, not `lasts`. | the view |
| `pulse` | A halo around the figure's own silhouette, by a filter, removed when the beat ends. On the acting figure its gold rim is quieted meanwhile, and on a figure lit blue its focus rim. Costly: see ADR 0196. | a figure |
| `push` | The slow push on a capstone: the view moves in on the caster over the beat, holds, and lets go as the blow lands. In the windup only, once a staging, and only on a Stage III spell. | the view |

- The kit is a second bundle. `build.mjs` builds `fx.js` first, refuses it if it holds the engine or a
  laboratory module, and writes its hash into `game.js` and `live.js`, which fetch `fx.js?v=<hash>` once the
  scene has shown its first frame (`src/fx-loader.ts`) and hand it the Phaser they carry. `budget.mjs` holds it
  to limits of its own (48 KiB, 16 KiB gzip).
- The spell is drawn as its motif, whole, while the kit has not arrived, if it never does, and when a staging
  holds a beat the page or the kit does not know. That means the charge on the caster, then the motif.
- A staged spell draws no shared charge on its caster. A projectile's quill still flies: it is the delivery.
- A projectile follows `flightAt` (`table/battle-motion.js`). It is not drawn while its caster loads. It leaves
  just over the caster's head with the toss, at 240 ms, and lands on the contact, at an even pace whichever way it
  is thrown. Across the field it bows on a low arc; straight up or down the field its height lies along the line.
  What it knocks off its target, and its strokes, go on down the end of that arc. A `trail` on a projectile
  follows the same curve; any other trail runs straight, at an even pace, its pieces living 240 ms (#909, #947).
- Beats on the caster, the shake and the push play once a cast; beats on a target play on each, 40 ms apart. A beat
  on the caster goes with its body wherever the action carries it (#933).
- Everything the kit makes ends with `SpellEffects.clear`: objects destroyed, a figure's tint and filter put
  back. Under reduced motion a primitive returns before it makes anything.
- At most 24 particles a beat and 150 on the field, counted as what the living emitters may hold. The shapes
  are four frames of one texture drawn at boot (`fx-kit`): a dot, a spark, a shard, a ring; a fifth, larger
  frame is the shock ring's. A beat's `tint` is one of `family`, `bone`, `ember`, `blood` or `hide` (bone in shadow: a flake of a figure's own hide).
- A `reach` is a share of the figure's radius, from 1 to 400. The radius is about a third of the figure's
  height, so a burst under 250 stays over the body and is lost against the motif, and 300 clears it (BC6's
  first films). On `burst`, `flow` and `gather` a `strength` is the size of the pieces: 0.5 unless told, 1 half
  as large again.
- A beat's `level` is where on its figure it starts: `feet`, `centre` (unless told) or `head`; the scene gives
  each figure's feet and head besides its centre. At the feet a beat lies on the ground: a burst's pieces travel
  across it at 0.42 of their reach toward or away from the eye and do not fall, a gather's ring and a flow's band
  are flattened the same way. A burst aimed `along` or `back` has its pieces shortened at every level, since it
  follows a blow struck across the ground (the craft book, "A beat on the ground").
- The `impact` strokes of a motif run along the line of the blow, from the caster's side of the figure to the far
  side, and the `slash` strokes cut 60° across it, each over an edge in the palette's soot; a wound, which has no
  caster to come from, leans as before (`paintStrokes` in `src/spell-effects.ts`). The `blood` tint and the wound
  are a deep red, 0x9a3b34.
- What is drawn on the caster itself, its wound or its mark, goes with its body while the action carries it and
  comes home with it (`EffectFigure.drift`).
- Which spells are staged, and how much each may ask for by the Stage of its mutation:
  `docs/art/storyboards/README.md`, "The ladder". `studio/staging-ladder.test.js` holds the bands, and
  `studio/browser/battle-stagings.spec.js` plays every staged spell on the bench.
- The bench lists one sample staging for each primitive, after the spells (`kit:burst` to `kit:pulse`,
  `table/battle-bench.js`), and `kit:budget`, whose streams ask for more than the field holds (#882). `kit:plain` has no staging: it is what a page plays without one, the motif alone, now that every spell is staged (BC8). They belong to the bench; they are not content. `window.battleBench.kit()` says what the kit
  holds: its objects, its particles alive, and the figures it changed and has not put back.

## The effects bench

`/battle-lab?bench` (docs/art/battle-craft-plan.md, BC2) lists every entry of `data/presentation/spell-art.json`.
Each entry shows the name its spell's file gives it and the mutation that casts it, with its Stage, or "starting
spell" (`bench-spells.mjs` reads `data/Spells`, `data/Tiers`, `data/Creatures` and `data/aliases.json` when the
bundle is built, and the image's battle stage copies them). A film strip's title is the same line, then what the
film asked. The bench plays the chosen one on creatures of the laboratory's fixture: one caster, and any of its six creatures as
targets. **Outcome** plays the spell or fizzles it, drawn as the live page draws a fizzle: the caster's mark,
and no recipient. **The caster pays in blood** adds the caster's wound, the way a blood cost is drawn; it is off
under a fizzle. `?bench=spell:frostbite:v1` opens on that entry. It asks no host and holds no rule: a target across the
field from the caster is struck, and one on the caster's side receives. **Health lost** is what each creature struck
loses; it sets the weight of the blow. **The blow defeats its target** fells the first creature struck. Both stand
in for what the host would tell in a cue's changes. Left empty, no loss is told, as for an action the host served
no frames for. **The cast is a critical** makes the play a critical (#1309): the cue says it crit and the frame names
its caster from the impact on, so the field says `Crit!` beside it (ADR 0208) until the result leaves, one settle
after the play (`benchWordEnds`), as on the live page; `#lab[data-crit]` names the caster meanwhile. It is off under a
fizzle, and it punches the zoom only with health lost. **Round of the ground** is the round the field stands in (1 to
30): the ground gives way as the rounds pass, and the bench shows it as it stands at that one. Less motion and
the playback speed are in the settings, as in the laboratory. The bench ships in `game.js` only:
`build.mjs` fails the build if `live.js` contains a bench module or the spell art (`live-guard.mjs`).

The film strip is one effect on one sheet, twelve frames with the millisecond under each:

```bash
npm --prefix battle run build
node scripts/battle/filmstrip.mjs spell:pummel:v1                 # artifacts/filmstrips/pummel.png (ignored)
node scripts/battle/filmstrip.mjs spell:frostbite:v1 --actor a3 --targets b1,b3 --speed 2 --out frost.png
node scripts/battle/filmstrip.mjs spell:pummel:v1 --fizzle        # artifacts/filmstrips/pummel-fizzled.png
node scripts/battle/filmstrip.mjs spell:hateful_sacrifice:v1 --wound   # its caster pays in blood
node scripts/battle/filmstrip.mjs spell:pummel:v1 --damage 8 --defeat  # a heavy blow that defeats its target
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --damage 7    # pummel-crit-7.png: a critical, Crit! beside its caster
node scripts/battle/filmstrip.mjs spell:pummel:v1 --at 860,900,1040    # frames at these times, after the first
node scripts/battle/filmstrip.mjs spell:pummel:v1 --viewport 320x740   # on the small phone; 1440x1000 is the desktop
node scripts/battle/filmstrip.mjs spell:pummel:v1 --crit --actor b3 --targets a1 --viewport 390x568 --field 336   # the live page's short field
node scripts/battle/filmstrip.mjs spell:pummel:v1 --motion        # and pummel.motion.jsonl beside the sheet
node scripts/battle/filmstrip.mjs spell:pummel:v1 --round 12      # on the ground as it stands at round 12
node scripts/battle/filmstrip.mjs --still --interval 1000         # ground.png: the field at rest, no spell played
node scripts/battle/filmstrip.mjs --all                           # one sheet an entry
```

A film waits for its round's scenery before it starts, so no plate arrives mid-film. `--still` films the ground
alone, on the film's clock: it names no effect, and nothing that tells a play goes with it.

`--crit` films a critical. Its twelve frames are not spread evenly: they are the times the word's storyboard reads
(docs/art/storyboards/movement.md, "A critical's word"): 0 and 600 ms (the windup, no word), 840 (the contact), 860,
900, 1040, 1160, 1800, 2600, 3000, then 3040 (the result leaves) and 3100 (`CRIT_FILM_MS`; at another speed, the same
moments on whole ticks). `--interval` or `--frames` with it spreads the frames evenly instead. `--at` names the times
of any film's frames, rising multiples of 20 ms; the first frame is always the play's first. Less motion has no flag:
the bench's own setting plays it, word included, and `studio/browser/battle-bench.spec.js` steps it.

`--motion` writes what a sheet cannot show, one line a frame: where each figure stands from its home, its lean,
its width and height over its own scale, its alpha and whether it is tinted, and the view's trauma, offset and zoom
(`window.battleBench.motion()`).

The script serves `table/` itself and opens the bench in Chromium at phone size (390 by 844), or at `--viewport`'s
(under 1000 px wide with touch, as the browser suite's phones; wider, as its desktop). `--field <px>` sets the field's height in pixels and pushes the bench's controls out of the picture: at 390 by 568 the bench's own field is too short to show the
figures, and the live page's is 336 px tall (#1362). The bench's film
clock (`window.battleBench.film`) makes two runs agree. `start` stops the game's loop and hands `Date.now` to
the film, because Phaser's tweens read it. It also seeds `Math.random`, which the camera shake and the
particles read. It lets the scene rest and shows the play's first frame. `advance` steps the game in ticks of
20 ms. Only the last tick of a step is drawn; the ticks before it run the scene's update alone, as Phaser's
headless step does. A sheet's picture is taken on the frame a step stops on (#961). `drawn()` counts the frames a
film has drawn. `stop` gives the clocks back and restarts the loop. The frames are spread over the whole play, 240 ms
apart at 1×; `--interval` takes another multiple of 20, and `--speed` is 0.5, 1 or 2.

Two sheets of one effect are the same file, byte for byte, on one machine: `studio/browser/battle-bench.spec.js`
films twice and compares. The renderer may differ across machines, so compare a sheet only with one filmed on
the same machine, before and after a change.

What a staging costs a frame is measured on the same bench (docs/art/battle-craft-plan.md, BC10):

```bash
node scripts/battle/frametime.mjs spell:pummel:v1     # the step and the frame, the processor slowed four times
node scripts/battle/frametime.mjs --all --markdown    # the table of docs/art/battle-acceptance.md
```

The step is what one 20 ms step of the game costs the page's thread, on the film's clock: the number the browser's
CPU throttle slows, and so the one that speaks for a slow phone's processor. The frame is the time between two
animation frames while the effect plays on the page's own loop: it holds what the renderer does, and in a session
that is a software renderer. [The acceptance record](../docs/art/battle-acceptance.md) holds the numbers of all
44 stagings, and says what they do not prove. No test holds a number: `battle-stagings.spec.js` holds that the
script measures.
