# code-reviewer lessons (branch fix/1341-shared-fallback)

- A "one shared fallback" PR wraps the request helper in `reach` (marks `unreached`) but leaves the callers on `error.message || X`: the mark is set and never read, and offline still shows "Failed to fetch" (lobby.js loadTables/loadFinished/create, friends.js, account.js sign-in). Grep every `catch` of the helper's callers, not only the lines that held the sentence (#1341, e783c53).
- A sentence-copy scanner keyed on two spellings (`could not reach the (game|table)\.|the game answered`) passed a live variant in the same PR's scope (`The game did not answer. Try again.`, live.ts:913) (#1341, e783c53).
- A Markdown paragraph rewrapped by hand can start a line with `## `: a stray heading mid-section (player-terminology.md:179, #1341).
- Round 2: a "say unreached vs answered N" PR left callers that throw `new Error(await response.text())` (practice.js:19, an empty 502 reads as unreached) and a constant UNREACHABLE over a catch that also gets status refusals (live.ts:1019, battleSeats): grep each catch's thrower for `!response.ok` paths, not only for the sentence (#1341, 7e8c473).
- A shared reader for `text()` leaves sibling `response.json()` reads unmarked: grep `.json()` after every `reach(` (#1341, 7e8c473).
- Tests that only assert the helper sets the mark (lobbyRequest, transport) pass when a page's catch goes back to `error.message`: ask for one page-level offline test, or a scan for `error.message` in player catches (#1341, 7e8c473).
