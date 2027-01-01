# Beta 2 final acceptance packet — executable review checklist

Status at preparation (11 December 2026): PR #620 head 7b92fcf0e783d7f4cce1552331991be463fdec54, base d8e4c34fecd148bfcb5132f2df066f713ff2de34. Five exact-head workflows completed successfully: independent audit 48867764442, Rust inventory 48867764585, RTL parity 48867764535, general Tests 48867764468, React 48867764538. NSIS Preview 48867764578, Portable Preview 48867764462 and actual Beta identity/upgrade 48867764657 still running. This record is a checkpoint, not a result for the pending checks. Graphify scoped rank consulted; its main index is older than Beta. Current exact source and workflow status inspected.

## Gate A — frozen source and exact bytes

1. Confirm the selected PR head/base and all applicable workflows have successful conclusions. Read the actual Beta review job log; verify Beta 1 default-location setup and in-place upgrade, Stable unchanged, both native smoke orders, exact Portable executable, controlled reinstall rollback and cleanup. An aborted or skipped job cannot qualify.
2. Keep the original Actions artifact ZIP and metadata; confirm expiry and wrapper digest. Fetch the exact tested merge and head into a trusted clone. Run the independent verifier documented in GEN2_BETA2_ARTIFACT_VERIFICATION.md with actual API records and exact job log.
3. Record immutable head, base, checkout, tree, run, artifact, wrapper digest, Setup/Portable/installed executable hashes and notice inventory. Inspect associated MPL corresponding source obligations and exact distribution contents. Do not rebuild or rename bytes after qualification without binding the final assets and repeating applicable tests.
4. Review the intended legal distribution terms and offline runtime notice/assent. Do not infer Evergreen redistribution clearance from the SDK license text. Record reviewer and actual evidence or blocker. No trust bypass.

## Gate B — native user acceptance

Use the exact reviewed candidate on a disposable Windows x64 VM or a backed-up test device. Record the OS build, display scale, locale, system WebView2 version, app version, package digest, hardware/VM profile and start/end timestamps. Do not test by damaging an owner's working machine. No real passwords, production data or signing secrets.

| ID | Task | Pass criterion |
|---|---|---|
| N01 | First launch, select Persian; skip tour; restart; replay tour and switch English | Direction, text and persisted preference correct; no blocked work; no forced repeat tour |
| N02 | Paste CLA and a valid decoder-qualified RTL sequence; translate; inspect diagnostic for malformed input; correct it | Exact supported result, accurate source selection, no stale output after failure |
| N03 | Save ASM through actual Windows dialog with a Persian filename; cancel, overwrite deny/confirm, reopen | Expected bytes, no unintended overwrite, clear cancel/error state |
| N04 | Build/edit datapath, connect ports, run; move a node; rename, remove, undo; inspect waveform and export CSV | Correct native trace, preserved layout-only results, correct restored wires, expected CSV values |
| N05 | Save .mano; replace after confirmation; cancel replacement; reopen from Home; return to prior tool | Original draft retained on cancel, exact reopened graph and source; no misleading clean state |
| N06 | CPU trace and debugger: step, stop at selected address, continue, inspect registers, transfer supported program | Bounded real native execution, correct stop and source mapping; no silent execution from transfer |
| N07 | Run CPU/DMA interleaved versus burst example; compare, replay; open memory/cache and MSI labs | Same deterministic native results on repeat; model limitations visible |
| N08 | Keyboard-only navigation, focus restoration, Persian IME/paste, both themes, 100/150/200% DPI, narrow supported window | No trapped focus, clipped primary action, unreadable labels or unintentional shortcuts; record screenshots |
| N09 | Network disabled after installation with runtime present; launch, convert, simulate, export; open Update Center | Core functions locally; no update request or blocking startup; update gate remains disabled |
| N10 | Clean disposable VM with no WebView2, network disabled, use reviewed Setup | Actual missing-runtime bootstrap, local app launch and uninstall; document prerequisites and any failure; do not claim based on N09 |
| N11 | Existing Beta1 and Stable with synthetic preferences and documents; upgrade Beta only, reopen, controlled rollback | Stable and original files unchanged, expected preferences/drafts documented, unsupported newer files handled explicitly |
| N12 | Cold/warm startup, first editor ready, conversion, large-file handling, circuit interaction and trace responsiveness | Record three comparable runs per task, same device/fixture, median and worst; no invented performance gain |

For N01–N08, record actual interactions and before/after screenshots, not mockups. N03 is a real native file dialog; an automated smoke export does not count. N11 is settings/data preservation, not merely default install path separation. N10 is clean missing-runtime offline qualification; an existing-runtime hosted run does not count. If a separate manual gate is explicitly waived for this particular release, record exact scope and owner authorization and disclose the missing test; the first-release waiver does not automatically apply.

## Gate C — evidence and signing boundary

- Use the existing free-only policy. No provider account, application or secret provisioning is asserted. Keep unsigned manual review separate from signed automated installation.
- Publisher signing and Minisign updater signing are different. Do not activate production endpoints or configure a trust key until the applicable protected workflow, identity and signed two-version acceptance are reviewed. No unsigned updater fallback.
- Do not publish from this checklist. Complete an exact release approval record with applicable evidence, limitations and reviewed final artifact digests. Preserve immutable previous releases; Beta is a prerelease and never Latest. No overwrite of Stable or Beta1.

## Result template (copy for each actual test)

```text
Candidate head/tree:
Artifact and SHA-256:
Test ID / fixture:
Environment / locale / scale:
Expected:
Observed:
Result: PASS / FAIL / BLOCKED / NOT RUN
Evidence (log/screenshot path or workflow link):
Reproduction steps:
Remaining limitation:
```

All N01–N12 are NOT RUN in this document. Do not mark them passed from synthetic/browser or hosted smoke alone. Track any failures under #183, #181, #246, #278 and #412 as applicable; attach only sanitized evidence. Release notes remain draft.
