# Classroom presentation handoff — 30 November 2026

> **Historical evidence:** use [verified downloads](DOWNLOADS.md) for current packages, hashes and release limitations. Older links, test counts and decisions below apply only to their stated revisions.

## Latest internal classroom downloads — 30 November 2026

| Candidate | Setup artifact ZIP | Portable artifact ZIP |
|---|---|---|
| Stable 1.0.1 (merged-source build) | [15373081573](https://github.com/mohammadrezamie/mano-studio/actions/runs/46406607660/artifacts/15373081573) | [15373780811](https://github.com/mohammadrezamie/mano-studio/actions/runs/46406607660/artifacts/15373780811) |
| Beta 1.1.0-beta.2 (verified #163 PR source) | [15373180661](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405609704/artifacts/15373180661) | [15373035683](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405609704/artifacts/15373035683) |

Outer artifact ZIP SHA-256:
- Stable Setup: `0cfbec1b11386b1fcc82deabd3d90ff73e48fd5693ae0cbfd1a3de04d87d02ab`
- Stable Portable: `e557c37ea03b9125bfd4edb8ab463f67bffbdaff53ff34e8a5b675e894474a32`
- Beta Setup: `bfe17de82589ba02cf3218336814d61394aa0c9e59bd79b67adf05292b87e12e`
- Beta Portable: `e3277c16d3ebf0d1044a99f760dc1ee2ecc00d2444a21e0a9c10ec4a2d6e5d63`

These temporary Windows x64 artifacts are unsigned review candidates, not public releases. Verify inner checksums separately. Earlier links below are historical. Stable exact merged source `46644115788c3d893fdb4a0a3cbf3efa3a4f6682`; Beta verified PR source `da1f0c62b7c10897d01e220fd65aa121bea94fc5`. Both include empty-output protection. Main's independent test expansion is verified but backports #167/#168 are pending. Physical Windows acceptance and #149 remain open.


**Current state:** the decoder-qualified Mano RTL engine and diagnostic-parity changes are merged on Main, Stable and Beta. The following exact PR-source candidates passed cross-platform regression and Windows packaging smoke checks. They are unsigned internal CI artifacts, not public releases or independent physical-Windows acceptance.

## Recommended classroom candidate — Stable 1.0.1, Windows x64

| Download | GitHub Actions artifact ZIP SHA-256 |
|---|---|
| [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46383106702/artifacts/15359297872) | `521ec5f27338a9a995b08c00f9989d7c9fdfa8dcd9a0572364c41b452e9e2d22` |
| [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46383106702/artifacts/15360001498) | `1bcf6eb3730e47e82883e88904c2431d43d6eabf0dc745d2f6573e48be1565d9` |

Extract Setup ZIP and locate `ManoStudio-Setup-v1.0.1-x64.exe`. ZIP hashes above are from the artifact upload logs, not the inner EXE or Portable payload hashes. Verify those separately against the candidate's manifest and checksum files. GitHub may require sign-in; artifacts are temporary.

Exact tested source: `78d986a251c36a20f3242424e2c94d315535c669` ([PR #148](https://github.com/mohammadrezamie/mano-studio/pull/148)); [run 46383106702](https://github.com/mohammadrezamie/mano-studio/actions/runs/46383106702): 359 targeted and 2,097 full tests passed on each OS. Windows candidate packaging, frozen smoke, install, offline launch and uninstall succeeded.

## Beta 1.1.0-beta.2, Windows x64

| Download | GitHub Actions artifact ZIP SHA-256 |
|---|---|
| [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46384575952/artifacts/15360343135) | `60732307252ef64e02a15d8f680f743214faf6e2cd6a9a80bce86fe628fc1b8b` |
| [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46384575952/artifacts/15360068548) | `650af90d7f18f32320d99065c247987ee0b9dc422691aab1a0407d8ca046e544` |

Exact tested source: `a28dd6270d883e702d517b73bb1828f67ed22c18` ([PR #159](https://github.com/mohammadrezamie/mano-studio/pull/159)); [run 46384575952](https://github.com/mohammadrezamie/mano-studio/actions/runs/46384575952): 359 targeted and 2,673 full tests passed on each OS. Windows candidate packaging, frozen smoke, install, offline launch and uninstall succeeded.

## Engine coverage and technical source

The 25 Mano instruction families, direct and indirect memory paths, decoder-qualified execution, negative cases and exact timing are covered by the RTL regression. The actual standalone [rtl_translator.py](../rtl_translator.py) on Main has Persian technical comments/docstrings as of `d567f33bd6b108dab8b327690211040b7a8a3be0`; this is the source to read, not a separate classroom guide. Its comment revision postdates the tested candidate sources.

- [Reproducible textbook RTL fixture](../examples/textbook_decoder_qualified.rtl).
- [Expected assembly](../examples/textbook_decoder_qualified.asm).
- Instructor spelling: **سیاوش اسحقی**.

## Acceptance boundary

Physical classroom Windows acceptance, signing and runtime/Qt provenance and redistribution review remain open. Do not bypass Windows protection prompts. Do not mark a public release approved based on hosted CI. Follow [issue #149](https://github.com/mohammadrezamie/mano-studio/issues/149) and [release policy](RELEASE_POLICY.md). Keep the demonstration offline; no 32-bit installer is claimed.

## Physical classroom acceptance checklist

1. Verify ZIP and inner payload hashes against exact candidate evidence.
2. Install normally on the target Windows PC.
3. Check both UI languages, the instructor credit, editor direction and glyphs.
4. Load the textbook fixture, translate, export to a different file and compare output.
5. Test all seven D0–D6 memory reference fragments and valid/invalid D7 groups.
6. Confirm invalid input cannot export guessed output or overwrite source.
7. Record actual observations in [issue #102](https://github.com/mohammadrezamie/mano-studio/issues/102).

## Historical notes (superseded by the current evidence above)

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
