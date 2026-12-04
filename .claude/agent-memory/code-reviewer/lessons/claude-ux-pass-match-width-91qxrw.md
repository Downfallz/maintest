# code-reviewer lessons (branch claude/ux-pass-match-width-91qxrw)

- A UX pass that closes layout issues with CSS and a page function (`keepTagsInside`) shipped no browser spec; a 20-line probe on `battle-density.spec.js`'s `signedInSeat` at 568x320 went red on main (sheet's x under the account, click times out) and green on the branch: ask for that probe as the spec (7a34bfd).
- A new page measure wired into a shared hook (`keepPlaquesInside`) and a shared CSS var widens to every media query that reads the var: here the portrait phone's docked tag also moved (0 to 4 px at 320). Diff the old rule's other uses of the var (7a34bfd).
