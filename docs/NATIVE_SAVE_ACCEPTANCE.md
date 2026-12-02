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
