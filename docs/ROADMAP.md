# Mano Studio roadmap

## Current priorities

The [interactive product and acceptance contract](INTERACTIVE_PRODUCT_CONTRACT.md) and [transition checkpoint #246](https://github.com/mohammadrezamie/mano-studio/issues/246) govern new work. Use [CONTINUE](CONTINUE.md) and [STATUS](STATUS.md) to find implementation and test evidence, then confirm the current branch and exact CI before acting on a snapshot.

1. **Trust the converter.** Prioritize bidirectional RTL and Assembly, independently verified Mano semantics, explicit diagnostics, and correct file workflows. Legacy results are useful for comparison but are not the correctness oracle.
2. **Qualify the native product.** Keep Stable and Beta independent of implementation. An unsigned engineering preview or installed smoke test is not a public release or hands-on Windows acceptance. Track real Save As in [#283](https://github.com/mohammadrezamie/mano-studio/pull/283) and the signed update path in [#278](https://github.com/mohammadrezamie/mano-studio/issues/278). Use [DOWNLOADS](DOWNLOADS.md) for verified package evidence and [RELEASE_POLICY](RELEASE_POLICY.md) for publication gates.
3. **Build complete, verifiable learning units.** Use the [curriculum coverage ledger](CURRICULUM_COVERAGE.md), real engines, bilingual examples and assessments. Cross-chapter composition is tracked in [#272](https://github.com/mohammadrezamie/mano-studio/issues/272); chapter entries and demos do not by themselves establish full textbook coverage.

## Historical implementation plans

The notes below record earlier goals and dates, not current schedule, platform, implementation, or release authority. The [foundation reset](FOUNDATION_RESET.md) superseded the mandatory Learning Center gateway. The current architecture decision is quality-driven rather than requiring Python, Qt, or permanent parallel Gen 1 development.

### Next-generation UX proposal — 27 November 2026

At the 30 November foundation reset, the new shell was a proposal rather than accepted implementation.

Owner requested an initial in-app language setup and guided interactive tour, inspired by modern onboarding experiences. Track [#56](https://github.com/mohammadrezamie/mano-studio/issues/56) independently of the frozen initial Stable 1.0.0 and Beta 1.1.0-beta.1 releases. Do not restart their accepted regressions for this new feature.

Sequence: choose English or Persian before the introduction; immediately apply language, typography and text direction; introduce the actual workspaces through a short Next/Back wizard; persist completion; offer an optional spotlight/coach-mark tour with Next, Back, Skip and Finish. Replay via Help, and move persistent language selection into Settings. No accounts, network, forced tour, duplicate translator or artificial delays. Preserve user settings and unsaved work. Validate both languages, all themes, keyboard navigation, reduced motion, scaling and first-run/upgrade persistence. Full acceptance checklist is in #56; implementation is pending.

---

### Original one-week delivery target
One-week target, not guarantee. P0: correct translator + tests, GUI editor and visual builder, file import/export, bilingual interface, Windows installer. P1: assembler and instruction-level simulator, update check, docs and examples. P2: timing visualization, richer debugger, recovery, reports, direct verified update installation.
Day 1: confirm dialect, implement standalone translator and tests. Day 2: expand verified rules and CLI. Day 3: desktop shell/editors. Day 4: visual builder, file operations and localization. Day 5: assembler/simulator if P0 stable. Day 6: Windows CI, installer, update checks and clean-machine testing. Day 7: fix bugs, defense guide, release candidate. Only explicitly marked 0.x prereleases are permitted for the classroom target. Stable v1.0.0 requires later explicit owner approval; see RELEASE_POLICY.md.
Acceptance: sample RTL file -> correct ASM file; same output via builder; invalid input diagnosed; English/Persian UI; installer installs/uninstalls on clean Windows; readable Python source accessible; offline translation; update check handles network errors. Never label untested features complete.

### Earlier bidirectional translation proposal (P2, issue #8)
After stable RTL-to-ASM delivery, add assembly-to-canonical-RTL translation. Preserve forward mode, use shared instruction catalog, explicitly handle directives/labels, and test direct and indirect round trips. Reverse translation cannot recover arbitrary original RTL or formatting. Not required for initial academic delivery.

Classroom target: week of 2026-11-30 to 2026-12-06. Prioritize a tested Windows RTL-to-ASM beta. See [release and comfort policy](RELEASE_POLICY.md). Defer advanced visual effects and complete simulator if needed.

### Earlier development-only priority override
Development quality first. Installer/release and manual acceptance are deferred until owner explicitly requests them. Expand core assembler, instruction-level simulator, program lab, calm graphics and educational usability. Classroom review does not require a release. See RELEASE_POLICY.md.

### Earlier Logic Lab expansion plan
See LOGIC_LAB.md for chapters 1–4 and future topics. Maintain optional labs separate from the required RTL translator. Develop custom circuit design, sequential logic, waveforms, ALU, data representation and chapter-aligned learning in incremental modules.

### Earlier full-book coverage plan
Track all 13 original third-edition chapter families in CURRICULUM_COVERAGE.md and issue #13. Build original mathematically verified functional models incrementally. The classroom Windows candidate does not require full-book completion; prioritize quality and correctness over number of modules.
