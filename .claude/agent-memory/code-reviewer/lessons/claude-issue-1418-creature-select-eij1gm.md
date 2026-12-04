# code-reviewer lessons (branch claude/issue-1418-creature-select-eij1gm)

- A layout spec whose geometry clauses read only the element the fix hides (`one.tag ? ... : []` with `.creature-tag` now `display: none`) is vacuous on the branch: it is red on main and green on the branch only through what it no longer measures. Ask it to measure what now carries the look (the name pill) against each other and the field (#1418, daeec87).
- A 568x320 field fix measured on bare creatures: one condition icon (a stun) adds a badge row and lifts a front-row name ~20 px onto the back row's. Probe the fix with a stunned or conditioned target before trusting "off the names" (#1418, daeec87).
