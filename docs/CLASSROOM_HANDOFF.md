# Classroom presentation handoff — 30 November 2026

**Current state:** the decoder-qualified Mano RTL engine is integrated on Main, Stable and Beta. Exact-head cross-platform regression and Windows x64 Setup/Portable smoke checks passed. The artifacts below are internal, unsigned CI candidates—not public releases or independent physical-Windows acceptance.

## Recommended classroom candidate

**Stable 1.0.1 — Windows x64**

- [Download Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761/artifacts/15359130039); extract and run `ManoStudio-Setup-v1.0.1-x64.exe`.
- [Download Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761/artifacts/15358651887).
- Setup executable SHA-256: `51fa5b04a8d64402843dc092f75bc99f0a186cc72320c8a8ecb5d31524d66be4`.
- Portable payload SHA-256: `8c292d3a4a20d90184c0372014a29c621211da88695073e89f73ef2d72c055e1`.
- Exact source: `e9bbf29b84ab8ea83674ca613893391015e18731`.
- [Regression run 46381039848](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039848): 326 targeted RTL tests and 2,064 full-suite tests passed on each of Windows and Ubuntu.
- [Windows candidate run 46381039761](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761): Setup/Portable build, frozen smoke, install, offline launch smoke and uninstall passed.

This is the preferred Stable-track classroom review build. The owner must still install and inspect it on the actual classroom Windows PC. Hosted CI is not physical-machine acceptance. The candidate manifest explicitly says `public_release: false`, `native_acceptance: false` and `license_evidence.review_complete: false`. It is unsigned; do not disable or bypass Windows protection prompts.

## Other exact-track candidates

- **Main development 0.3.0-dev.1:** [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512694/artifacts/15357433672) · [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512694/artifacts/15357149648). [Tests 46379512697](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512697): 359 targeted and 1,641 full tests passed on each OS. [Windows build/install run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512694) passed.
- **Beta 1.1.0-beta.2:** [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055470/artifacts/15358473632) · [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055470/artifacts/15358119578). [Exact verification 46381055470](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055470): 2,636 full tests passed on each OS; Windows candidate build/install/offline smoke/uninstall passed.

## Engine coverage and classroom material

The same standalone `rtl_translator.py` blob (`ca7ac135023e57645aad398078579db3cad46255`) is present on all three tracks. It preserves D0-D7 decoder identity, D7 I' register-reference, D7 I I/O and D7' I indirect pointer-fetch qualifiers; validates all seven memory-reference instructions, twelve register-reference instructions and six I/O instructions; and rejects incomplete or ambiguous sequences rather than inventing Assembly.

- Persian explanation for presenting the converter: [RTL_TRANSLATOR_CLASSROOM_FA.md](RTL_TRANSLATOR_CLASSROOM_FA.md).
- Reproducible full decoder-qualified example: [textbook_decoder_qualified.rtl](../examples/textbook_decoder_qualified.rtl).
- Expected Assembly: [textbook_decoder_qualified.asm](../examples/textbook_decoder_qualified.asm).
- The instructor's correct Persian spelling is **سیاوش اسحقی**.

## Release and runtime boundary

Do not call any artifact above a public Stable/Beta release. The current Stable manifest records an internal candidate, incomplete license review and no native acceptance. Its runtime probe reports OpenSSL 3.0.16; an earlier candidate reported 3.5.9. Reconcile the exact runtime/provenance and advisory baseline, and finish Qt corresponding-source/relink and ImageFormats notice review under [issue #149](https://github.com/mohammadrezamie/mano-studio/issues/149). The core translator works offline; keep explicit network update checks unused during the classroom demonstration until runtime review is complete. Only Windows x64 installers are covered; no 32-bit build is claimed.

## Physical classroom acceptance checklist

1. Verify the downloaded ZIP and embedded Setup SHA-256 before running it.
2. Install normally on the target Windows PC; do not disable SmartScreen or antivirus.
3. Launch in Persian and English, verify the About credit and that the code editor remains left-to-right.
4. Open the supplied example, translate, export Assembly to a different file, and reopen the exported file.
5. Test the D2T4/D2T5 LDA, D1T4/D1T5 ADD, D0 AND, D3 STA, D4 BUN, D5 BSA and D6 ISZ decoder-qualified samples.
6. Confirm malformed and incomplete input produces diagnostics and never exports guessed output.
7. Keep the app offline for the demonstration; record actual observations and any issue in [P0 issue #102](https://github.com/mohammadrezamie/mano-studio/issues/102).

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
