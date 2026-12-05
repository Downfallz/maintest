# code-reviewer lessons (branch claude/battle-issues-1416-1430-1435-b6022y)

- A spec that "reads the page's reckoning" by recomputing the helper's formula in `evaluate` on the spec's own DOM reads is a tautology: #1435's `drawnWords` clamp in live.ts reverted (cuts forced false) left battle-density, battle-order and battle-playback 568 green. Second time after 0b1a88f: probe the live.ts wiring line, ask for an effect the page writes (`--inside`/`--clear`, `data-crest`) (11be109).
- A storyboard line "X still runs after" can describe a branch the code returns before: read the early `return` against each such sentence (`plaqueClearance` skipped for the back row's disc, 11be109).
