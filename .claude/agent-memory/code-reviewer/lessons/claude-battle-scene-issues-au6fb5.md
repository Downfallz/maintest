# code-reviewer lessons (branch claude/battle-scene-issues-au6fb5)
- A text floor wired twice (a pure helper's `CREST_FLOOR` and the scene's own `Math.max(CREST_FLOOR, ...)` cap in mutation-reveal.ts) was held only at the helper: the spec's fixture names fit at scale 1, so the scene's floor reverted to `.1` stayed green. Ask for a fixture name that reaches the floor (#1398, 741174c).
- A storyboard's film-strip section can name spec checks that do not exist ("reads each text's font size", a `Blightweaver` reveal): grep the spec for each claim (#1398, 741174c).
