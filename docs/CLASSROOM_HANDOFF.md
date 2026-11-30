# Classroom presentation handoff — 2026-11-30

**Start with [P0 issue #102](https://github.com/mohammadrezamie/mano-studio/issues/102).** Owner tested the prior build and rejected its quality; remaining execution is delegated to the owner's developer agent. Presentation target: 2026-12-01. Do not present the existing candidate as accepted or complete.


## Latest verified checkpoint — 30 November 2026

- Main commit: `991f1f6f920f73eb2d37f933a24cde76dae2660d`; comprehensive audit PR #135 merged. Its exact Windows development candidate passed Setup/Portable build, smoke, install, installed smoke and uninstall in [run 46339648910](https://github.com/mohammadrezamie/mano-studio/actions/runs/46339648910).
- PR #136 is the second-pass semantic hardening draft. The previous code head passed 1,469 Ubuntu tests and 1,469 Windows tests. The head `882190b` passed 1,469 tests on both OS and the Windows development installer run [46346623969](https://github.com/mohammadrezamie/mano-studio/actions/runs/46346623969) completed Setup, install, smoke and uninstall successfully. The full About-credit integration then advanced the branch to `b9224683171516d63719182b05274a200c228f7e`; a new exact-head build is required before handing over that updated installer.
- The exact seven-transfer zero-state sample must not be forced into `CLA`: `E ← AC(15)` changes E and CLA does not. The semantic diagnostic is intentional; PR #134's proposed lowering is not accepted.
- The full Persian academic acknowledgment is `به درخواست استاد سیاوش اسحقی، عضو هیئت علمی دانشگاه آزاد اسلامی، واحد علوم و تحقیقات؛ با سپاس از تعریف پروژه درس معماری کامپیوتر و میکروکنترلر و تشویق به یادگیری عملی. این پروژه مستقل دانشجویی با هدف پیوند مفاهیم کتاب درسی با تجربه تعاملی توسعه یافته است.` The Persian spelling is authoritative and the full text is now wired into the PR #136 About dialog.
- Stable/Beta public releases remain unverified and private drafts. Do not reuse old installer bytes or historical branches with the incorrect instructor spelling. Keep independent Windows acceptance and source/notice/redistribution review as release gates.

## Immediate priority
A polished offline Windows x64 classroom demo, installed from one Setup.exe, with RTL-to-Assembly prominent by default. Correct Persian instructor spelling: **سیاوش اسحقی**. English working transliteration: Siavash Eshaghi; the Persian spelling is authoritative. The Stable credit correction merged via #101 to release/stable-native-tls at 127007ac907b3d50cb4756c9480130223802e310. Main already has the correct Persian spelling in ui/credits.py. Check all UI strings, docs, screenshots and active development branches for variants. Existing installer bytes have the wrong spelling; rebuild and visually validate.

## Resume points
- Stable native-TLS source: PR #98 and #101. Previous automated build 46185002997 passed; subsequent exact payload remediation #99/run 46185480276 passed, artifact 15279447690. Its installer SHA256 b36b9bdb170b1ffedd2d52d9176c52c81d9dafb9389deddcf8be849561f844c2 identifies the OLD rejected installer only. Do not reuse as final. The notice and Mesa reconciliation procedure needs to be repeated on the corrected build.
- Stable and Beta drafts IDs 460598745 and 460607136 remain private; neither is a public release. Actions draft uploads verified, public promotion still unverified. Owner authorization in AGENTS.md and RELEASE_POLICY.md.
- #100 repository layout migration: 3a5a25bbd064374e05021f3ec18ead6d37997698, run 46187576924. Only two root Python files; academic converter unchanged. Full validation and merge pending at last check. Do not make this migration a prerequisite of classroom build.
- Stable maintenance #62 and future Beta #91 independent. Review current branch heads before changing anything.

## Acceptance checklist
Visually inspect actual bilingual splash, About, desktop workspace, controls and typography; preserve RTL Persian and LTR code. Keep the primary task simple and demonstrate import, conversion, export, useful errors and 3 tested classroom examples. Make secondary labs optional; avoid unsupported claims of complete textbook coverage. Maintain standalone root rtl_translator.py, standard library only and explainable. Verify clean and pre-equipped real Windows when available, checksum and exact license/source obligations, and disclose signature status. Use exact-byte checks and record actual observations; no false assurance or unsafe security bypass. Publish Stable and Beta independently once applicable gates pass, verify public links, and continue future updates. Report blockers in #102 rather than starting redundant PRs or rebuilding unchanged bytes.

## Operating rule
The owner's agent takes over code, tests, merge, release and further development. Keep status, changes, and all evidence in GitHub. Focus on a usable presentation, not more speculative features or progress percentages.
