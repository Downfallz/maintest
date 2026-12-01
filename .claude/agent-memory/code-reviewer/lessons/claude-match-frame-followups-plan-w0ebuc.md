# code-reviewer lessons (branch claude/match-frame-followups-plan-w0ebuc)

- `scrollLeft +=` on a `scroll-snap-type` row re-snaps to the nearest point: a 100 px wheel notch never moves it, while the spec's `mouse.wheel(0, 240)` passes; `scrollBy` snaps in the direction. Probe a wheel at 100 and 53 px (M4, 8ef3284).
- A control disabled at the end of its own action (a scroll arrow) drops keyboard focus to `body`: press it with Enter to the end and read `activeElement` (M4, 8ef3284).
- A fix named in a stage's critique ("re-centres when the width changes") shipped with no spec: delete it in the bundle and run the suite (M4, 8ef3284).
- Round two: every round-one fix was confirmed by taking it out of a private copy, rebuilding the bundle and watching its spec go red. On the `proximity` snap row, `scrollBy` moves a 4 px trackpad delta by 4 px and snaps a 100 px notch to the next card, so it does not jump a whole card per trackpad event (M4, 426fb13).
