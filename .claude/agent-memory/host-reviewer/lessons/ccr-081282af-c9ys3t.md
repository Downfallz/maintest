# Lessons from the review of #1312 (F3, b359ddd, reviewed at 770cff6)

- A projection value that changes (not a field added) breaks every stored scenario whose checkpoint recorded the old value: ScenarioCheckpoint.StandsIn tolerates added fields only, so `nextEvolutionRound` 21 -> null at the top of round 20 (cap 20) refuses a scenario cut there as Scenario.Diverged; "a recorded game replays unchanged" covers journals, not checkpoints. Ask what changed on a board at any round, and grep the shipped checkpoints (#1312).
- RoundRollout.View builds a bot's hypothetical board `origin with {...}` and sets NextEvolutionRound itself: a new projection field or rule in PlayerBoardStateProjection is not followed there, and a field it omits is carried stale from the origin (#1312).
