# code-reviewer lessons (branch claude/slow-network-invitation-plan-4wqbir)

- A page served in per-request variants (ADR 0209, the lobby by session mark) has its "304 never crosses" claim tested only on `TableFiles.Get` with the mark handed in by hand; the route tests read the mark and the headers but never send `If-None-Match`. Ask for one crossing through the route (G1, eab2e08).
- An ADR sentence that settles a case the next stage depends on ("a guest's session reads `in`") had no test; read each "reads X" sentence of an ADR's Decision against a test that names it (G1, eab2e08).
