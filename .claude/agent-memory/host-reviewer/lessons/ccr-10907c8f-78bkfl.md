# Lessons from the review of the accounts follow-ups (#1333, #1334, #1218, #1286; reviewed at d6876d8)

- A notice tag keyed only by its subject (`sign-in:{name}`) collapses "removed" then "added" of one provider into "added", hiding a swap: a security notice's tag is unique per change (#1218).
- A sweep moved into `table-tend` that reuses an API use case (`Friends.ForgetAsync`) loses the API's per-process lock: check that the store write is conditional (#1286).
- The orphan re-read in `IdleGuests` (`FindAsync(left)`) was unpinned again, as in #1253: ask for a test with an account made after the listing (#1286).
- An account notice written straight to `AccountNoticeLog.AddAsync` skips the door's re-check against a deletion in flight (`AccountNotifier.KeepAsync`).
