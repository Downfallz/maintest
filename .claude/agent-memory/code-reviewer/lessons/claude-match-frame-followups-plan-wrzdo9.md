# code-reviewer lessons (branch claude/match-frame-followups-plan-wrzdo9)

- Widening a "the bell joins the menu" media query to a new viewport also widens what the tutorial's hide rule misses: `.inbox-button` is hidden in a tutorial, `.menu-inbox` and the toggle's badge are not. Grep every rule on the moved control (M5, 1729a82).
- A spec comment that names a drawn badge ("its count on the menu's button") over a fixture whose inbox answers 204 asserts nothing about the badge: check the fixture gives a count (M5, 1729a82).
