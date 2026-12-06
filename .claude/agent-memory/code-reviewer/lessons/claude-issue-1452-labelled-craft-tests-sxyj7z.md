# code-reviewer lessons (branch claude/issue-1452-labelled-craft-tests-sxyj7z)

- A reader fix that refuses one malformed opening (`- **` not a label) leaves the folding unbounded: `- Source: x`, `* **Source**:`, ` - **Source**` or a prose line between a label and an indented line still fold silently into the label before. Probe every non-label line kind, and ask for the run to end at any unindented line, as `journey-briefs.test.js` does (#1452, 6fe3b46).
