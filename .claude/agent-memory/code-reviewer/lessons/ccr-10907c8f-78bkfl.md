# Lessons from the review of the accounts follow-ups (#1333, #1334, #1218, #1286; reviewed at d6876d8)

- The panel's `TableHost.JobsTabAsync` copy of a chore keeps missing what the tend composition gains (#1159, #1225, now #1286): a chore the job gains is wired there too, with a test through `JobsApi.TendRoute`.
- A sentence added to an ADR's `Status:` line breaks `AdrFileTests` unless `docs/adr/README.md` is changed too; an accepted ADR is not edited for a follow-up anyway.
- A per-store "costs its sweep alone" promise needs a test that makes one listing throw and sees the others still sweep (#1286).
