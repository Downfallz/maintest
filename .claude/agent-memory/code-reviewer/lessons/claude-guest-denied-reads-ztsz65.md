# code-reviewer lessons (branch claude/guest-denied-reads-ztsz65)
- A fix for "a guest asks a route it is refused" covers the routes the issue names; log the page's whole request list in the spec (guest battle still asked /api/feedback and /api/lobby/push, both 403 by TableServer's NamedBeforeTheTables): ask for the allowed-set assertion the home spec uses (#1296/#1297, fceedf1).
