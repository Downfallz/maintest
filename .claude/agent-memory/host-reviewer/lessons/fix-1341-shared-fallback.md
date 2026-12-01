# host-reviewer lessons, #1341 PR (shared fallback, e783c53)

- Marking a fetch `unreached` at its wrapper fixes nothing where the catch still says `error.message || '...'`: grep every catch of the wrapper's callers (lobby.js loadTables/loadFinished, friends.js load, table.js invitation claim, practice.js, game-preferences.js) (#1341 PR).
- `reach(fetch)` wraps the fetch only: a connection lost while `response.text()` reads the body rejects unmarked, with the browser's words (#1341 PR).
- A scan refusing a sentence by regex misses its variants ("The game did not answer", "Check the connection"): ask for the variants the issue names in the regex's own self-test (#1341 PR).
- A Markdown line wrapped so it starts with `## ` becomes a heading mid-paragraph: read the rendered docs of a prose edit (#1341 PR, player-terminology.md).
