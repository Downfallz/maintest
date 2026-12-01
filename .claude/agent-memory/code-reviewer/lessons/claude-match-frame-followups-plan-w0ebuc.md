# code-reviewer lessons (branch claude/match-frame-followups-plan-w0ebuc)

- `scrollLeft +=` on a `scroll-snap-type` row re-snaps to the nearest point: a 100 px wheel notch never moves it, while the spec's `mouse.wheel(0, 240)` passes; `scrollBy` snaps in the direction. Probe a wheel at 100 and 53 px (M4, 8ef3284).
- A control disabled at the end of its own action (a scroll arrow) drops keyboard focus to `body`: press it with Enter to the end and read `activeElement` (M4, 8ef3284).
- A fix named in a stage's critique ("re-centres when the width changes") shipped with no spec: delete it in the bundle and run the suite (M4, 8ef3284).
