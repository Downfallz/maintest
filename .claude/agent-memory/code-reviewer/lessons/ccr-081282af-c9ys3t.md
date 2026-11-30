# code-reviewer lessons (branch ccr-081282af-c9ys3t)

- A board field clamped or added in `PlayerBoardStateProjection` has a second builder, `RoundRollout.View` ("as the match's projection builds it"), which `with`-copies the rest from the origin board: grep every `PlayerBoardState` initialiser (F3 #1312, FollowingEvolutionRound, b359ddd).
- A schedule the page announces (toast, bar, receipt) from `NextEvolutionRound` ignores `EvolutionPicksPerOpportunity`; a zero-pick rule set (allowed by RuleSetFile and admin's "0 picks an opportunity") announces mutation rounds that offer nothing (F3 #1312).
