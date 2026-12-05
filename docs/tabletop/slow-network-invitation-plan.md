# Plan: the invited friend on a slow network

Status: accepted, 2026-12-04 (the owner settled the questions at the end). G1, G2 and G3 are built.

## What the owner asked for

From #973, settled at its triage on 2026-12-04: the invited friend on a slow network. The host says who is
signed in with the page itself, so the sign-in panel holds its room from the first paint instead of staying
`hidden` until `/api/me` answers. And the battle view's first frames name the inviter and the seat, instead of
only saying the battle is loading.

#1157 settled the invited title's room under 1280 px (point 2 of #973). Point 3, the classic table's
"Connecting…" after signing in, looks overtaken by ADR 0157: `/play` sends an accepted seat on to `/battle`
(`battleAddress`, `table/invitation.js`). This plan walks it again in G3 and does not plan it otherwise.

## What exists today

| Concern | What the code and the docs hold |
| --- | --- |
| The friend's way in | `/j/<code>` → `/lobby?next=/j/<code>` signed out → the sign-in → `/j/<code>` → `/play` asks "Join as Player 2?" → `location.replace(battleAddress(...))` → `/battle?table=<id>&seat=player2` (the keys themselves only when the browser keeps nothing) (`table/account.js` `nextPath`, `table/table.js`, the `location.replace` of the accepted seats). |
| Who is signed in | A session signed by the host (HMAC-SHA256) in the `HttpOnly` cookie `downfall_session`, 30 days, renewed after a day; refused once the account's generation is raised (`AccountSessions.cs`, ADR 0122). Its signature and its age are read with no store read; its generation needs the account's record. |
| How a page is served | `TableFiles.Get` serves one stamped copy of a page to everyone: the release tag on its modules, its styles and bundles named `?v=<tag>`, compressed once, an `ETag`, `Cache-Control: no-cache`, answered 304 when unchanged (ADR 0166). `Get` does not see the request's cookies. |
| The service worker | A navigation goes to the network; only `/rules` and the offline page are kept (`table/sw.js`, ADR 0166, 0191). The lobby is never answered from a copy. |
| The sign-in panel's first paint | `#sign-in-panel` is `hidden` in `table/lobby.html` until `/api/me` answers (`table/account.js`, `panelHidden`): a signed-in player must not see a sign-in flash. The first paint is the header alone; the footer waits with the panel. Its paintings are placed once the host says nobody is signed in (`docs/art/journeys/doors.md`, the sign-in panel, **States** and **Left**). |
| The slow profile's measures | Before UX7, sign-in-panel: first paint 0.7 s, largest paint 4.7 s (the ground), shift 0.04 (`docs/art/journeys/baseline.md`, the first paints on a slow phone: 1.6 Mbit/s, 150 ms, the processor 4 times slower). How long the header stands alone before `/api/me` answers is not measured: the paint runs record first and largest paints, not the panel's arrival. G2 measures it before and after. |
| The inviter on the panel | `POST /api/lobby/invitations` with the key `next` carries, asked after `/api/me` (ADR 0116, ADR 0129). Under 1280 px the title holds its longest form's room (#1157, `LONGEST_NAME` in `table/door.js`); from 1280 px it does not, and a late long name can still move the sign-in. |
| The battle's first frames | `#loading` is `hidden` in `table/battle.html`, so before the bundle runs the frame shows no card (UX9's **Left**: "Battle view" for about half a second). Then the script says "Opening your battle / Verifying the seats saved in this browser…" and asks `POST /api/lobby/resume` (`table/battle-seats.js`). Once one seat is chosen it says "Opening your board / The game is verifying this seat and loading its current board." (`battle/src/live.ts`). No inviter, no seat. |
| What the battle already knows | The seat's key is in the address (`player1=`, `player2=`) when the browser keeps nothing; a browser that keeps its seats was sent to `/battle?table=<id>` with none (G3 adds `seat=`). The resume answer's table lists its seats with their players' names (`choice.table.seats`, read for the seat choice's buttons), before the board is asked. |
| The match's brief | `docs/art/journeys/match.md`, **First paint**: the bar with `—`, the order row's "Waiting for a board", the dock's "Opening the game…" (UX9). It says nothing of the loading card's words. |

## The shape

### The host says who is signed in with the page (G1)

The page `/lobby` (and `/`, which serves it) carries one mark, stamped by the host into the HTML it already
stamps: `<html data-session="in">` or `<html data-session="out">`.

- The mark reads the session cookie the way `AccountSessions` already does: a session this host signed and not
  past its lifetime is `in`; no cookie, a forged one or an expired one is `out`. No store read: the page stays as
  cheap as today.
- A session refused only because its account's generation was raised (a sign out everywhere on another device)
  reads `in` for one page load. `/api/me` stays the last word: the page then shows the sign-in, once, as today.
