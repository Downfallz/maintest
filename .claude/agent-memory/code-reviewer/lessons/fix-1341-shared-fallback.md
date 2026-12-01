# code-reviewer lessons (branch fix/1341-shared-fallback)

- A "one shared fallback" PR wraps the request helper in `reach` (marks `unreached`) but leaves the callers on `error.message || X`: the mark is set and never read, and offline still shows "Failed to fetch" (lobby.js loadTables/loadFinished/create, friends.js, account.js sign-in). Grep every `catch` of the helper's callers, not only the lines that held the sentence (#1341, e783c53).
- A sentence-copy scanner keyed on two spellings (`could not reach the (game|table)\.|the game answered`) passed a live variant in the same PR's scope (`The game did not answer. Try again.`, live.ts:913) (#1341, e783c53).
- A Markdown paragraph rewrapped by hand can start a line with `## `: a stray heading mid-section (player-terminology.md:179, #1341).
