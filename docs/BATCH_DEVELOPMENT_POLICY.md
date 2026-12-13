# Mandatory substantial-batch development policy

Owner directive, 10 December 2026. Scope: Mano Studio only; all development agents and active branches. This policy changes the cadence of engineering work, not the correctness or release acceptance standard. The binding rule in AGENTS.md takes precedence over historical small-PR/micro-iteration guidance.

## Required cycle

1. **Plan a coherent milestone.** Read current branch, active PRs, issue ledger, Graphify and existing product contracts. Select a meaningful user-facing capability or a related package of unfinished improvements. Define concrete outcomes, affected layers, acceptance criteria and known constraints. A continuation request means advance the milestone, not stop after the first tiny task.
2. **Implement substantially before qualification.** Complete related work in the appropriate engine, integration, workbench, learning/simulation, documentation and tests as applicable. Prefer measurable changes to real product behavior over endless test-only increments. Keep source changes reviewable and modular; multiple commits can belong to one coherent candidate. Inspect dependencies and preserve parallel agents' work. Do not manufacture unrelated changes merely to make a diff large.
3. **Prepare the integrated candidate.** Combine compatible work before opening or updating its qualification PR. Check the complete diff, dependency/license changes, test inventory and source provenance. Record the milestone outcome and remaining gaps. Use inexpensive static analysis, compile checks and focused tests during implementation when necessary; do not treat these as full qualification or repeatedly rebuild packages for each small edit.
4. **Run consolidated comprehensive verification.** After the implementation batch is complete, run all applicable regression, cross-engine parity, independent semantic, workbench, native Windows, packaging and security checks on the same candidate as required by existing gates. Use existing free infrastructure and parallel independent checks where appropriate. No fabricated passes or release claims.
5. **Resolve failures and integrate.** Investigate failures, batch related corrections, rerun the necessary gates on the final candidate and verify exact tested source/tree before merge. Do not waive applicable tests or claim a stale result qualifies changed runtime code. Preserve manual/native, offline, update-signature, publisher and public release gates.
6. **Advance to the next substantial milestone.** Record verified product outcomes, exact evidence, blockers and next integrated scope in GitHub and Graphify. Do not publish a version for every minor patch; use the existing meaningful-release policy and independent Stable/Beta lanes.

## Exceptions and safeguards

- An urgent security, data-loss, crash or correctness incident, or a genuine blocker that prevents safe progress, may require a narrow isolated repair and targeted immediate verification. Document why the exception is necessary. A normal small fix alone is not a reason to run another full packaging cycle.
- Do not postpone necessary local feedback, debugging or safety checks. The prohibition concerns repetitive full qualification and stopping the product-development cycle after minor changes, not writing tests or diagnosing defects.
- Do not merge unrelated work, inflate scope with needless rewrites, disable checks, change branch protections, spend money, consume unrelated private repository quotas or touch unrelated projects.
- Public tags, releases and installed artifacts are immutable unless an existing authorized release procedure expressly permits a new publication. Stable maintenance remains independent; a major Beta milestone must not delay an urgent qualified Stable fix.
- Current in-flight PRs and their test evidence are preserved. Reconcile compatible changes into the next meaningful milestone and document supersession only after verifying unique changes. Do not cancel useful running checks or merge unqualified changes merely to comply with the new cadence.

## Review checklist

- What substantial product outcome is delivered by the complete batch?
- Which related tasks were completed together, and what is deliberately out of scope?
- Was Graphify scoped to this repository and checked against actual source?
- Was comprehensive qualification triggered after implementation, rather than after each micro-edit?
- Are the applicable exact-source test evidence, known limitations and independent release gates preserved?

A documentation-only owner-governance change does not require an artificial application build or new release. Validate the policy text and exact repository diff, preserve branch histories and record the affected branches. This exception does not apply to runtime changes.

## Owner clarification — continuation means sustained execution (13 December 2026)

For every continuation request, pursue the most impactful feasible coherent milestone through implementation, evidence and safe integration, rather than returning after the first minor edit or routine test poll. If external qualification is running, advance compatible work or resolve a different concrete blocker; preserve the active exact head and avoid redundant full builds. Keep a durable English continuation record in a milestone document, issue or PR with outcomes, source identity, actual checks, blockers and next action. Do not pad the record with repeated status-only entries or manufacture changes merely to appear busy. Session/tool limitations and external gates must be reported honestly. The owner expects high-quality progress, not a promised duration or asynchronous assistant activity.

## Binding escalation — execution and reporting cadence (13 December 2026)

The owner rejected the repeated short continuation cycle even though earlier substantial-batch rules were already recorded. This is an execution correction, not a request for more status documents.

**Session completion rule.** Before closing a continuation, assess whether more related work is actually executable in the available session. If so, continue with the highest-value compatible task. A single completed commit, test dispatch, green check, or waiting workflow is not by itself a completion condition. Do not return just because an arbitrary short interval has elapsed. Do not promise to work after the session ends.

**One coherent package.** Group related implementation, failure investigation, tests, acceptance evidence and UX improvements. During external qualification, retain the exact head; pursue independent blockers or another justified part of the roadmap instead of rebuilding the same application after each small harness edit. When a release package is eligible for retention, preserve its exact bytes and SHA-256 with the evidence so independent reviews can use the same artifact. Do not publish unapproved review bytes or conflate a review result with production qualification.

**Decision at session end.** The final record must distinguish implemented, verified, merged, downloadable, and publicly released. Identify the real product outcome, the substantive tasks completed together, and concrete remaining gates. If no further meaningful execution is possible, record the actual tool/access, owner-only, or external blocker; do not invent duration, percentages, or progress. A narrow repair may be necessary, but it does not excuse a return after the first minor step when independent work remains.

**Priority and enforcement.** This clarification applies to main, forward Beta, Stable maintenance, and active review/candidate branches. Frozen exact candidate commits and running jobs are not rewritten solely to carry governance prose. Current owner-authorized legal, native, offline, security, authenticity and data-preservation gates remain mandatory. No paid services or unrelated repository work. The canonical rule is mandatory even if an older branch copy has not yet been refreshed.
