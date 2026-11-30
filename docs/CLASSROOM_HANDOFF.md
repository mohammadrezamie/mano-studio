# Classroom export safety — 2026-11-30

Source review found two GUI export gaps: direct export calls could write empty output, and hard-linked output aliases could overwrite the RTL input. A focused patch rejects both and adds bilingual regression tests. New exact-head CI and Windows package are pending; earlier candidate evidence does not cover this patch. Native classroom acceptance remains open.

# Classroom presentation handoff — 2026-11-30

**Start with [P0 issue #102](https://github.com/mohammadrezamie/mano-studio/issues/102).** The previously rejected build is superseded by the verified x64 development candidate below. Presentation target: 2026-12-01. The candidate passed hosted tests and installer smoke, but the owner must still install and inspect it on the actual classroom Windows machine before treating it as accepted.


## Latest verified checkpoint — 30 November 2026

- Main merge commit: `946cab8a402201909ec647ddbec8433a262f1245`; PR #135 and PR #136 are merged.
- Final code head `419f1aadb6f91220fb2a1be34f3dedf67973c11d`: [run 46347659064](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347659064) passed **1,469 tests on Ubuntu and 1,469 on Windows**, with zero failures, zero skips and zero pytest warnings.
- [Windows package run 46347653309](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309) succeeded: Portable and Setup built; frozen smoke passed; Setup installed, launched in the offline smoke test, and uninstalled.
- **Installable candidate:** [Download Windows Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309/artifacts/15344364273). Extract it and run `ManoStudio-Setup-v0.3.0-dev.1-x64.exe`. ZIP SHA-256: `cf651f2e9b1bab8d9cb41810f364e7e5cee40f451d2a4beebf68085b0d35d251`. [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309/artifacts/15344931846) is also available. Artifacts expire after 14 days.
- This is a development candidate, not a public Stable/Beta release; Windows x64 only. It is not signed. Windows may display a SmartScreen warning. Do not bypass security warnings blindly; verify the artifact source and checksum.
- The full Persian About acknowledgment is now included and uses **سیاوش اسحقی**. The exact text is: `به درخواست استاد سیاوش اسحقی، عضو هیئت علمی دانشگاه آزاد اسلامی، واحد علوم و تحقیقات؛ با سپاس از تعریف پروژه درس معماری کامپیوتر و میکروکنترلر و تشویق به یادگیری عملی. این پروژه مستقل دانشجویی با هدف پیوند مفاهیم کتاب درسی با تجربه تعاملی توسعه یافته است.`
- The seven-transfer sample containing `E ← AC(15)` must not be reduced to `CLA`; the side effect on E is not preserved. It correctly remains a semantic no-equivalent diagnostic.
- Stable/Beta next steps are tracked separately: [Stable #138](https://github.com/mohammadrezamie/mano-studio/issues/138) and [Beta #139](https://github.com/mohammadrezamie/mano-studio/issues/139). Do not use wholesale merges between their divergent branches and main.


## Immediate priority
A polished offline Windows x64 classroom demo, installed from one Setup.exe, with RTL-to-Assembly prominent by default. Correct Persian instructor spelling: **سیاوش اسحقی**. English working transliteration: Siavash Eshaghi; the Persian spelling is authoritative. The full academic acknowledgment is integrated in main and in the verified development candidate. Stable/Beta source branches need separate backport validation tracked by issues #138 and #139. Historical installer bytes must not be reused.

## Resume points
- Stable native-TLS source: PR #98 and #101. Previous automated build 46185002997 passed; subsequent exact payload remediation #99/run 46185480276 passed, artifact 15279447690. Its installer SHA256 b36b9bdb170b1ffedd2d52d9176c52c81d9dafb9389deddcf8be849561f844c2 identifies the OLD rejected installer only. Do not reuse as final. The notice and Mesa reconciliation procedure needs to be repeated on the corrected build.
- Stable and Beta drafts IDs 460598745 and 460607136 remain private; neither is a public release. Actions draft uploads verified, public promotion still unverified. Owner authorization in AGENTS.md and RELEASE_POLICY.md.
- #100 repository layout migration: 3a5a25bbd064374e05021f3ec18ead6d37997698, run 46187576924. Only two root Python files; academic converter unchanged. Full validation and merge pending at last check. Do not make this migration a prerequisite of classroom build.
- Stable maintenance #62 and future Beta #91 independent. Review current branch heads before changing anything.

## Acceptance checklist
Visually inspect actual bilingual splash, About, desktop workspace, controls and typography; preserve RTL Persian and LTR code. Keep the primary task simple and demonstrate import, conversion, export, useful errors and 3 tested classroom examples. Make secondary labs optional; avoid unsupported claims of complete textbook coverage. Maintain standalone root rtl_translator.py, standard library only and explainable. Verify clean and pre-equipped real Windows when available, checksum and exact license/source obligations, and disclose signature status. Use exact-byte checks and record actual observations; no false assurance or unsafe security bypass. Publish Stable and Beta independently once applicable gates pass, verify public links, and continue future updates. Report blockers in #102 rather than starting redundant PRs or rebuilding unchanged bytes.

## Operating rule
The owner's agent takes over code, tests, merge, release and further development. Keep status, changes, and all evidence in GitHub. Focus on a usable presentation, not more speculative features or progress percentages.
