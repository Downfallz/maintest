# code-reviewer lessons (branch fix/1423-runner-font)

- A rule that says "as X does" is read against X and against the spec in its own evidence: the font rule pointed at lobby-home.spec.js's `body *` override (which also swaps the shipped Marcellus headings), and the plaques spec from the evidence still did not pin the font (#1423, 366b0a3).
