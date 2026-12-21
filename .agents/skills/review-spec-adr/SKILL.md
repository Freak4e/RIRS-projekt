---
name: review-spec-adr
description: Review a MohorjevaManager pull request against its user story, feature specification, and accepted architectural decisions. Use after merging a PR or when asked to assess its compliance with specs and ADRs.
---

# Review a pull request against specs and ADRs

1. Identify the pull request and record the precise base and head commits.
   For a merge commit, compare the state before and after the merge. For
   squash or rebase merges, get the PR's original commit range from GitHub.
   Use `git diff --name-status <base> <head>` to inventory the change.
2. Read `AGENTS.md`, the affected stories in `docs/05-uporabniske-zgodbe.md`,
   and the matching `spec.md`, `plan.md`, and `tasks.md` under `docs/specs/`.
   Read the accepted ADRs in `docs/adr/` that govern the changed behavior.
   Use the documentation at the reviewed revision. Flag any change that
   deletes or relaxes a requirement it would otherwise violate.
3. Follow the relevant entry points from the UI or HTTP route through
   authorization, validation, and persistence. Compare the implementation
   and tests with each applicable acceptance criterion. Check role and error
   paths where relevant. Identify which claims are supported by inspection,
   tests in the PR, or an actual run.
4. Report concrete departures, referencing the PR revision's file and line,
   the precise requirement or ADR, the observed effect, and a proposed fix.
   Mark conflicting or insufficient documentation as **Ni mogoče presoditi**.
   State the specific question that the documentation needs to answer.
5. Return a short Slovenian summary with the PR link, reviewed commits, and
   the result. List confirmed departures first and use **Skladno** for
   requirements with evidence. Say which checks were executed. Draft an
   issue only when requested, and keep the repository unchanged during review.