- Two copies of the page, one a mark, each stamped once and compressed once as today. Each has its own `ETag`, so a
  304 is never answered across marks. The answer adds `Vary: Cookie` and becomes `Cache-Control: no-cache, private`,
  so nothing between the host and the phone keeps one person's copy for another.
- Every other page keeps its one copy. The service worker does not change: it never keeps the lobby.
- Where it goes: `TableFiles` (a page route marked as one the session varies, its two stamped copies),
  `TableServer` (hands the session's mark to `Get`), `AccountSessions` (a read of signature and age alone, with
  no renewal). An ADR amends ADR 0166: one page is served in two copies by who is signed in.

### The panel holds its room from the first paint (G2)

`table/lobby.html` and `table/lobby.css` read the mark before any script:

- `out`: the panel is drawn at once with its words, plain or invited ("You are invited to a battle." until the
  host names the inviter), its room and Google's box held, and the footer under it. Its paintings are asked as
  soon as `lobby.js` runs, not after `/api/me`.
- `in`: the panel stays hidden, as today: a signed-in player never sees it flash.
- `/api/me` still decides. A mark that was wrong (`in` for a revoked session) shows the sign-in when the host
  answers, as today.

A `/ux-pass` on the sign-in panel runs it: the brief's **States**, **Cost** and **Left** in
`docs/art/journeys/doors.md` are rewritten, the walk filmed on the slow profile, the shift and the panel's
arrival measured before and after.

### The battle's first frames name the inviter and the seat (G3)

- `#loading` is shown in the HTML, so the frame's first paint is the card, not a bare field.
- The seat comes from the address, from the first line of script: "You play Player 2."
- The other players come from the resume answer, which arrives before the board is asked: "Opening your battle
  with bastien." A bot is named as the lobby names it; a 2v2 names its players as the seat choice already does.
