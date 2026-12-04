# Mano Studio — native Save As acceptance

This checklist separates automated exact-byte verification from interactive Windows dialog acceptance. Passing the installed smoke does not by itself prove cancel, overwrite confirmation, Unicode path or failure UX.

## Automated Windows x64 acceptance

- The installed NSIS package launches with the smoke-only probe enabled.
- RTL-to-Assembly export writes a literal ASM fixture and reads back exact UTF-8 bytes.
- Assembly-to-RTL export writes a literal RTL fixture and reads back exact UTF-8 bytes.
- Circuit project export writes a literal versioned .mano fixture and reads back exact UTF-8 bytes.
- Normal order is ASM → ASM → guided annotated ASM → RTL → RTL → .mano → .mano in one process. A second fresh process verifies the RTL-first standard export order, followed by .mano exports.
- The guided annotated ASM fixture is checked independently through the same native IPC and atomic writer; it has its own completion flag and does not change the standard export sequence counter.
- Each standard and guided export uses a distinct private probe filename, then reads the file back and compares every UTF-8 byte.
- The probe uses the same atomic writer as production but bypasses the interactive Save dialog.
- The smoke probe is unavailable in normal production sessions and its temporary directory is removed on exit.
- Unit tests cover Persian filenames, path sanitization, extension validation, reserved Windows names, exact UTF-8 writes, replacement of an existing file, cleanup of temporary files, rejection of non-file destinations, partial-write preservation and rollback after a failed post-replacement readback.

## Guided export regression — 2026-12-02

The installed Windows smoke reached native guided export and failed with probe code 28. The probe's literal fixture was correct: the UI built the annotated header with the guidance identifier once as a dedicated line and then a second time because it also included the same identifier in the supplemental notes array. The native probe rejected the payload before writing it; this was not an atomic-writer or filesystem failure.

The workbench now delegates annotation assembly to a pure helper that emits the identifier exactly once and de-duplicates supplemental notes. A dedicated Node test compares the resulting English .asm bytes to the native smoke fixture, checks Persian Unicode annotations and duplicate-note handling, and rejects an empty guidance identifier. The package test command includes this helper test alongside the Playwright browser suite.

## Circuit export smoke fixture isolation — 2026-12-02

The installed smoke deliberately changes the circuit workspace to a multiplexer and then a decoder to validate their truth tables. Before testing `.mano` export, it now explicitly reloads the default half-adder fixture and verifies its six nodes, probes and zeroed outputs. This keeps the literal native project fixture independent from the earlier interactive simulation sequence in both ASM-first and RTL-first smoke processes.

## Manual Windows 11 acceptance — required before release qualification

Record OS version, app version, exact commit SHA, package SHA-256, tester and date.

- [ ] Export ASM using the native Save dialog and verify the suggested name and .asm filter.
- [ ] Export RTL using the native Save dialog and verify the .rtl filter.
- [ ] Export a circuit project using the native Save dialog and verify the .mano filter.
- [ ] Cancel each dialog; no file is created and the editor/project remains unchanged.
- [ ] Save over an existing file; the Windows overwrite prompt appears.
- [ ] Decline overwrite; original bytes remain unchanged.
- [ ] Confirm overwrite; new bytes match the generated output exactly.
- [ ] Use Persian/Unicode filenames and directories containing spaces.
- [ ] Enter a filename without an extension; the correct extension is applied.
- [ ] Enter a mismatched extension; the save is rejected with a useful message.
- [ ] Test an unwritable directory and simulated disk/write failure; the existing file remains intact and output stays available.
- [ ] Repeat ASM, RTL and .mano saves several times in one process, in both normal and RTL-first orders.
- [ ] Confirm no network is required and no broad filesystem permission or arbitrary-path IPC is exposed.
- [ ] Confirm browser preview continues to use its browser-download fallback.

## Security and implementation contract

The native dialog owns path selection and overwrite confirmation. The WebView supplies only bounded UTF-8 content, a suggested filename and a closed format identifier (asm, guided, rtl, mano); it never supplies a filesystem path. The native side sanitizes suggested names, enforces format-specific extensions and a one-MiB payload limit.

