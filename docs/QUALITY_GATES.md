# Product quality gates

Owner decision, 30 November 2026. A beautiful modern interface, effortless operation, genuine simulation and mathematical correctness are primary product requirements, not optional polish. The currently installed RTL workbench has reported failures; exact new failing input/version is not yet available. A successful CI run does not invalidate user reports or prove zero defects.

## P0: current generation reliability

- Reproduce user-reported input/output using the exact installed version; record literal expected/actual output and diagnostic. Cover textbook decoder-qualified RTL, all 25 named instructions (32 direct/indirect forms), timed/untimed, spacing, ASCII/Unicode, BOM/CRLF, file/paste/builder routes and unsupported sequences. Verify the actual GUI and frozen executable, not just pure functions. An arbitrary internal register transfer may have no single equivalent assembly opcode; show a useful distinct diagnostic, never fabricate an instruction.
- Unexpected conversion failures must not crash the workbench, leave stale output or allow exporting incorrect data. Preserve input and prior files, enable retry, record error details locally. Regression tests require independent expected results. [#182](https://github.com/mohammadrezamie/mano-studio/issues/182).
- Correct attribution: Dr. Siavash Eshaghi, Assistant Professor and faculty member; four student developers in [CONTRIBUTORS](../CONTRIBUTORS.md). English-only root README. Retain historical credits in exact frozen artifacts until a rebuilt candidate passes.
- Maintain durable [download center](DOWNLOADS.md), exact source fallback, verified candidate links, and official versioned Release assets only after security/licensing/native acceptance. [#181](https://github.com/mohammadrezamie/mano-studio/issues/181).

## CI desktop-preview retention — [#181](https://github.com/mohammadrezamie/mano-studio/issues/181)

The standard Tests workflow still captures and uploads actual desktop previews on both operating systems after its unchanged regression assertions. For future uploads only, retain routine previews for 30 days when the original pull-request event identifies a non-draft, unlabelled, same-repository PR targeting main, with an ordinary `fix/`, `feat/`, `feature/`, `ci/` or `test/` branch and no review, release, gallery, security or other evidence designation in its branch or title. Main pushes, labelled PRs, release/review/audit/gallery/other non-routine routes, forks, drafts, non-main targets and missing or ambiguous event metadata retain the 90-day baseline.

Designate any intended exact visual evidence before the normal capture event: use a protected review/gallery branch or apply the `retain-exact-evidence` PR label before the next qualifying event. Existing track labels also preserve the longer window. The selector uses the original event snapshot; changing labels after a capture begins or rerunning the old event does not extend an existing archive. If an ordinary capture later becomes significant, retain its verified exact bytes before it expires; do not rebuild or silently substitute a different screenshot. A gallery selection must be imported promptly using its pinned run, artifact, source and archive/member SHA-256 values, with durable committed assets and provenance kept independently of the temporary archive.

The standard Tests workflow pins each external GitHub Action to its full commit SHA from the official upstream repository; its version tag is retained as a maintainer-readable comment. Review the official tag-to-commit mapping before updating a pin and qualify the resulting exact workflow in ordinary CI. This boundary does not change release, signing, installer, evidence-import or vendor workflows.

This policy does not change any existing expiry, artifact name, test, capture, installer, release, evidence-import workflow or official download. The 90-day class is not indefinite archival storage and confers no release approval. Preserve exact authorized release evidence separately under [the release policy](RELEASE_POLICY.md). No README/download change is needed for this internal CI retention policy.

## P0: Generation 2 usability and visual foundation

[Experience and release-first requirements](GEN2_EXPERIENCE.md) are mandatory: first-run language and skippable tour, Liquid Glass-inspired material system and early offline packaging. No forced tutorial does not mean no tutorial.

Aim for contemporary polished web-app quality in a desktop engineering workbench: restrained visual hierarchy, typography, consistent spacing, accessible contrast, contextual controls and purposeful animation. Design from real tasks; avoid crowded dashboards, tiny controls, generic card walls and excessive glass effects. Default to a clean, focused workspace with a conventional menu/activity bar, clear next action and required offered language-first first-run tour with skip/replay, no compulsory training flow. Separate Learn and Labs. Use real state-driven schematic interactions.

Acceptance tasks (proposed measurable targets, not observed results):
| Task | Pass condition |
|---|---|
| First RTL conversion | From fresh start, find translator, paste a valid program, translate and export without tutorial; no hidden required settings; first-run guide can be skipped. |
| Invalid RTL | Show line/column and actionable explanation; preserve source, clear/mark stale output, disable export, allow correction and retry. |
| First circuit | Place inputs, gates and probe by drag/drop or keyboard, connect pins, toggle signal, see correct result; undo and reopen. |
| First lesson | Navigate the course, follow worked example, open a corresponding lab and return without losing progress or unsaved document. |
| Visual/accessibility | No clipping/overlap, consistent focus and readable text in English/Persian, Light/Dark/Night and 100–200% DPI on supported Windows. |

Record completion rate, time, errors, action count, real screenshots and native environment. Review with actual users before claiming usability. No artificial benchmark or fake simulation. [#183](https://github.com/mohammadrezamie/mano-studio/issues/183) and [technology evaluation #179](https://github.com/mohammadrezamie/mano-studio/issues/179). Preserve existing generation while testing Gen 2; no wholesale replacement before parity and acceptance.
