# Product quality gates

Owner decision, 30 November 2026. A beautiful modern interface, effortless operation, genuine simulation and mathematical correctness are primary product requirements, not optional polish. The currently installed RTL workbench has reported failures; exact new failing input/version is not yet available. A successful CI run does not invalidate user reports or prove zero defects.

## P0: current generation reliability

- Reproduce user-reported input/output using the exact installed version; record literal expected/actual output and diagnostic. Cover textbook decoder-qualified RTL, all 25 named instructions (32 direct/indirect forms), timed/untimed, spacing, ASCII/Unicode, BOM/CRLF, file/paste/builder routes and unsupported sequences. Verify the actual GUI and frozen executable, not just pure functions. An arbitrary internal register transfer may have no single equivalent assembly opcode; show a useful distinct diagnostic, never fabricate an instruction.
- Unexpected conversion failures must not crash the workbench, leave stale output or allow exporting incorrect data. Preserve input and prior files, enable retry, record error details locally. Regression tests require independent expected results. [#182](https://github.com/mohammadrezamie/mano-studio/issues/182).
- Correct attribution: Dr. Siavash Eshaghi, Assistant Professor and faculty member; four student developers in [CONTRIBUTORS](../CONTRIBUTORS.md). English-only root README. Retain historical credits in exact frozen artifacts until a rebuilt candidate passes.
- Maintain durable [download center](DOWNLOADS.md), exact source fallback, verified candidate links, and official versioned Release assets only after security/licensing/native acceptance. [#181](https://github.com/mohammadrezamie/mano-studio/issues/181).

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
