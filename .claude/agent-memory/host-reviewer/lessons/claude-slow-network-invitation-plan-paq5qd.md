# host-reviewer lessons, G3 of slow-network-invitation-plan (claude/slow-network-invitation-plan-paq5qd)
- The table sends no Content-Security-Policy (only showcase/_headers has one): an inline `<script>` in table/*.html runs; recheck if a CSP header is ever added to TableServer or Cloudflare (G3, 7029c42).
- live.ts `choose()` runs again on every return to a hidden tab and on a bfcache pageshow (visibilitychange -> suspend, view = null): a change to what choose shows (the #loading card) changes every phone's return, not only the first open (G3, 7029c42).
- `seat=` on a live `/battle?table=` address is read by no host route and no seat filter (battle-seats.js filters on `table` and the linked tokens only); only replayOf reads it, for a recording (G3).