Writes are staged in a unique temporary file in the destination directory, fully written, flushed and synced before replacement. Existing regular files are replaced through the platform's atomic replacement primitive; new files use a no-replace operation so a destination created concurrently is not silently overwritten. Any write or replacement failure leaves the prior destination untouched and cleans up the temporary file where possible.

Native Save As is currently supported on Windows x64 only. Other platforms must be rejected explicitly until their native dialog and atomic replacement behavior are independently implemented and tested.


## Automated Windows x64 package evidence — 2026-12-02

Run [46890873264](https://github.com/mohammadrezamie/mano-studio/actions/runs/46890873264) built the NSIS installer successfully (289.72 MiB), verified committed npm/Cargo lockfiles unchanged and recorded installer SHA-256:

`0D43FAEA6783BCC3214EFFB457C3A794FF3EE3AEC83532AB6E9D98F692D3751F`

The installed WebView smoke failed at the initial ASM export readiness gate with exit code 19. The smoke waited for the output text but did not wait for React to enable the export control. Follow-up commit `121955e0a6f95a285f3a1d274500fac0ada2cfff` adds an explicit wait for the export button to become enabled. New exact-head CI is pending; this does not yet prove the race hypothesis or qualify the installer. The failed run uploaded only evidence; the installer artifact upload was skipped.



## Exact-head verification update — 2026-12-02

Current code head: `f0d7825fd46b65406d7a01c941be931a60d98633`. Production `write_atomically` now reads the selected destination after replacement and compares the exact saved bytes with the requested payload before returning success. The smoke probe calls the same writer and separately checks the disk bytes.

Run [46895739044](https://github.com/mohammadrezamie/mano-studio/actions/runs/46895739044) passed the targeted RTL suite (359 tests) and full repository suite (1,717 tests) on both Windows and Ubuntu. Windows and Ubuntu preview artifacts were uploaded. Exact-head React/Playwright run [46895739201](https://github.com/mohammadrezamie/mano-studio/actions/runs/46895739201) and Windows NSIS/installed WebView run [46895739111](https://github.com/mohammadrezamie/mano-studio/actions/runs/46895739111) remain in progress. This is not installer qualification: manual native dialog acceptance is still required.


## RTL visual and regression update — 2026-12-02

The Persian RTL screenshot exposed incorrect pane order and a left-aligned primary Translate action. The CSS now places RTL input on the right, Assembly output on the left and Translate at the right edge, while Monaco and Assembly text remain LTR. Screenshot artifact 15610679934 from run [46896931150](https://github.com/mohammadrezamie/mano-studio/actions/runs/46896931150) visually confirms the layout. That run's first browser test failed because the new locator matched both forward and reverse editors; the test was scoped to the forward panel in code head `c123a63e7d9bab5cfdd7ef7d341ee748f1f9a210`.

At this code head, `npm run build` passed, and Windows plus Ubuntu each passed 359 targeted RTL tests and 1,717 full-suite tests. React/Playwright run [46897180361](https://github.com/mohammadrezamie/mano-studio/actions/runs/46897180361) and Windows NSIS/installed WebView run [46897180452](https://github.com/mohammadrezamie/mano-studio/actions/runs/46897180452) remain pending. Manual interactive native-dialog acceptance remains mandatory.


## Exact-head Windows x64 package verification — 2 December 2026, 16:49 UTC

Exact code head: `cb940baebce038506336cbcb47c8f5f568223f8a`.

- React/Playwright and guided-export helper tests: [46926359430](https://github.com/mohammadrezamie/mano-studio/actions/runs/46926359430), passed (4/4 Node tests).
- Full Windows and Ubuntu regression: [46926359485](https://github.com/mohammadrezamie/mano-studio/actions/runs/46926359485), each passed 359 targeted RTL tests and 1,717 total tests.
- Windows NSIS package, committed-lock verification, package hash, installed WebView smoke and uninstall: [46926359483](https://github.com/mohammadrezamie/mano-studio/actions/runs/46926359483), all passed.
- Installed smoke verified repeated exact-byte ASM, guided ASM, RTL and `.mano` exports in the normal order, then RTL-first and `.mano` exports in a fresh process.
- Installer size: 289.73 MiB. SHA-256: `F6ECF946A7B0A70ACA2FDDF351A3DC8C68A52687B97DE582E7CBA4926578178C`.
- Committed npm and Cargo lockfiles were unchanged.
- Temporary installer artifact: [download](https://github.com/mohammadrezamie/mano-studio/actions/runs/46926359483/artifacts/15633381186), expires 5 December 2026, 16:49 UTC. Evidence: [artifact 15632084131](https://github.com/mohammadrezamie/mano-studio/actions/runs/46926359483/artifacts/15632084131).

**Still required before merge/release:** manual Windows 11 acceptance of the actual native Save dialog for ASM, RTL and `.mano`: Save, Cancel, overwrite confirmation and denial, Persian/Unicode paths, extension behavior, unwritable paths and failure handling. The CI smoke deliberately uses a test-only export sink and does not prove interactive-dialog behavior. This installer remains an engineering preview, not a Stable/Beta release.


## Exact-head automated package evidence - 3 December 2026

Pre-integration code head: `3081c771aa50a89926d8e05286101fc304b310d4`.

- React/Playwright run [47106714489](https://github.com/mohammadrezamie/mano-studio/actions/runs/47106714489) passed 8/8 tests.
- Windows and Ubuntu regression run [47106714456](https://github.com/mohammadrezamie/mano-studio/actions/runs/47106714456) passed 414 targeted RTL tests and 1,783 full repository tests on each OS.
- Windows NSIS/install/WebView run [47106714423](https://github.com/mohammadrezamie/mano-studio/actions/runs/47106714423) built a 289.73 MiB installer, verified npm/Cargo lockfiles unchanged, installed and launched the actual WebView, checked repeated exact on-disk ASM, RTL and `.mano` exports in normal and RTL-first orders, and uninstalled the application.
- Setup artifact ZIP SHA-256: `2cc926ddc6f05d70d83cac4f19a8e456f5681e6da55f1661a96cb2dc84da6d12`. Evidence artifact ZIP SHA-256: `8760d3fae38b9981add370d5b53c9a404d0dc60a8a3574ad0ec36bb47e6acc24`.

This evidence belongs to the pre-integration head above. The combined branch including the later Chapter 3 keyboard-focus merge requires fresh exact-head CI. The interactive Windows Save-dialog checklist below remains open; automated smoke uses the same native writer but a test-only export probe, not the dialog.


## Exact-head integration verification - 3 December 2026

Integrated code head: `76a07f73987989753b86f138985cefbe45fcdb1e`, based on current `develop/nextgen-v2` including merged PR #302.

- React/Playwright [47119808421](https://github.com/mohammadrezamie/mano-studio/actions/runs/47119808421): 9/9 tests passed.
- Windows and Ubuntu regression [47119808419](https://github.com/mohammadrezamie/mano-studio/actions/runs/47119808419): each passed 414 targeted Mano RTL tests and 1,783 full repository tests.
- Windows NSIS package, lock verification, package hash, installed WebView smoke and uninstall [47119808546](https://github.com/mohammadrezamie/mano-studio/actions/runs/47119808546): passed. The installer is 289.74 MiB; committed npm and Cargo lockfiles were unchanged.
- Installed smoke verified repeated exact on-disk ASM, RTL and `.mano` exports in normal order (ASM, RTL, .mano) and RTL-first order, then uninstalled the application.
- Temporary installer artifact [15729123360](https://github.com/mohammadrezamie/mano-studio/actions/runs/47119808546/artifacts/15729123360), ZIP SHA-256 `5d9f6373889c8e58e1cdf88ae1eae71fdbb0e5d1ddc6c17b0332abb06a32a13e`, expires 6 December 2026 at 14:05 UTC.
- Evidence artifact [15730317350](https://github.com/mohammadrezamie/mano-studio/actions/runs/47119808546/artifacts/15730317350), ZIP SHA-256 `a88d027132cf83ee4c37317bb8c22c17f193f3f34aa24358de92f70238413196`, expires 17 December 2026 at 14:05 UTC.

This verifies the native writer and installed WebView export path, not the interactive Save dialog. Manual Windows 11 acceptance remains mandatory for Save, Cancel, overwrite confirmation and denial, Persian/Unicode paths, extension handling, unwritable paths and failure handling. Keep PR #301 draft and do not merge or qualify a release until those scenarios are completed.


## Current-head RTL parity checkpoint - 3 December 2026

The current strict Rust engine at source snapshot `52e9ae47e47bfc719572d8b94acd84c66921583a` passed the 73,953-case independent cross-engine corpus in [workflow 47124268902](https://github.com/mohammadrezamie/mano-studio/actions/runs/47124268902): 0 Rust false rejects, 0 false accepts, 0 unsafe results, 0 regressions, 16,396 gains and no Rust gap examples. Evidence artifact [15730758932](https://github.com/mohammadrezamie/mano-studio/actions/runs/47124268902/artifacts/15730758932), ZIP SHA-256 `af8502f92af2c72c46ad4e64b6d9134909084dc8e98b11440781c07111b11f79`.

This parity evidence is separate from the Save As acceptance tests. It does not exercise the native Save dialog and does not change the remaining manual Windows 11 acceptance gate.


## Windows filename device aliases — 2026-12-03

Suggested export names now reject the full documented Win32 device basename set, including the superscript forms `COM¹`, `COM²`, `COM³`, `LPT¹`, `LPT²` and `LPT³`. The check also recognizes a reserved basename before multiple extensions (for example, `NUL.tar.gz`) and trims trailing spaces/dots before comparison. Regression tests retain Persian multi-part filenames.

Reference: [Microsoft Learn — Naming Files, Paths, and Namespaces](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file).


## Current owner-acceptance candidate — 3 December 2026

Use the Windows x64 preview from PR #301:
- Workflow [47165157298](https://github.com/mohammadrezamie/mano-studio/actions/runs/47165157298).
- Installer artifact [15756469243](https://github.com/mohammadrezamie/mano-studio/actions/runs/47165157298/artifacts/15756469243), approximately 304 MB, temporary expiry 6 December 2026.
- Setup EXE SHA-256: `2908B154C8DA56053EFA5E1AD686843CA82CD483B1753E0479C47365AC1773B5`.

The exact-head workflow passed NSIS packaging, committed-lock verification, actual local WebView launch, native export probe and uninstall. The automated probe bypasses the interactive Save dialog by design. Record the OS build, installed app version, tested commit, installer hash, tester and date when completing the manual checklist above. This artifact is an engineering preview, not a public release.


## Persian half-space preservation through the complete export UI — 2026-12-04

The Rust filename sanitizer already preserves U+200C ZERO WIDTH NON-JOINER, but a full source-to-native review found that both React export panels sanitized the same character before IPC. The RTL-to-ASM and ASM-to-RTL suggested-name filters now explicitly allow U+200C. A new Playwright regression loads a Persian-named source file in each direction and asserts the exact suggested `fileName` sent to the native `save_export_file` IPC, including the half-space and the format-specific extension.

This closes the previously missed frontend/native boundary. The native sanitizer remains authoritative and still rejects path separators and Windows-reserved names. The new browser regression is committed on the held #301 branch; exact-head CI must run before this refinement is considered validated. It does not replace the required interactive Windows Save-dialog checklist above.


The end-to-end filename fixture also includes an ordinary space, matching the native sanitizer's accepted character set. Both the half-space (U+200C) and space are preserved through the React filename suggestion; path separators remain replaced.



## Current-base integration and frontend boundary — 4 December 2026

The Native Save As integration is being reconstructed on current `develop/nextgen-v2` in draft PR #322 rather than merging the diverged historical #301 branch. This preserves the current session-backed RTL/ASM draft recovery and the circuit-import navigation guard. Both translation panels call the same typed native export IPC; the circuit workbench uses the same command for `.mano` projects. Browser preview continues to use its Blob/download fallback.

The Playwright regression `Native Save As UI preserves Persian filenames and exact payloads in both translation directions` checks the exact IPC filename, format and UTF-8 content, including U+200C and ordinary spaces, for both translation directions; it also checks the `.mano` envelope and payload through the circuit-lab export control. The stable `nav-lab` selector is shared by the installed smoke. The installed Windows smoke additionally exercises the production native atomic writer against isolated literal fixtures, repeats saves in normal and RTL-first orders, and verifies bytes after writing. It deliberately bypasses the interactive Save dialog.

Do not treat this automated coverage as physical dialog acceptance. The manual Windows 11 checklist above remains mandatory. This implementation is Windows x64 only; it is not a public release or a qualified Stable/Beta replacement.
