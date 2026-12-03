# code-reviewer lessons (branch claude/ux-match-frame-700px-ut9hrl)

- Wrapping a node's text in a child span renames what the access walk names: `lossInPage` names the innermost box with its own text node, so `clipped #reading-detail` in `access-known.json` becomes `#reading-detail > span:nth-of-type(1)` and the PR walk at 320 fails on both lists. Grep `access-known.json` for every id whose text the diff moves (b986443).
- `order: -1` to put a menu entry first moves it on screen but not in Tab or reading order (WCAG 1.3.2, 2.4.3). Where the entry is hidden on every other page, move it in the markup instead (b986443, #1371).
