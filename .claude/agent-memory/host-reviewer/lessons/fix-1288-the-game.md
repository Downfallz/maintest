# host-reviewer lessons, #1288 PR ("the game", 48c029e)

- Second time (after #1266): `table/terminology.test.js` scans only table/ JS literals and HTML text; the host's player-facing refusals (AccountApi, LobbyApi, TableApi, TableServer, ScenarioPractices, PushTest) are held by nothing, so a "host" put back in a C# Problem sentence stays green while player-terminology.md says they "say it too". Ask for a scan of those files' literals, excluding operator paths (TableServer `/session/<id>`, AdminApi) (#1288 PR).
- A PR that "Closes" an issue whose body ends with an "Also:" item (#1288: reachProblem reads every TypeError as unreachable) can leave it untracked: check every bullet of the issue against the diff before approving the close (#1288 PR).
