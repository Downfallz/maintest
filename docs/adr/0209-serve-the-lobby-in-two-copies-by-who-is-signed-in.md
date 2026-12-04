# 0209. Serve the lobby in two copies, by who is signed in

Date: 2026-12-04

Status: Accepted (settled by the owner in [slow-network-invitation-plan.md](../tabletop/slow-network-invitation-plan.md), question 1). Amends [0166](0166-serve-the-table-s-files-once-compressed-and-revalidated.md) (one page is served in two copies).
Rulebook: none

## Context

The lobby's sign-in panel stays `hidden` until `/api/me` answers, so a signed-in player never sees it flash. On a
slow phone the invited friend, who is not signed in, sees the header alone until then, and the panel arrives late
and moves the page (#973). The page cannot know sooner: the session is an `HttpOnly` cookie (ADR 0122), and the host
serves one stamped copy of every page to everyone (ADR 0166), without reading the request's cookies.

## Decision

The host stamps who is signed in into the lobby's page: `<html data-session="in">` or `<html data-session="out">`,
on `/lobby` and on `/`, which serves it. The mark reads the session cookie as `AccountSessions.Read`
does: by its signature and its age, with no store read and no renewal. A session this host signed and not past its
lifetime reads `in`. No cookie, a forged one or an expired one reads `out`. A session refused only because its
account's generation was raised (a sign out everywhere on another device) reads `in` for one load, and `/api/me`
stays the last word. A guest's session reads `in` as well: the mark says a session exists, not that it is a member's.
Each mark is its own copy, stamped once and compressed once, with its own `ETag`, so a 304 never crosses them. The
answer carries `Vary: Accept-Encoding, Cookie` and `Cache-Control: no-cache, private`. Every other page keeps its
one copy and its headers. A host without accounts serves the lobby's one copy of today, with no mark. The service
worker does not change: it never keeps the lobby.

## Consequences

- Good: the page knows before any script whether to reserve space for the sign-in panel (G2 of the plan), at the cost of an HMAC
  per lobby load and nothing from the store.
- Good: `private` and `Vary: Cookie` keep a cache between the host and the phone from handing one person's copy to
  another; the copies hold no name, only `in` or `out`.
- Bad: the mark is wrong for one load after a sign out everywhere on another device, and for a guest, whose panel the page
  still shows once `/api/me` answers. The page reads the mark as a first guess, never as the answer.
- Bad: `Vary: Cookie` names the whole header, so a browser asks for the lobby in full, not a 304, whenever any
  cookie of the table changes, such as the daily renewal of the session.
- Neutral: the lobby is two cached copies instead of one; the other pages are unchanged.

## Alternatives considered

- Check the account's record too (the plan's question 1, b): always right, at one store read per lobby load, on the
  page a cold host serves first.
- A second cookie the page's script can read, set at sign-in and cleared at sign out (question 1, c): no change to
  how pages are served, but two cookies to keep in step, and a script must run before the page knows.

## Follow-up

- `TableFiles` (the lobby's two copies), `TableServer` (hands the mark to `Get`), `AccountApi.PageMark`.
- `table/README.md#routes` and `docs/reference/commands.md` say it.
- G2 of the plan: `table/lobby.html`, `lobby.css` and `account.js` read the mark.
