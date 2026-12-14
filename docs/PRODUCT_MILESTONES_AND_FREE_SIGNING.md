# Owner directive — meaningful releases and zero-cost product development (9 December 2026; release status reconciled 14 December)

Read this alongside the [interactive product contract](INTERACTIVE_PRODUCT_CONTRACT.md), [repository transition](GEN2_REPOSITORY_TRANSITION.md), and the [binding release policy](RELEASE_POLICY.md), which includes the 13–14 December offline-installer correction and explicit owner publication instruction. It does not relax scientific, security, legal, provenance or trust requirements.

## Release discipline

- Keep public Stable, public Beta, Stable maintenance and forward Beta separate. Small fixes, tests and engineering artifacts should continue without waiting for larger milestones.
- Do not turn each minor parser alias or packaging-only change into a public update. Group compatible verified changes into coherent releases that have a meaningful user-visible benefit. Urgent security, data-loss, crash or correctness fixes may warrant an independent patch; document the urgency.
- Stable 1.0.1 and Beta 1.1.0-beta.3 are now published as exact, independently byte-audited full offline manual Setup packages ([publication/readback](https://github.com/mohammadrezamie/mano-studio/actions/runs/49176363746), [download ledger](DOWNLOADS.md)). Keep all historical assets and evidence immutable. The owner's explicit publication authorization accepted only the recorded unfinished ordinary acceptance observations; never claim disconnected installation, runtime-present skip, upgrade, coexistence, rollback or complete data preservation were verified for these exact corrected packages. Automatic installation remains disabled.
- Prefer a substantial next Beta milestone, then independently qualify appropriate improvements for Stable. Version selection follows the actual delivered scope; no arbitrary calendar deadline, inflated completion percentage or forced major-version bump.
- A release must have a user-centered change summary, exact source/artifact provenance, available independent functional/native regression evidence, honest scope and known limitations. Apply the 14 December explicit manual-publication instruction to optional ordinary tests and documented residual risk; never weaken the full offline Setup design, security, redistribution, integrity or authenticity boundaries. Signing and automated installation remain separately gated.

## Product workstreams and measurable outcomes

| Priority / track | Concrete outcome | Acceptance evidence | Existing issues |
|---|---|---|---|
| P0 RTL/ASM and reliability | Correct bidirectional conversion, diagnostics at source, complete executable listings where representable, explicit unsupported/loss notices | Independent textbook golden cases, semantic CPU traces, installed import/convert/export/reopen tests, no unsafe false success | #246 #182 #279 |
| P0 UX and accessibility | Cohesive bilingual desktop workbench, restrained Liquid Glass, clear primary tasks, keyboard/RTL/IME, scalable panels and reliable draft/file flow | Before/after native captures, first-use task completion and action count, keyboard/focus, 100–200% DPI, both languages, error/cancel recovery | #183 |
| P0 performance | Profile startup, first editor ready, conversion, large-file handling, circuit interaction and CPU trace responsiveness; reduce measured bottlenecks | Reproducible baseline and candidate measurements, same hardware/runner class and fixture sizes; no fabricated improvement or arbitrary performance claim | #246 #183 |
| P1 engineering simulation | Direct-manipulation circuit lab, real probes/timing, CPU register/memory datapath, reusable cross-chapter modules with explicit adapters | Independent numerical or trace oracle, deterministic replay, invalid topology tests, .mano round trip and native interaction | #174 #267 #272 |
| P1 complete 13-chapter academy | Original bilingual topic-level lessons, live validated simulations where applicable, guided and independent exercises, quizzes/exams, local progress | Topic ledger with source, prerequisites, objective, model, tests, limitations and acceptance; chapter title alone never counts | #175 |
| P0 Update Center and distribution | Real opt-in notification, bounded download, authenticity checks, explicit install, recovery, isolated Stable/Beta feeds | Signed two-version installed Windows acceptance, wrong/tampered asset rejection, offline and cancellation behavior, saved-work preservation | #278 #412 #181 |

Work independently across these tracks while sharing the validated core and design system. Prioritize a complete user-facing vertical slice over a large list of disconnected superficial features. Track actual improvements by measurable task/engine evidence instead of a single invented percentage.

## Zero-cost and owner-only signing decisions

All new services, tools and signing routes must be free of monetary cost to the owner. Prefer existing public GitHub CI, open-source libraries, local tools and community/free plans with verified terms. Do not purchase, start a paid trial, create a billing commitment, select a paid certificate, or consume unrelated private repository quotas. Free-tier eligibility, licensing and limits must be verified before adoption; do not make a future cost guarantee about third parties.

- Tauri updater signing is a separate free cryptographic mechanism; keep private key/password on the owner's trusted machine and in protected CI secrets only. Prepare non-secret configuration and synthetic test keys first; production keys must never appear in chat, issues, commits or logs.
- Seek a genuinely free trusted Windows Authenticode route (for example SignPath Foundation if the project qualifies and the provider accepts it). Do not promise acceptance or SmartScreen bypass. A self-signed certificate is not a trusted public publisher certificate. Do not substitute Tauri signatures or hashes for Windows publisher identity.
- When a concrete free provider/application or production trust-key provisioning step is actually actionable, give the owner the exact official link and concise step-by-step instructions, explain what data is required, and ask only for owner-side actions that cannot safely be delegated. Do not request private credentials in chat. Do not ask the owner to provision keys prematurely or repeatedly.
- If no free trusted provider accepts the project, record the blocker; keep automated installation fail-closed and retain qualified manual downloads with accurate unsigned disclosure. Never bypass checks or spend money to remove the blocker.

## Continuous experience quality per product update (13 December 2026)

The owner requires continuous improvement of aesthetics, optimization and user-friendliness in every product update. Review the affected primary task flow as one package: hierarchy, clear actions, responsive layout, both locales, light/dark themes, focus and error recovery; measure relevant latency or resource use on comparable fixtures; capture real before/after evidence and describe actual changes in release notes. Prefer fewer steps and shared design primitives over new decoration or dependencies. For a narrowly scoped security fix or a non-visual maintenance update, explicitly explain why no UI change is warranted; never delay an urgent qualified patch for cosmetics. Preserve release evidence, native/offline and authenticity gates. No arbitrary performance or completion claims.

## Next integrated milestone

Forward Beta: establish an evidence-backed product checkpoint, with a coherent RTL/ASM/Computer task flow, UX improvements and measurable performance; implement the next real shared simulation/lesson slice, and prepare the zero-cost trust workflow in parallel. The current issue ledger is the source of truth for scope; record each verified feature and remaining gap in English. A public release decision follows meaningful scope, available evidence and the binding explicit owner-publication instruction, not the number of commits.

## Owner clarification — continuation means sustained execution (13 December 2026)

For every continuation request, pursue the most impactful feasible coherent milestone through implementation, evidence and safe integration, rather than returning after the first minor edit or routine test poll. If external qualification is running, advance compatible work or resolve a different concrete blocker; preserve the active exact head and avoid redundant full builds. Keep a durable English continuation record in a milestone document, issue or PR with outcomes, source identity, actual checks, blockers and next action. Do not pad the record with repeated status-only entries or manufacture changes merely to appear busy. Session/tool limitations and external gates must be reported honestly. The owner expects high-quality progress, not a promised duration or asynchronous assistant activity.
