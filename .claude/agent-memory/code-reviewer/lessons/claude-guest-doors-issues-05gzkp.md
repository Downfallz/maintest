# code-reviewer lessons (branch claude/guest-doors-issues-05gzkp)
- A brief bullet `- **Label** (aside): ...` with a continuation line crashes `labelled()` in studio/journey-briefs.test.js (null `lines.at(-1)`): the label must close as `**Label**:`. Run that test on any docs/art/journeys edit (#1298, 52682bc).
- A greeting carried in session storage is cleared by every onChange with no account, including `/api/me` unreachable, and skipped by the `member && next` early return: read a new mark against every early return and transient null (#1299, 52682bc).
