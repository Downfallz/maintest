# host-reviewer lessons, #1341 PR (shared fallback, e783c53)

- Marking a fetch `unreached` at its wrapper fixes nothing where the catch still says `error.message || '...'`: grep every catch of the wrapper's callers (lobby.js loadTables/loadFinished, friends.js load, table.js invitation claim, practice.js, game-preferences.js) (#1341 PR).
- `reach(fetch)` wraps the fetch only: a connection lost while `response.text()` reads the body rejects unmarked, with the browser's words (#1341 PR).
- A scan refusing a sentence by regex misses its variants ("The game did not answer", "Check the connection"): ask for the variants the issue names in the regex's own self-test (#1341 PR).
- A Markdown line wrapped so it starts with `## ` becomes a heading mid-paragraph: read the rendered docs of a prose edit (#1341 PR, player-terminology.md).
- Round 2 (7e8c473): a wrapper that reads a non-JSON body as `{ message: text }` (accountRequest, lobbyRequest, transport `parse`) shows a proxy's whole body as the player's sentence: a Cloudflare 52x is an HTML page, an Envoy 503/504 is "upstream request timeout"; only push.js's `own` flag guards it. `lobbyPost` (table.js) `JSON.parse`s unguarded, so its SyntaxError's words reach the invitation line. Ask "what does a 502 with an HTML body say?" whenever a fallback is for "a proxy's 502" (#1341 PR).
