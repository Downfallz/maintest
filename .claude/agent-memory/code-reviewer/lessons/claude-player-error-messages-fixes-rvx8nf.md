# code-reviewer lessons (branch claude/player-error-messages-fixes-rvx8nf)

- A fix applied at three call sites with a test at two leaves the third unpinned: devices.js went back to a bare `unsubscribe()` with devices.test.js green. Revert each call site in a private copy, not only the ones the tests name (#1355, 53eb048).
- An issue's "scope the catch to the one call" plan answered by guarding only the call the title named leaves the sibling throwers under the same catch: `showOwnNotice`'s unguarded `getNotifications` still reads as "could not turn notifications on" after a Test tap (#1355, 53eb048).
