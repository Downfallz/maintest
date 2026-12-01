---
name: reviewers
description: Review the current branch, or a pull request, with the reviewers its paths call for (scripts/review/reviewers.mjs) - code, domain, host, pages, design, copy, infrastructure, security, statistics - run in parallel, then check each finding against the code and sort it - fix now, an issue, or dismissed with the reason. Use before /ship, after /verify, or when the owner says "relis", "review", "fais relire". Named reviewers because Claude Code has its own /review.
---

# Reviewers

The repository's reviewers read a change from one angle each. This picks them, runs them, and does not take
their word for it.

1. The commit. Commit what is to be reviewed first, so a reviewer reads one named state of the tree. The
   current branch: `git fetch origin main`, the sha of `HEAD`, and the range `origin/main...<sha>`. A pull
   request: its head fetched by name (`git fetch origin <branch>`), the sha of `FETCH_HEAD`, and
   `origin/main...<sha>`. Then copies of that commit, outside the checkout, one per call of
   `dir="$(mktemp -d)" && git archive <sha> | tar -x -C "$dir" && echo "$dir"`: one shared by the reviewers that
   only read, and one more for each reviewer that builds or tests (`code-reviewer`, `host-reviewer`), its own.
   A reviewer that builds a copy changes it (`bin/`, `obj/`), and one that sees a test red takes the fix out of
   it; in a shared copy the other reads that mutant as the commit (issue #1336). Note the paths it prints: shell
   variables do not outlive a call. A reviewer that builds or tests its copy needs the ignored inputs:
   `table/battle-build/`, copied in before `dotnet build` (the Cli tests read it), and DataBuilder's `data/dst/`,
   for the real-engine specs.
2. The reviewers: `git diff origin/main...<sha> | node scripts/review/reviewers.mjs`. The whole diff, not
   `--name-only`: a page script that adds a raw colour, an inline style or a class calls for `design-reviewer`
   by what it adds, not by its name. It exits 1 when it receives no path (a failed `git diff`). Fix the range;
   do not read that as "no reviewer". Add `archivist` only to answer a question a finding raises ("is this
   decided?"); it is not a reviewer.
3. Run them in parallel and in the foreground: one Agent call each in the same message, with
   `run_in_background: false`. The memory writes of `code-reviewer` and `host-reviewer` are allowed in advance
   (`.claude/settings.json`), but a background agent is still refused every other tool not allowed there, such
   as a build in the copy. Each prompt gives the sha, the range `origin/main...<sha>`, the path of the reviewer's
   copy (its own for `code-reviewer` and `host-reviewer`, the shared one for the others) and the pull request's text, never your own reading of the change, so the review is not anchored on it. It tells the
   reviewer to read the changed files in the copy, never in the checkout, and to start its report with
   `Reviewed: <sha>`.
4. Edit nothing in the tree until every reviewer has reported: the checkout would no longer be the commit they
   read, and the findings would mix several states of it (issue #740). A fix that cannot wait means stopping the
   reviewers, removing the copies, committing, and running them again on copies of the new sha.
5. Check every finding before you act on it, against the sha it names: open the file at the line, and confirm
   the failure it claims (a test that fails, a path through the code, a rule it breaks). A finding that does
   not hold is dismissed, with the line that shows why.
6. Sort what holds:
   - **Fix now**: a bug, a security hole, a broken rule, a missing test or a stale doc in what this change
     touches. Fix it in this branch, with a test that failed before when it is a bug.
   - **Issue**: true, and outside this change or this stage. It goes to `/wrap-up`, which opens it.
   - **Dismissed**: wrong, or already handled; say where.
7. After the fixes, `/verify` again. A second round only for the reviewers whose findings changed code.
8. Report to the owner, in French, on a phone's screen: the reviewers that ran, then the three lists, one line
   a finding with its file. In the pull request's `## Notes for the reviewer`, the same three lists in English.
9. Remove the copies: `rm -rf` each literal path step 1 printed, never a `$(...)` the safety check refuses.

`code-reviewer` and `host-reviewer` keep a memory under `.claude/agent-memory/`; it works in cloud sessions (the
W5 trial in `docs/engineering/ai-workflow-plan.md`). What they write there, one `lessons/<branch>.md` file each,
is committed with the change, like any file; `/retro` folds those files into `lessons.md`.
