# code-reviewer lessons (branch claude/issues-1409-1408-1363-a96mjk)

- A sheet docked at a measured `--bar-foot` (the round's bar's bottom) misses the member header, which is absolutely positioned and taller than the bar where `(max-height: 520px)` makes the bar 46 px: at 501 to 520 px tall the sheet lies on the menu, bell and account. A brief's "read in the code, not filmed" range is where to probe first (#1363, 150ba4b).
- Serving main's CSS with `page.route('**/battle.css')` in a copied spec shows a CSS-only fix's spec red without a second build (150ba4b).
- A live.ts fix is proven red without a rebuild: `sed` the minified `table/battle-build/live.js` in the copy (selectors survive minifying), run the spec, restore from a backup and `cmp` (d7385ea, 1280 by 510: 46 against 74).
