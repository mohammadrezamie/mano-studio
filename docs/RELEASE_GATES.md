# Public release gates

**Latest override (2026-11-29):** the host-DLL-pruned build succeeded in both channels, but the strict upgrade checks found leftover host DLLs. The new generated cleanup and the Beta WinHTTP restoration in PR #125 must pass exact build and upgrade verification before any publication. Earlier checkmarks are historical evidence only. See the latest `docs/STATUS.md` checkpoint.

This document is the release-control checklist for Mano Studio. A green build is necessary but is not, by itself, authorization to publish. Stable and Beta are evaluated independently.

## Track A — Stable 1.0.0

- [x] Exact source commit identified: `31f070833d7b4c7907434e25b03ab29f34be61ec`.
- [x] Full regression and zero-skip result recorded (1,584 tests).
- [x] Source-built Qt/PySide runtime frozen and exact Setup/Portable generated.
- [x] Installed payload identity, smoke, uninstall and two replacement profiles passed.
- [x] Same-version replacement checked through installed version metadata; settings and RTL document preserved.
- [x] Persian/English About captures and classroom screenshot evidence hash-verified.
- [x] Standalone `rtl_translator.py` exported separately and hash-verified.
- [x] Corresponding-source review bundle staged on private draft.
- [ ] Rebuild with Windows API-set/UCRT host components removed; verify exact new package.
- [ ] Repeat replacement acceptance against the exact new Setup hash.
- [ ] Resolve Microsoft VC runtime binary source and redistribution terms.
- [ ] Independent interactive Windows 10/11 visual and DPI acceptance.
- [ ] Clean Stable draft to one approved set of assets, then publish.

## Track B — Beta 1.1.0-beta.2

- [x] Exact source commit identified: `59dcaff586c2e459de0b5c0ec3f210b3014a83c9`.
- [x] Full regression: 2,246 tests, 8 shards, zero skipped.
- [x] Source-built Qt/PySide runtime frozen and exact Setup/Portable generated.
- [x] Installed payload identity, smoke, uninstall and 232-image visual evidence checked.
- [x] Beta1-to-Beta2 cross-version upgrade passed in two hosted Windows profiles.
- [x] Settings and RTL document preserved; installed versions verified; no obsolete TLS files remained.
- [x] Corresponding-source review bundle staged on private draft.
- [ ] Rebuild with Windows API-set/UCRT host components removed; verify exact new package.
- [ ] Repeat Beta1-to-Beta2 upgrade against the exact new Setup hash.
- [ ] Resolve Microsoft VC runtime binary source and redistribution terms.
- [ ] Independent interactive Windows 10/11 visual and DPI acceptance.
- [ ] Stage standalone `rtl_translator.py`, clean Beta draft to one approved asset set, then publish as a prerelease.

## Shared dependency and redistribution gate

The previous native audit identified three app-local Microsoft Visual C++ runtime files:

- `MSVCP140.dll`
- `MSVCP140_1.dll`
- `MSVCP140_2.dll`

Their Authenticode signatures are Microsoft-signed, but signature validity does not establish the right to redistribute. The exact file hashes must be traced to an official redistributable source, and the relevant Microsoft Visual Studio redistribution terms and required notices must be recorded. The provenance audit searches the exact PySide build artifact and all Visual Studio toolsets. Until this is resolved, neither public release is approved.

The 42 Windows API-set contract DLLs and `ucrtbase.dll` are host-provided Windows components. The current rebuild removes them from the app-local folder and tests the frozen application against the Windows host runtime. The resulting package must explicitly document its supported Windows baseline (Windows 10/11 x64).

The source bundle already includes pinned Qt/PySide sources and separate CPython 3.14.10 and libffi 3.4.4 license texts. Its status remains REVIEW-ONLY; the bundle is evidence of corresponding source, not a legal approval.

## Independent acceptance gate

Hosted CI and offscreen screenshots do not establish physical display compatibility. Before publication, a native Windows acceptance pass must verify:

- Windows 10/11 x64 installation and launch.
- 100%, 125%, 150% and 200% display scaling where available.
- Persian and English language switching and persistence.
- About/credits text, spelling and readability.
- RTL editor, on-screen keypad, translation output and export.
- Window resize/minimize/restore and no clipping or overlap.
- Offline operation after installation and updater behavior when explicitly requested.

Record OS build, display scaling, test steps, screenshots, result and reviewer in the issue before closing this gate.

## Asset promotion rules

- Drafts stay drafts until all gates for that track pass.
- Never publish an asset merely because it exists on a draft or an Actions artifact.
- Promote the exact Setup and Portable bytes that passed the latest replacement test; verify their SHA-256 again after upload.
- Include the separate `rtl_translator.py`, checksum, corresponding-source bundle, third-party notices and concise release notes.
- Remove superseded review-only assets only after the replacement candidate is verified and staged.
- Stable and Beta promotions are independent. A blocked Beta does not block a fully cleared Stable release, and vice versa.
- Keep Stable maintenance and Beta next-generation development on separate branches while release verification runs.