- The words come from a pure function in a `battle-*.js` module (the seat, the table's seats), tested on Node's
  runner, and the bundle shows them. The brief settles the words under its budget; those above are the proposal.

A `/ux-pass` on the match's frame runs it, its first paint added to `docs/art/journeys/match.md`, walked on the
slow profile from the invitation link to the board. The walk also says whether `/play`'s "Connecting…" is still
seen after signing in (#973, point 3).

## Stages

1. **G1, the host stamps who is signed in.** ADR (amends 0166): the lobby's page in two copies, by a session read
   from its signature and age. `TableFiles`, `TableServer`, `AccountSessions`. Tests in
   `tests/DownfallArena.Cli.Tests/Table`: no cookie, a forged cookie, an expired one read `out`; a fresh session
   reads `in` and is not renewed by the page; each copy has its own `ETag` and a 304 never crosses them; `Vary:
   Cookie` and `private` on the lobby, unchanged on every other page. `table/README.md#routes` and
   `docs/reference/commands.md` say it. Reviewers: `host-reviewer`, `security-reviewer`. In G1 the page does not read the mark yet.

   *Built (2026-12-04)*: ADR 0209 (amends 0166). `TableFiles.Get` takes a `SessionMark`; `/lobby`, and `/` which
   serves it, are stamped `<html data-session="in">` or `"out"`, each copy cached apart with its own `ETag`, sent
   `Vary: Accept-Encoding, Cookie` and `Cache-Control: no-cache, private`. `AccountApi.PageMark` reads the cookie with
   `AccountSessions.Read` (signature and age, no renewal, no store read). A host without accounts serves the one
   unmarked copy of today, so G2 reads a missing mark as today's behaviour. Left to G2: a guest's session reads `in`
   (the mark says a session exists, not a member's), and a guest keeps the panel (UX15), so G2 treats `in` as
   "hold the panel back until `/api/me`", as today, never as "no panel". The page is `no-cache`, not `no-store`, so
   the back-forward cache can bring back a lobby whose mark is stale: G2 reads `/api/me` again on a `pageshow` that is
   `persisted`, as `lobby.js` already does for its busy flag.
2. **G2, the sign-in panel from the first paint.** `table/lobby.html`, `table/lobby.css`, `table/account.js`, through
   `/ux-pass` on the sign-in panel and its brief in `docs/art/journeys/doors.md`. Tests: `account.test.js` (the
   mark read, `/api/me` the last word), `lobby-home.spec.js` (signed out: the panel in the first paint; signed in:
   no panel at any frame; a revoked session: the sign-in after `/api/me`), the slow profile's paint runs before and
   after.

   *Built (2026-12-05)*: a page marked `out` draws the panel from the first paint (`table/lobby.css`), the footer
   under it and one way in's 44 px room held. The plain door is the HTML itself. A small inline script after the panel
   writes the invited door and the lesson door from the address, and the goodbye of a tab the host just signed out on
   another page; `door.test.js` checks it against `door.js`'s words. Under 1280 px the invited door and the goodbye
   hold their painting's room (the duel is now `display: block`, which removes the 3 px gap under it). `door.js` asks
   the paintings when it runs. `account.js` takes the mark off when `/api/me` answers, in the step that sets
   `hidden`, and asks again on a `persisted` `pageshow`.

   Measured on the slow profile, the paint runs reading when the panel is first seen (`panelMs`): 2072 ms before,
   917 ms after, with the first paint (984 ms); the ground 2436 ms before, 2188 ms after; the shift 0.01 on the
   developer's host, whose form is taller than the held row. A signed-in home never showed the panel.

   Left: see the brief's **Left** (two or three ways in, a link answered as the visitor's own seat, 1280 px and
   wider, a press before the modules arrive). G3 is next.
3. **G3, the battle's first frames.** `table/battle.html`, a pure function in `table/battle-*.js` with its test,
   `battle/src/live.ts`, through `/ux-pass` on the match's frame and `docs/art/journeys/match.md`. Tests: the
   function's Node test (one seat, a bot, a 2v2, a seat with no name yet), a battle browser spec on the loading
   card, the bundle rebuilt. The walk from `/j/<code>` to the board on the slow profile.

   *Built (2026-12-05)*: `#loading` is shown in `table/battle.html`, a polite live region, and stays until the board stands
   and the scene is ready. Its words come from `table/battle-loading.js` (`firstWords`, `loadingWords`,
   `seatOfAddress`): an inline script after the card writes the seat line from the address before any module ("You play
   Player 2."), and `battle-loading.test.js` holds it to the module. Once the resume answer names the table, the title
   names the others: "Opening your battle with Rook", a bot as "Hard (bot)", several as "A, B and C"; an open seat, one
   the host calls "Player" and a seat this browser also holds are not named. A practice says "Opening the practice"
   from the first paint; a recording paints no card. The friend's address is not `/battle?player2=<key>`, as this plan first said: a browser that
   keeps storage is sent to `/battle?table=<id>`, so `battleAddress` now adds `seat=<seat>` for one kept seat. The
   mark breathes (the kit's ambience); `Open tables` is `Lobby` in the HTML; `#actor-layer` is a named `group`. The
   brief is `opening` in `docs/art/journeys/match.md`, filmed by the match walk with the board's first read held.

   Measured on the slow profile by `scripts/ux/arrival.mjs` (three runs, medians, from `/battle`'s commit): before, no
   card was ever seen and the field stood empty until the board, 13.3 s; after, the card at 1.08 s with the seat
   named at 1.10 s, the inviter at 4.6 s, the board at 13.5 s (17.5 s from the link). The wait is as long; it is told.
   A last film, with the review's fixes, read the same: the card at 1.05 s, the seat at 1.06 s, the inviter at 4.3 s,
   the board at 13.0 s. Its recorder sends each moment out of the page as it happens, so `/play`'s frames up to its
   leaving are kept (the first films lost those after the press): its status line said "An invitation to a table." in
   all three runs and never "Connecting…". #973's point 3 is overtaken by ADR 0157.
   Once a board has stood, a return to the tab asks for it again behind no card, as before.

   Left: the card's exit is at once, not a fade (the brief's **Left**); the board itself is no faster.

## Questions for the owner

1. How does the host decide the mark? (a) From the session's signature and age, no store read; a session revoked
   from another device reads signed in for one load, then `/api/me` corrects it (recommended). (b) Also checked
   against the account's record: always right, one store read per lobby load. (c) A second cookie the page's
   script can read, set at sign-in and cleared at sign out: no change to how pages are served, but two cookies to
   keep in step.
2. When the mark says signed in, what does the first paint show? (a) As today: the header, then the home when
   `/api/me` answers (recommended: this plan is the friend's). (b) The home's room held (its sections' frames,
   empty), a stage of its own on the lobby's brief.
3. Does the host also name the inviter in the page, for `/lobby?next=/j/<code>`? (a) No: the inviter comes from
   `/api/lobby/invitations` as today, its room held under 1280 px (recommended). (b) Yes: the name is in the first
   paint, which also settles 1280 px, at one store read per invited load and an invitation's description written
   into a page.
4. The battle's loading card: (a) shown from the first paint, the seat from the address, the other players when
   the host answers (recommended). (b) As today, shown by the script, with the seat and the players added to its
   words.

## Questions the owner settled (2026-12-04)

1. (a) The mark reads the session's signature and age, with no store read. A session revoked from another device
   reads signed in for one load; `/api/me` corrects it.
2. (a) Signed in, the first paint stays as today: the header, then the home when `/api/me` answers.
3. (a) The host does not name the inviter in the page. The name comes from `/api/lobby/invitations`, its room held
   under 1280 px (#1157); 1280 px and wider stays in the brief's **Left**.
4. (a) The battle's loading card is shown from the first paint: the seat from the address at once, the other
   players when the host answers.
