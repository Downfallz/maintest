# code-reviewer lessons (branch claude/match-frame-followups-plan-2h1ps5)

- A listener-order fix (`capture: true` on the dialog's `close`) went red without the fix only through the spec's own listener recording `activeElement` at close; the user-visible `focusin` sequence was identical without it. The comment's claimed effect ("passes the focus by the Combat button") was never reproduced. Take the fix out and check which assertion goes red (M6, ac88801).
