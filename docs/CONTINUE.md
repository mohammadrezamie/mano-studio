## 2026-12-15 — keep one native Save As operation across workspaces

RTL, Assembly, Circuit Lab and the other native export callers share one in-flight save. A competing action now asks the user to finish or cancel the open dialog instead of starting another or silently queuing a later write. Cancellation, completed writes and failures release ownership. The native command also guards its main-thread operation so independent callers cannot open simultaneous dialogs. The original source, report bytes, limits, atomic-write policy and browser downloads are unchanged. The Windows smoke checks the actual disk bytes and separately waits for the UI acknowledgment of the exact filename before switching workspaces. Regression evidence and exact installed Windows qualification belong in the pull request; this is not physical Save As acceptance or a release.

## 2026-12-15 — honor the chosen RTL editor on startup

The translator remembers the explicit Plain/Monaco choice. A plain-only session opens the same draft without loading the Monaco chunk. First-run behavior is unchanged; explicitly switching to Monaco initializes it on demand, and subsequent view switches retain its Undo stack unless the plain draft was edited. Storage errors leave the choice usable for the current page; an automatic editor-failure fallback does not overwrite the preference. Local browser evidence and Windows qualification status belong in the pull request. No engine, file format, release, installer or update-policy change.

## 2026-12-15 — identify earlier evidence in classroom audit exports

After an interrupted recheck, the earlier verified rows remain inspectable and exportable without looking like freshly qualified evidence. Earlier JSON and CSV carry an explicit evidence state, and their suggested filenames include `-earlier`. Fresh report bytes, machine-word comparisons and native Save As boundaries are unchanged. See [the audit contract](GEN2_MACHINE_WORD_AUDIT.md#keep-verified-evidence-if-a-worker-is-interrupted). An unrecognized or missing engine stage cannot keep an earlier report available, even when it carries the worker error code. This is forward development, not a package or release change.

## 2026-12-15 — preserve keyboard ownership during saved-project replacement review

- A delayed circuit import or Home architecture file can still offer an explicit Keep/Replace choice for an edited draft, without moving the keyboard out of a newer search or other control. Focus still transfers to Keep if the picker or Cancel owns it; explicit dismissal returns to the opener. This changes neither migration formats nor replacement, recovery, or cancellation rules.
- The two browser regressions failed on landed `638b3864` before the fix. They exercise an English desktop and a Persian compact viewport, keep the exact original draft when review is dismissed, and check that typing continues in the original search. Public installers and update settings are outside this change. Exact Windows and integration evidence belongs in the candidate PR.

## 2026-12-15 — preserve keyboard ownership when source imports complete

RTL, Assembly and CPU accept a valid file into an empty draft without dropping focus or raising the editor over a newer task. If the disappearing Cancel action owned the keyboard, return focus to Open file. CPU offers a nonempty-draft replacement without stealing newer focus; deliberate re-entry and reviews where focus never moved still focus the safe Keep action. Source parsing, cancellation, remembered file names, native execution and installer policy are unchanged.

## 2026-12-15 — leave keyboard focus with the current translator task

When a delayed RTL or Assembly file read needs confirmation, offer the safe review without interrupting a newer keyboard task. If the read still owns focus, or the user deliberately returns to the workspace with a pending review, retain the safe Keep source handoff. Until explicit confirmation, both the draft and earlier translation remain unchanged. No source format, conversion behavior or public installer change.

## 2026-12-15 — keep the machine-word audit usable during interrupted rechecks

The shared translator audit keeps the selected verified evidence during a same-input recheck and blocks report actions until it settles. A native interrupted worker can leave the earlier evidence available; semantic failure, malformed replies, new inputs or a different workspace invalidate it. Report bytes and scientific claims are unchanged. [Details](GEN2_MACHINE_WORD_AUDIT.md#keep-verified-evidence-if-a-worker-is-interrupted).

## 2026-12-15 — retain a verified DMA comparison across a failed rerun

Retain the selected replay and both verified transfer modes while a replacement is checked. An invalid reply does not erase the earlier evidence; editing inputs or applying a different project still invalidates it. A comparison is replaced only after both native replies validate. The two execute buttons retain keyboard focus and do not submit a duplicate request. [Details](GEN2_CPU_DMA_COMPOSITION.md#verified-dma-replay-continuity). Release assets unchanged.

## 2026-12-15 — preserve keyboard ownership during Academy file review

An asynchronous, valid project read may still offer review, but cannot move keyboard focus away from a newer control in Microprogram, CPU/DMA, Architecture, or Module Composer. When the original read still owns focus, the safe Keep action continues to receive it. A late review never changes the current draft or its recovery copy without explicit confirmation. No file format, execution, installer or release change.

## 2026-12-14 — keep keyboard focus after Academy project saves

Verify the Academy project-save focus batch against the current forward source. Tests exercise Architecture, Microprogram and CPU/DMA using deferred native save replies in both languages; the focus guard never restores to an unmounted lab or makes a second save. This changes neither the retained Beta 4 review artifact nor the public download path.

## 2026-12-14 — Circuit project file handoffs

Check the current Circuit Lab file-focus pull request and its exact validation before merging. The keyboard path covers delayed reads and desktop-export replies, rejection, Escape cancellation, edited-circuit replacement and switching workspaces without stealing focus. Native export bytes, exact installer acceptance, and public updates remain separate. Keep the existing Stable and Beta downloads and the frozen Beta 4 review artifact unchanged.

## 2026-12-14 — clipboard ordering across classroom tools

The shared write guard prevents two app copy actions from overlapping, even if the initiating panel disappears. The visible tool retains its own focus, error and manual-copy behavior; complete guided, reverse and audit payloads retain the existing export contract. Windows native clipboard behavior and fresh offline installer acceptance remain separate from browser fixtures. Keep the Beta 4 review package frozen; it does not contain this continuation.

## 2026-12-14 — scratch arithmetic workspace

Expand the multiplication workspace to add and subtract every 16-bit operand, distinguish final ADD carry from mathematical overflow/borrow, and retain every-clock verification. Fix obsolete scratch catalogue search expectation. [Details](GEN2_MULTIPLY_LAB.md#scratch-addition-and-subtraction). Qualification pending.

## 2026-12-14 — interactive scratch multiplication

Three guided lessons expose bounded Horner multiplication, full 32-bit product vs AC/E, editable factor bits, exact scratch provenance and per-clock native verification of all memory accesses. [Details](GEN2_MULTIPLY_LAB.md). Qualification pending; public releases unchanged.

## 2026-12-14 — interactive unsigned quotient and remainder

Four guided lessons expose bounded power-of-two division, editable bits, quotient/remainder partition, independent prediction, per-operation E effects and native replay. [Details](GEN2_DIVISION_LAB.md). Qualification pending; public releases unchanged.

## 2026-12-14 — interactive guided bitwise masks

Three new mask lessons with direct bit controls, truth-function comparison, origin tracking through the E:AC ring, prediction, native verification and reproducible transfer. Reuse the qualified register-only trace oracle. [Details](GEN2_MASK_LAB.md). Qualification pending; no released asset changes.

## 2026-12-14 — guided 17-bit carry rotations

Explicit RCL/RCR count 0–17 rotate the full E:AC ring. The strict ISA remains unchanged; every requested nonzero rotation is emitted. Eight shift/rotation lessons, five-way comparison, localized warnings and native replay. [Details](GEN2_GUIDED_CARRY_ROTATION.md). Consolidated with #740 and landed reverse recovery #757; direct bit editing and initial presets added. Original stacked parity/general passed; full combined qualification pending.

## 2026-12-14 — configurable shift experiments and native instruction-boundary verification

Extend the six integrated shift examples with adjustable direction/count, side-by-side results, prediction-first exercises, stateless real translator/CPU verification and annotated reproducible transfer to the CPU workspace with draft protection. The original #740 head passed all five integrated checks; the combined head preserves concurrent work and adds the transfer path. [Details](GEN2_SHIFT_EXPERIMENT.md). Combined qualification pending; no released asset changes.

## 2026-12-14 — recover exact Assembly-to-RTL output from the original source

[Output fidelity and recovery](GEN2_FULL_PROGRAM_RTL.md#recover-a-complete-result-from-the-current-assembly) separates omissions in the new listing from older input warnings. Convert with exact operands or the full program without replacing the draft. A failed or superseded retry cannot relabel or overwrite the prior result. Engineering validation only; public downloads do not change.

## 2026-12-14 — guarded Windows Setup payload verification

[Compare the exact built package against independent pins](../nextgen/audit/GEN2_CANDIDATE_PAIR.md#inspect-the-exact-built-guarded-setup) after the [source preflight](https://github.com/mohammadrezamie/mano-studio/pull/755). Check the embedded offline runtime, native app, separate agreement, and MPL source archive without running the installer. Missing or misplaced members fail even when the whole package has the expected hash. Disconnect, installation, upgrade and rollback acceptance are separate gates; public downloads are unchanged.

## 2026-12-14 — signed arithmetic right shift

Explicit standalone guided ASR preserves two’s-complement sign with CLE/SPA/CME/CIR and reports final discarded bit. Two bilingual examples, symbol key, executed-step preview, signed decimal values, exhaustive semantic and round-trip tests. [Details](GEN2_GUIDED_ARITHMETIC_SHIFT.md). Qualification pending; frozen releases unchanged.

## 2026-12-14 — classroom audit navigation and export integration

Locate exact instruction rows or allocated addresses, navigate classified differences, compare entry points and save complete unfiltered evidence. Combined shift and audit qualification pending. [Details](GEN2_MACHINE_WORD_AUDIT.md#navigate-large-audits).

## 2026-12-14 — real native machine-word report smoke

Native IPC and actual WebView report save checks with independent literal JSON/CSV oracles and exact disk readback. [Details](GEN2_MACHINE_WORD_AUDIT.md#native-installed-webview-audit-report-qualification). No release action; integrated tests pending.

## 2026-12-13 — classroom audit native Save As

Save complete JSON/CSV audit evidence directly using native atomic export, with separate bounds and explicit cancel/error status. [Details](GEN2_MACHINE_WORD_AUDIT.md#native-save-as-for-report-files). Integrated qualification pending.

## 2026-12-14 — guided logical accumulator shifts

Explicit standalone logical AC shifts with bounded constant counts, no scratch, exact final carry semantics and full independent value-domain tests. [Details](GEN2_GUIDED_LOGICAL_SHIFTS.md). Forward development only; qualification pending.

## 2026-12-13 — classroom audit report copy

Copy complete JSON or CSV from either machine-word audit, with explicit scope, omissions, entry, XOR and bit differences. See [audit report](GEN2_MACHINE_WORD_AUDIT.md#classroom-evidence-export-forward-development). Frozen releases unaffected; integrated checks pending.

## 2026-12-13 — cancel a pending Circuit Lab import

Circuit Lab keeps deliberate background imports. Use Cancel import while a read or evaluation is pending to retain the current diagram and restore keyboard focus to Open. See [status](STATUS.md#2026-12-13--explicit-cancellation-of-a-pending-circuit-lab-import). The offline installer qualification remains separately tracked in #719.

## 2026-12-13 — machine-word round-trip audit

[Native word verification](GEN2_MACHINE_WORD_AUDIT.md) compares emitted/recompiled instruction words or complete allocated program images, without guessing unresolved operands. Shared bilingual on-demand audit. Exact qualification pending.

## 2026-12-13 — native translation instruction origins

[Instruction origin explorer](GEN2_TRANSLATION_ORIGINS.md): exact native source anchors and emitted output row ranges in both directions, including guided sequences and full programs. Bilingual search, paging and selection; no inferred mapping or execution claim. Integrated qualification pending.

## 2026-12-13 — CPU cache data coherence inspector

[Inspect actual cache words and backing RAM](GEN2_CPU_CACHE_DATA_INSPECTOR.md), at any selected clock and 12-bit address, with native accessed/evicted word evidence, bounded history, stale-state explanation and bilingual controls. Exact qualification pending; no public release dependency.

## 2026-12-13 — explicit cross-session source recovery

[Local recovery copies](GEN2_SOURCE_RECOVERY_COPY.md) for all three source editors; preserve exact incomplete source, mode and filename through explicit save/restore/remove and invalidate stale results. No automatic persistence, no claim of native upgrade or full-profile migration. Exact integrated qualification pending.

## 2026-12-13 — legacy CPU source recovery

[Recover a separate Assembly copy](GEN2_LEGACY_CPU_CHECKPOINT.md#recover-an-assembly-source-copy) directly from a validated Qt CPU snapshot. Export preserves the stored text without restoring or executing the snapshot, replacing drafts, changing the original, or publishing new binaries. Native dialog and package qualification are separate from browser and IPC-boundary tests.

## Gen 2 exact wider-gate circuit migration

- [Open, create and round-trip three- and four-input combinational gates](GEN2_WIDE_GATE_MIGRATION.md) without approximation. The original two-input projects retain their existing contract, and unsupported Gen 1 layouts and project kinds remain unsupported. Public downloads and release gates are unchanged.

## 2026-12-10 — open saved projects from the Gen 2 Home workspace

- Home can open validated Gen 1 Qt RTL and Assembly source projects in the appropriate converter, and supported legacy or native circuits in Circuit Lab. Plain source files still use their existing editor pickers; unsupported Qt workspace kinds are not converted implicitly. No schema, engine, dependency, update, deployment, or release change.
- Destination drafts are preserved until the existing replacement prompt is accepted; keeping the draft has no conversion or export side effect. Circuit validation precedes routing. Leaving Home or choosing a newer file prevents a late read from changing the current workspace.
- Classroom acceptance covers the actual Gen 1 fixture bytes, both interface languages, the native-format browser download/reopen cycle, exact stored coordinates, duplicate and oversized envelopes, malformed wiring, and delayed file reads. This is separate from signed packaging, interactive Windows Save As, and physical offline install or upgrade acceptance.

## 2026-12-09 — save editable RTL/Assembly source independently

- Add an explicit bilingual source Save As action to both conversion directions, using the existing native atomic file API and safe suggested filenames. Preserve the exact source text even if conversion is impossible; no automatic newline, no output substitution, no current draft replacement. Browser preview may save plain text locally without pretending to translate. Disable during pending replacement, import, conversion or save; suppress stale completion after edits. Browser fixture test covers invalid draft, exact IPC payloads, cancellation, stale status and disabled controls. Fresh exact-head browser/native tests pending. No public release change.

## 2026-12-08 — reconcile shared parenthesized skip action

- Carry #472's exact single-action normalization and regression cases onto current Beta after #482. Preserve all intervening changes. Original five CI workflows passed; fresh combined-tree qualification required before merge. No release change.

## 2026-12-07 — compact ISZ equality order

- Extend the existing direct and indirect compact ISZ templates to accept literal-first zero equality, matching the already supported register predicate convention. Keep canonical reverse output unchanged and require every repeated address to resolve identically. No change to timed execution or other predicates.
- Regression adds eight valid source variants across three entry points, three mismatched-address cases and five unsafe predicate/transfer cases. Fresh exact-head Rust CI required; not executed locally. No public release or updater change.

## Shared assembly BOM validation follow-up

- Exact-head Ubuntu Rust run 47490012505 exposed a second normalization path: the symbolic assembler forwarded each instruction as an independent numeric listing, accepting an embedded BOM. The failing regression was retained. Both public assemblers now validate the entire source before per-line delegation, with `ASM_BOM` and an accurate line number for BOM characters in code after the one permitted initial marker. Unicode comments remain supported. Direct numeric/symbolic tests cover malformed code, labels and valid comments.
- The first candidate failed; fresh Windows/Linux checks are required. No local execution or release claim.

---

## Reverse assembly BOM boundary, 5 December 2026

- Reverse conversion inspected a BOM-stripped source and then passed that same source to an assembler that strips one initial BOM. This allowed repeated leading BOMs to become valid code. Keep the stripped view only for symbolic detection and source-line metadata; pass the original source to the existing assembler.
- Regression covers all five reverse modes, numeric and symbolic sources, first-line data, comments, CRLF, repeated and embedded BOMs. No change to instruction semantics, dependencies or packaging. Fresh exact-head CI required; local Rust execution unavailable.

---

## Circuit project schema preservation, 5 December 2026

- Native v1 and transitional `.datmano` circuit imports now reject unknown envelope, payload, node and wire fields before replacing the active circuit. This avoids silently discarding annotations or unsupported simulation attributes. The older editor's non-input `value:0` placeholder is still accepted; nonzero or other gate values are rejected. Qt migration rules and the existing circuit engine validation are unchanged.
- Browser regression extends the existing duplicate-key case with seven unsupported-field fixtures, preservation of the active circuit, compatible placeholder recovery and undo. Fresh CI required; no local application run or release promotion.

---

## RTL safety integration checkpoint — 5 December 2026

- Reconstructed the delimiter safety repair from #328 (`408070cf0bec4a2887e585ecd35ea11c806816ae`) and the 747-case decoder mutation suite from #327 (`3dfe6ead10ddd16b05b2a5f6b66cc6a02ca449d3`) on develop snapshot `c6e4d4be51b8cf7fcc7c3e4c4bc42626f2933c18`.
- Both modified pre-existing source/test blobs were identical between the old and new base; all four integrated source/test blobs were verified byte-identical to their previously tested PR versions. The newer reverse engine, workbench and packaging audit changes remain untouched.
- Both original exact-head public workflow sets completed successfully (Rust core, repository tests, cross-engine parity, Windows Portable and NSIS packaging). These are not test results for the combined branch. Fresh exact-head checks and an up-to-date base comparison are required before merge. No local execution was available in this chat runtime.
- No release, installer promotion, dependency or workflow changes. Native Save As and independent manual/offline/publisher acceptance remain separate gates under #322 and #246.

---

## Python Assembly-to-RTL input checkpoint

- The Python reverse translator accepts one initial BOM in pasted or imported Assembly. ASCII mnemonics remain case-insensitive; Unicode look-alike letters in code are rejected before uppercase conversion, and Unicode comments still work.
- Local Linux Python 3.12: 466 passed, 2 skipped across the reverse, classroom, decoder-qualified and RTL audit suites. The original exact public Windows and Ubuntu regression passed before integration with later standalone engine changes. This does not change the Rust converter, standalone forward translator or packaging.

## Standalone RTL-to-Assembly CLI export checkpoint

- Successful exports now stage and sync the Assembly text before replacing the destination. A storage failure during staging or replacement does not truncate a previous export or publish a partial new file.
- Linux local verification: 438 passed, 2 skipped across the isolated CLI, literal classroom acceptance, RTL engine audit and decoder-qualified microoperation suites. The real CLI covered Unicode paths and exact bytes; injected storage errors covered existing and absent destinations.
- The original exact public Windows and Ubuntu regression passed before integration with the later RTL validation work. This does not change Gen 2 native Save As or updater readiness, and it does not publish an installer.

---

## Python RTL control-qualifier compatibility follow-up

- Exact Windows and Ubuntu CI on `ba9a9a8d` exposed one existing compatibility case missed by the initial focused suite: a single direct-literal ADD annotated with legacy R-prime T0. Retain that explicit legacy form while keeping mismatched control groups, branches, indirect reads and multi-transfer shortcuts rejected.
- The original translator test is unchanged. The translator and decoder suites passed 166 tests locally; broader RTL/CLI checks passed 585 with 2 skips. Fresh exact-head public regression is required.

## Python RTL control-qualifier checkpoint

- Single-statement shorthand no longer discards decoder or control qualifiers to emit a different instruction. Plain timing-only shorthand and genuine qualified sequences remain supported.
- Reproduced seven wrong outputs. Local Linux: 12 focused cases and 504 broad regression cases passed, with 2 regression skips. An isolated CLI check preserved the existing output on a mismatched qualifier and accepted the matching unqualified shorthand control. Public CI is separate.

## Python RTL literal-address checkpoint

- Do not interpret register names like AC and E as fixed addresses in standalone branch operands or direct/indirect memory expressions. Explicit zero-padded hex addresses still compile; ordinary short hexadecimal literals remain valid.
- Reproduced six silent wrong outputs before fixing. Linux: 15 focused cases and 492 regression cases passed, with 2 regression skips. An isolated CLI check preserved the previous output on ambiguous input and emitted the expected BUN for the explicit literal. Public CI is separate.

## Python RTL-to-Assembly look-alike input checkpoint

- Reject Unicode look-alike letters in registers, keywords and control labels before they can become valid ASCII code through case conversion. Existing Unicode RTL notation and comments still work. Diagnostics identify the offending column.
- Local Linux Python 3.12: 477 passed, 2 skipped across the RTL audit, decoder-qualified, standalone CLI, classroom literal and reverse suites. Public CI is separate.

## Latest continuation checkpoint — 2 December 2026, 23:07 +0330

### Active P0 — Native Save As
- PR #283 remains open and unmerged. Exact application-code head `cb940baebce038506336cbcb47c8f5f568223f8a` passed React/Playwright (4/4 Node tests), Windows and Ubuntu full regression (359 RTL + 1,717 total tests per OS), and Windows NSIS/install/WebView smoke. Later commits on that branch only update documentation.
- The CI smoke verifies exact bytes through the atomic writer but deliberately bypasses the real Windows Save dialog. Manual Windows 11 acceptance remains required for Save/Cancel, overwrite confirm/deny, Persian paths, extension behavior and failure handling.
- Temporary installer artifact from run [46926359483](https://github.com/mohammadrezamie/mano-studio/actions/runs/46926359483) expires 5 Dec 2026 16:49 UTC; this is an engineering preview, not Stable/Beta.

### Update Center — feed routing correction
- New branch: `feat/gen2-update-center-feed-isolation`, based on `develop/nextgen-v2`.
- Corrected the Stable feed away from GitHub's shared `releases/latest` alias to the dedicated `gen2-stable-feed` release tag. Beta remains on `gen2-beta-feed`. Added regression tests asserting the two feed URLs are distinct, fixed-tag and never use `latest`.
- This is feed-policy hardening only. The native Tauri updater runtime, signed manifest verification, download/install, UI and owner-controlled signing-key provisioning are still not implemented. Do not claim Update Center is working.
- Official Tauri v2 updater supports runtime endpoint overrides via `UpdaterExt::updater_builder().endpoints(...)`; artifact signature verification remains mandatory. The project additionally requires signed metadata binding version/channel/tag to the exact artifact before install.
- Next: verify this branch's Rust/desktop CI, then continue with the signed feed envelope and native updater integration. Do not add a fake key or unsigned fallback.

---

## Current checkpoint — 2 December 2026, native Save As and product quality

### Verified merges

- PR #276 merged at d67a0ca9fde11586696c9168c916276c4db53e63: finite moving bronze/gold brand heading, persisted motion preference and reduced-motion control. Exact head 1e82ec01c6137c0f136bd9b1aa7f2fcc0cb794bf passed the React workbench, full tests and Windows NSIS package/install/launch/uninstall workflows.
- PR #281 merged at 96986e169e5daac7c62933115fca85f52a7a7bf8: workflow-only artifact retention optimization. Exact head bc05fdaf54a06adea64ebc4413749c3d11b89970 passed the integrated Windows packaging workflow; setup artifacts retain for 3 days and evidence artifacts for 14 days.

### Active P0 — native Save As

- PR #283: https://github.com/mohammadrezamie/mano-studio/pull/283
- Current exact head: 2a60be8ee8e4824f94af83421582d004faf25079.
- Adds native Windows Save As for .asm, .rtl and .mano; the WebView supplies bounded content, suggested filename and a closed format enum, never an arbitrary path.
- Atomic writer stages a sibling temp file, writes/flushes/syncs, then uses Windows ReplaceFileW for an existing file or MoveFileExW without replace-existing for a new file.
- Exact-byte smoke now repeats each export twice in one process in normal order, and repeats RTL-first in a fresh process. Probe reads each file back and compares all bytes. Rust unit tests cover Unicode names, extension validation, reserved names, exact UTF-8, atomic replacement and non-file destinations.
- Three fresh workflows for the current head are running: React workbench, full tests and Windows packaging/installed smoke. Do not treat older runs on earlier heads as final evidence.
- Manual Windows 11 acceptance remains required: Save, Cancel, overwrite confirm/deny, Persian path, extension mismatch and write/disk failure. The smoke probe deliberately bypasses the interactive dialog.
- PR #266 is not safe to merge as the Save As implementation because its direct destination write can truncate an existing file before the replacement is complete. Its academy/motion changes should be reconciled separately.
- PR #274 verifies the browser download/Blob fallback; it is not native Save As.

### Other release and architecture gates

- Issue #278 remains policy-only: the update eligibility code is not yet a signed updater, download manager or in-app installer. Stable and Beta feeds must remain distinct, with signed manifests, target/hash/signature checks, downgrade/channel-switch confirmation and rollback.
- Stable and Beta are product channels independent of architecture. Do not publish unqualified binaries. Current CI artifacts are temporary engineering previews, not public releases.
- Keep the 13-chapter academy genuinely interactive and engine-backed. The cross-chapter Scenario Composer remains tracked in #272; do not claim all-chapter simulator coverage until each model, lesson, oracle and limitation is verified.
- Foundation practice preserves keyboard focus after checking, retrying, advancing and restarting. If saving progress fails, practice progress and reset state remain available across workspace changes in the open window. The localized warning explains that they were not saved; it clears after the next successful save. A standalone workbench browser test exercises both languages with a simulated storage quota failure; this does not add course coverage or verify a native screen reader.

### Next actions

1. Complete all three exact-head checks on PR #283; fix any compile, test or installed-smoke failures on a fresh head.
2. Provide the verified Windows x64 engineering artifact for manual native-dialog acceptance; record OS, exact commit and package hash.
3. Close the manual Save As gates before release qualification; keep #273/#279 open until accepted.
4. Resume the signed Stable/Beta Update Center under #278, then continue academy and cross-chapter composition.

---

## Latest continuation checkpoint — 2 December 2026 (12:55 UTC)

### Integrated development state

- Current `develop/nextgen-v2` head: `9a2d4903dad3ff1c00801e419b21ae152d8361fe`. Main remains `b7159cfca086284f4fdf107676a68dcb35fd43be`.
- PR #280 installed the pinned Unslop skill; PR #277 merged the deterministic Mano circuit/ALU NSIS artwork; PR #282 clarified that the root Python translator is the classroom defense deliverable while Gen 2 may use the owner-approved Rust/Tauri core. PR #275 is closed as a duplicate of #277.
- Stable v1.0.0 and Beta v1.1.0-beta.1 remain drafts; do not publish.

### Pending exact-head CI

- PR [#276](https://github.com/mohammadrezamie/mano-studio/pull/276), head `1e82ec01c6137c0f136bd9b1aa7f2fcc0cb794bf`: Tests [46884598494](https://github.com/mohammadrezamie/mano-studio/actions/runs/46884598494) passed; React workbench [46884598481](https://github.com/mohammadrezamie/mano-studio/actions/runs/46884598481) passed; Windows packaging [46884598607](https://github.com/mohammadrezamie/mano-studio/actions/runs/46884598607) is still in progress. The earlier visual artifact 15603118163 shows the real gold text sweep and a separate motion-disabled screenshot. The latest rebase restored the missing persisted Reduced Motion toggle; only merge after the current Windows package passes.
- PR [#281](https://github.com/mohammadrezamie/mano-studio/pull/281), head `bc05fdaf54a06adea64ebc4413749c3d11b89970`: current integrated Windows package [46883617023](https://github.com/mohammadrezamie/mano-studio/actions/runs/46883617023) is still in progress. The pre-rebase run 46880901823 verified 3-day setup and 14-day evidence artifact retention; the current head must pass before merge.

### Native Save As blocker

- Issue [#273](https://github.com/mohammadrezamie/mano-studio/issues/273) records the audit: current develop still uses the WebView Blob-download path. PR #266's native Tauri dialog branch is divergent/dirty and must be extracted/rebased.
- The reviewed `save_export_file` uses direct `std::fs::write` on the selected destination, risking truncation of an existing file on partial-write/disk-full failure. Required fix: same-directory create-new temporary file, complete write + flush/sync, then platform-appropriate atomic replacement; preserve the old target on failure.
- PR #274 validates the legacy WebView download event path, not native Save As. Do not treat it as satisfying #273.
- Manual acceptance still required for Save, Cancel, overwrite confirm/deny, Unicode/Persian paths, extension handling and write/replace failures.

### CI cost and storage

- Public standard GitHub-hosted runners are free and unlimited; account concurrency and artifact storage remain plan-limited. The offline NSIS setup is about 303 MB because it bundles WebView2. PR #281 shortens future setup retention to 3 days and evidence to 14 days. Existing artifacts are not retroactively changed.
- Four satellite repositories do not increase account-wide standard-runner concurrency. Keep them only for genuine test isolation; use matrices and reusable workflows in the main public repo.

### Next actions

1. Wait for the exact-head Windows package checks on #276 and #281; merge each only after success.
2. Once integrated, update the product-plan evidence with the final run IDs and preserve the separate active/static motion screenshots.
3. Extract the native Save As path from #266 onto the current develop head, fix atomic replacement, then run Windows install/launch/uninstall and the full #273 manual acceptance.
4. Keep Stable/Beta drafts frozen until all release gates pass.

---

## Architecture clarification — 2 December 2026

The root `rtl_translator.py` remains the single self-contained Python deliverable for academic defense. Gen 2 product core may use Rust/Tauri under the current owner-approved direction; do not force the desktop UI to invoke Python. Maintain cross-engine semantic parity with independent tests.

## Latest continuation checkpoint — 2 December 2026 (12:35 UTC)

### Branch and release state

- Public repository: `mohammadrezamie/mano-studio`, MIT. Main remains at `b7159cfca086284f4fdf107676a68dcb35fd43be`; current `develop/nextgen-v2` head is `30528464e0895085b09031dfa6b96f67e41f7e30`.
- PR #280 (pinned Unslop skill) is merged. The skill is active at `.agents/skills/unslop/`, with the Mano-specific adaptation and upstream MIT license.
- PR [#277](https://github.com/mohammadrezamie/mano-studio/pull/277) merged as `30528464e0895085b09031dfa6b96f67e41f7e30`: selected circuit/ALU identity is now used in the deterministic NSIS header and sidebar artwork. The unused raster helper was removed without changing generated BMP bytes. PR #275 was closed as a duplicate/superseded implementation.
- Stable v1.0.0 and Beta v1.1.0-beta.1 remain draft releases; neither is public.

### Current exact-head checks

- PR [#276](https://github.com/mohammadrezamie/mano-studio/pull/276), head `0f69fb6020ad876f1e1b1c5f2d05ca98552decb6`: React workbench run [46881732114](https://github.com/mohammadrezamie/mano-studio/actions/runs/46881732114) passed; full Tests run [46881732145](https://github.com/mohammadrezamie/mano-studio/actions/runs/46881732145) passed; Windows packaging [46881732606](https://github.com/mohammadrezamie/mano-studio/actions/runs/46881732606) is still in progress. The exact artifact [15603118163](https://github.com/mohammadrezamie/mano-studio/actions/runs/46881732114/artifacts/15603118163) contains separate active-motion and motion-disabled screenshots; visual review confirms the gold color sweep is visible across the heading and the disabled state is static.
- PR [#281](https://github.com/mohammadrezamie/mano-studio/pull/281), head `8a76324eb214b8c03f54fad53874145aa802155a`: packaging run [46880901823](https://github.com/mohammadrezamie/mano-studio/actions/runs/46880901823) is still in progress. It shortens temporary offline-installer artifact retention to 3 days and small evidence retention to 14 days. The offline WebView2 installer is intentionally retained.
- PR #277's exact-head tests [46879738682](https://github.com/mohammadrezamie/mano-studio/actions/runs/46879738682) and Windows packaging [46879738664](https://github.com/mohammadrezamie/mano-studio/actions/runs/46879738664) passed before merge.

### Native Save As — blocking issue

- Issue [#273](https://github.com/mohammadrezamie/mano-studio/issues/273) now records the audit: current develop still uses the WebView Blob-download path. PR #266 contains a native Tauri dialog implementation but is divergent/dirty and must be rebased/extracted before integration.
- The reviewed `save_export_file` implementation uses `std::fs::write` directly on the destination. This can truncate an existing file before the replacement is complete. Replace it with a same-directory create-new temporary file, complete write + flush/sync, then platform-appropriate atomic replacement; preserve the old target on every failure.
- PR #274 verifies the old WebView download event path and exact bytes; it is not acceptance for native Save As. Do not merge it as satisfying #273.
- Manual acceptance still required: Save, Cancel, overwrite confirm/deny, Unicode/Persian paths, extension handling, and disk-full/write/replace failure behavior.

### Actions and storage

- Standard GitHub-hosted runners on public repositories are free and unlimited; account concurrency, storage and other limits still apply. The offline NSIS artifact is about 303 MB because it bundles WebView2. Do not split repositories just to evade private monthly minute limits. See the [billing](https://docs.github.com/en/actions/concepts/billing-and-usage), [runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) and [limits](https://docs.github.com/en/actions/reference/limits) docs.
- PR #281 reduces retention for future packaging artifacts; existing artifacts are not retroactively changed.

### Next actions

1. Wait for #276 exact-head Windows packaging; merge only if it passes.
2. Wait for #281 exact-head packaging; merge only if it passes and verify the artifact `expires_at` values reflect 3/14 days.
3. After the smaller PRs merge, extract the native Save As work from #266 onto the current develop head, fix atomic replacement, then run Windows install/launch/uninstall and the full #273 manual acceptance.
4. Keep Stable/Beta draft releases frozen until the integrated candidate passes all acceptance gates.

---

## Latest continuation checkpoint — 2 December 2026

### Repository and release state

- Public repository: `mohammadrezamie/mano-studio`; current license is MIT. Main head is `b7159cfca086284f4fdf107676a68dcb35fd43be` (merge #260, 1 December 2026 18:12:59 UTC). Gen 2 development head is `c60e22cd0b59d550c4c4763c7b125245a5a67543` (merge of #280; 2026-12-02T12:12:47Z UTC).
- Stable v1.0.0 and Beta v1.1.0-beta.1 remain GitHub **draft** releases. Neither is publicly published. Keep the four delivery lanes independent.
- Standard GitHub-hosted runners on public repositories are free and unlimited. Larger runners are billed; account concurrency, artifact/cache storage, event-rate and per-job limits still apply. Do not split repositories merely to avoid the private-repository monthly minute quota. Keep satellite repositories only when they provide genuine test isolation or independent ownership. References: [billing](https://docs.github.com/en/actions/concepts/billing-and-usage), [standard runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [limits](https://docs.github.com/en/actions/reference/limits).
- The repository is already public and MIT-licensed. Do not change visibility or license as an Actions workaround. Public source cannot be made non-copyable by encrypting the same source; any future licensing change requires contributor-rights and third-party-license review.

### Agent quality skill

- PR [#280](https://github.com/mohammadrezamie/mano-studio/pull/280) merged as `c60e22cd0b59d550c4c4763c7b125245a5a67543` into `develop/nextgen-v2`; the complete MIT-licensed `nattergabriel/unslop` skill is now installed under `.agents/skills/unslop/`, pinned to `d3af98136e7d48dbaf0e14b69bd966f06c8f07c1`.
- It complements `.agents/skills/mano-quality`; `MANO-ADAPTATION.md` preserves Mano's technical terminology, RTL/Assembly contracts, security checks, offline behavior, bilingual UI and visual identity.
- PR #280 changes only agent guidance and documentation. No tests or Actions were run or dispatched.

### Active Gen 2 integration work

- PR [#277](https://github.com/mohammadrezamie/mano-studio/pull/277), head `8590e4d42b93c6d77bedaf98319c2f783f5ef69e`: Tests run [46876712688](https://github.com/mohammadrezamie/mano-studio/actions/runs/46876712688) passed. Windows packaging [46876712526](https://github.com/mohammadrezamie/mano-studio/actions/runs/46876712526) was still in progress at the last status read. Inspect the exact generated installer artwork before merging.
- PR [#276](https://github.com/mohammadrezamie/mano-studio/pull/276), head `d70fe8690ec7ba87d15ee22b79d638ef23a677b2`: Tests, React workbench and Windows packaging passed. Motion is limited to two heading-highlight cycles and one startup logo settle; reduced-motion and forced-colors behavior are covered.
- PR [#275](https://github.com/mohammadrezamie/mano-studio/pull/275), head `dc382fd48a67631bea0c9474405cbfd137160d57`: Tests and Windows packaging passed for the refined NSIS artwork. Review the produced artifact and its visual fit.
- PR [#274](https://github.com/mohammadrezamie/mano-studio/pull/274), head `354f03245c5307421ef2d2ac058c42531dffca10`: Tests and Windows packaging passed for exact ASM/RTL disk-byte smoke verification. Interactive Save As, cancel, overwrite and Unicode-path acceptance remain tracked separately in #273.
- PR #268 is closed and superseded by #275. PR #266 remains the broader Gen 2 integration candidate; do not merge it as a substitute for exact-head checks on the smaller acceptance PRs.
- PR #247 remains the independent Python/Rust RTL parity comparison. Do not switch the default engine until the migration and parity gates in #246 pass on the same integrated candidate.

### Next actions

1. Finish #277's exact-head Windows packaging and inspect the generated installer artwork.
2. Complete the interactive native Save As acceptance tracked in #273; keep #274's smoke-only evidence distinct from user-facing dialog acceptance.
3. Reconcile #266 with the separately verified native-export, Academy and motion changes without losing any exact-head evidence.
4. Keep Stable and Beta release candidates frozen until their own security, redistribution, authenticity and native acceptance gates pass. Do not publish a review draft as a release.
5. For docs-only changes, avoid dispatching packaging workflows. For runtime changes, use targeted parallel checks and verify the exact candidate SHA.

---

## Gen 2 RTL example search

The RTL example library finds the same teaching text when queried with ordinary keyboard assignment arrows, ASCII prime, punctuation spacing, Persian or Arabic-Indic digits, and common Persian keyboard spelling variants. Search does not rewrite the example to be loaded or change the translator grammar.

## Latest owner-directed checkpoint — 1 December 2026

See [current product plan](GEN2_PRODUCT_PLAN.md) for the authoritative scope, evidence, RTL UX, curriculum, localization, credits and release gates. The previous Python retention mandate is superseded. Current development branch implements RTL symbol pad/file confirmation/annotated guided export, first learning practice, About and startup changes; exact fresh CI pending. Earlier checkpoints below are historical.

## Gen 2 RTL editor keyboard navigation

The Gen 2 RTL editor lets Tab and Shift+Tab reach neighboring workbench controls in English and Persian. Monaco's separate indentation commands and the plain-text fallback remain available. Keyboard activation of the symbol pad retains focus in both editors while advancing the insertion caret. Pointer replacement and Monaco undo are unchanged. Native WebView keyboard and assistive-technology acceptance remain separate.


# Start here — continuation checkpoint

## Current product direction — professional public project and Gen 2

Owner decision, 30 November 2026: public-facing documentation addresses ordinary engineering users, not classroom delivery; the course origin is acknowledged only as context. Team attribution is canonical in [CONTRIBUTORS.md](../CONTRIBUTORS.md). Full original Mano curriculum is the goal, with separate Learn, Tools and Labs, real direct-manipulation experiments and a VS Code-inspired workbench.

Python is no longer mandatory for new development. Preserve current Stable/Beta source, standalone Persian-commented converter, verified download artifacts and independent maintenance/release gates. Evaluate a parallel Gen 2 (preferred Rust/Tauri 2/React/TypeScript/Monaco) on its own branch, not by overwriting current production. [Architecture and benchmark contract](NEXTGEN_ARCHITECTURE.md); [#179](https://github.com/mohammadrezamie/mano-studio/issues/179), then #172/#173/#174/#175. Do not claim the new application is implemented before evidence. [DOWNLOADS](DOWNLOADS.md) remains current; historic delivery notes are not the project's public identity. Runtime/Qt/security review #149 and native acceptance still apply.

## Current checkpoint — 30 November 2026 (instructor review and foundation reset)

- Public repository confirmed. Current academic entry: [instructor review](INSTRUCTOR_REVIEW.md) and [verified downloads](DOWNLOADS.md).
- Stable #170 merged at `c16965efbf907f9f66f98f5ba2b7081549a5dc57`; [run 46429659874](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874), 2,177 full and 359 targeted tests per OS; Windows candidate succeeded. Beta #168 merged at `25248d4a619e08e492e7d268a545d86dc839b15c`; [run 46429683536](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536), 2,769 full and 359 targeted tests per OS; Windows candidate succeeded. Both contain the same Persian-commented academic converter as Main. Main last verified full regression: 1,717 per OS.
- Owner shared the repository with the instructor and rejected the current UI foundation. Adopt [foundation reset](FOUNDATION_RESET.md), [course plan](CURRICULUM_PLAN.md) and [research](PRODUCT_RESEARCH.md). Track #171–#176. Next implementation: route/model inventory and menu-first shell vertical slice (#172), then visual quality gate (#173). No redesign code is claimed complete.
- Public release drafts remain unpromoted. #149, signing and independent native Windows acceptance remain unresolved. Maintain Stable and Beta development/release lanes independently.
- Earlier download links and counts below are historical, not current package instructions.

## Current verified checkpoint — 30 November 2026, post-merge builds

| Track | Verified revision | Full tests per OS | Windows candidate |
|---|---|---:|---|
| Main | PR #166 head `0ba5b3fe7b395cecfa09b842b9116b7dc67cb7e0`, merged `2ac830a83641103aa6e0d80140c9276bd9ca058a` | 1,717 | [Previous development build #162](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405121477) |
| Stable 1.0.1 | merged `46644115788c3d893fdb4a0a3cbf3efa3a4f6682` | 2,107 | [Exact merged-source run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46406607660) |
| Beta 1.1.0-beta.2 | PR #163 head `da1f0c62b7c10897d01e220fd65aa121bea94fc5`, merged `10ab883f1f80dc86245811fddec579b183facfdc` | 2,679 | [Exact PR-source run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405609704) |

Each verified regression includes the 359 targeted RTL cases. Stable and Beta candidate packaging, install, launch smoke and uninstall succeeded on hosted Windows. Current download links and artifact digests are in [CLASSROOM_HANDOFF.md](CLASSROOM_HANDOFF.md). The independent literal/invalid-file regression expansion from #166 is in follow-up PRs #167 (Stable) and #168 (Beta); their new tests and builds are not yet verified. #161 is closed as superseded; #127 still has unique UI acceptance work.

Beta #165 remains open: initial green build had a wrong virtualenv PATH, corrected at `b3dfa35f5e65d882a18b61e16b9d9de420190f5a`. [Fresh verification](https://github.com/mohammadrezamie/mano-studio/actions/runs/46407506596) must establish the actual build interpreter and installed runtime inventory. Do not treat earlier green results as that evidence. Runtime/Qt issue #149, signing and physical Windows acceptance remain open; no public promotion.


## Gen 2 CPU memory inspector validation

The Basic Computer memory inspector rejects out-of-range text instead of silently truncating it to a different address. Valid 12-bit hexadecimal addresses, including an optional `0x` prefix, still show the recorded memory. Browser coverage exercises the input in English and Persian using a mocked trace; native CPU execution and package readiness are unchanged. A verified trace-to-source mapping now selects the exact Assembly line without changing the trace clock or source. Unmapped frames have no source action. Line-specific Assembly diagnostics also jump to source, localize with the current interface language, and do not invent a location for document-wide failures.

## 30 November 2026 — CLI export guard and runtime evidence

Main #162 merged at `a67c17cda6ded020230b3c12de717c94443a63f4` after [Tests](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405121517) passed 1,647 full and 359 targeted tests per OS and [Windows development packaging](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405121477) passed. [Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405121477/artifacts/15370449873) and [Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46405121477/artifacts/15370059808) are temporary unsigned development artifacts, not a public release.

Stable #164 and Beta #163 independently passed the full Windows/Ubuntu regressions (2,107 and 2,679 respectively, plus 359 targeted each); their exact Windows candidate jobs were still running at this checkpoint. Beta #165 adds pinned Windows build/runtime provenance; verification pending. [Issue #149](https://github.com/mohammadrezamie/mano-studio/issues/149) remains open. Do not use the stale #127 implementation or #161's alternate diagnostic in place of the merged #162 guard. This follow-up preserves independent literal expectations from #127, modernizes comment notation and adds invalid encoding/path/file safety checks. New tests have not yet passed at commit time. Public release, exact runtime/Qt review and physical Windows acceptance remain separate gates.


## Latest continuation checkpoint — 30 November 2026

The decoder-qualified Mano engine repair (Main PR #145) and separate Stable/Beta backports (#146/#147) are merged. The subsequent Stable diagnostic parity PR #148 and Beta classroom export-safety PR #158 and diagnostic parity PR #159 are merged as well.

| Track | Exact verified PR source | Targeted RTL | Full suite per OS | Candidate evidence |
|---|---|---:|---:|---|
| Main development | `1cafd19806373a0a797f2aa44d4e0b5a8b762e69` | 359 | 1,641 | [Tests](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512697), [Windows package](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512694) |
| Stable 1.0.1 | `78d986a251c36a20f3242424e2c94d315535c669` | 359 | 2,097 | [Full verification and package](https://github.com/mohammadrezamie/mano-studio/actions/runs/46383106702) |
| Beta 1.1.0-beta.2 | `a28dd6270d883e702d517b73bb1828f67ed22c18` | 359 | 2,673 | [Full verification and package](https://github.com/mohammadrezamie/mano-studio/actions/runs/46384575952) |

All listed source-level suites passed on Windows and Ubuntu. Both track-specific Windows workflows passed build, frozen smoke, install, offline launch smoke and uninstall. The Beta merge commit is `9898aa699706385bb8ef157bd63e8255f5a20fae`; Stable merge is `387619016c867f790c098d759c23d4384090b30b`. These are PR-source verification results, not a new claim about every subsequent merge or documentation commit.

Current classroom candidates: [Stable Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46383106702/artifacts/15359297872), [Stable Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46383106702/artifacts/15360001498), [Beta Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46384575952/artifacts/15360343135), [Beta Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46384575952/artifacts/15360068548). See [classroom handoff](CLASSROOM_HANDOFF.md) for artifact ZIP hashes and verification boundaries. These are unsigned internal review candidates, not public releases.

The standalone engine on Main now has Persian technical docstrings and comments (commit `d567f33bd6b108dab8b327690211040b7a8a3be0`). Use the actual [rtl_translator.py](../rtl_translator.py) and [textbook fixture](../examples/textbook_decoder_qualified.rtl), not the removed separate classroom guide. Main's annotated source is newer than the tested package sources; do not confuse comment revisions with independently tested binaries.

Next priorities:
1. Record physical Windows acceptance on the actual target PC; hosted CI cannot substitute.
2. Resolve OpenSSL provenance and Qt redistribution/source-notice review in [issue #149](https://github.com/mohammadrezamie/mano-studio/issues/149) before any public release. The latest candidate runtime version must be verified from its own evidence, not inherited from historical artifacts.
3. Preserve independent Stable/Beta dependencies and release lanes. Rebase stale file-safety PR #127 before considering merge; do not overwrite current RTL engine improvements.
4. Keep the core offline and preserve explicit network update checks.

Instructor spelling: **سیاوش اسحقی**. Windows x64 only; no 32-bit or macOS/Linux installer claim.

## Historical operative checkpoint — 2026-11-29

Read the [current release evidence](WORKBENCH_RELEASE_EVIDENCE.md), [release policy](RELEASE_POLICY.md) and [status](STATUS.md). Both Windows review tracks use native TLS. The corrected Stable and Beta installers passed same-version replacement from the exact older OpenSSL packages. See the current artifact table for their SHA-256 and source commits. The GitHub releases are private drafts.

Continue the [Qt 6.12.1 source-build pilot](https://github.com/mohammadrezamie/mano-studio/pull/112) and repeat packaging and exact release verification on the resulting runtime, pending completion and review. Preserve independent Windows acceptance and redistribution gates. [Next Beta PR #113](https://github.com/mohammadrezamie/mano-studio/pull/113) carries the thirteen lessons and fixes the forward Windows candidate’s real build failures.

## Historical operative checkpoint — 2026-11-28

Read RELEASE_POLICY.md and STATUS.md first. The owner requires four active lanes: Stable public release, Beta public release, Stable update, and forward Beta update. No public release exists yet; Stable and Beta are private review drafts.

| Lane | Source / state | Latest exact verification |
| --- | --- | --- |
| Stable 1.0.0 | Draft 460598745; frozen source 926272ff0ebfa4731cfb0b00c149c7e12b4d5a56; PR #70 head 7fbd0c94 | Run 46110089096: Ubuntu 1,578 passed in 80.26s; Windows queued; packaging job pending |
| Beta 1.1.0-beta.1 | Draft 460607136; frozen source 2dd55994d36f2596dd3d17ea54dd3c3e43829ae2; PR #71 head d95b3f49 | Run 46110092703: Ubuntu full suite in progress; Windows queued |
| Stable 1.0.1 | maintenance/stable-next head f7fcf04bd13bcc2dda712a554ef5d0718ec8f766; stale version assertions corrected | Run 46111029889 queued for fresh full regression + Windows Portable/Setup |
| Beta 1.1.0-beta.2 | develop/next-beta product source 68425aa542fab4792f40d139d79ab77c7bac553d | Run 46110374115: Ubuntu in progress, Windows queued; integration 46110374019: Windows core passed, 7 jobs queued |

PR #70/#71 previously showed green notice-only checks while their generic Tests and installer jobs were skipped by branch filters. New exact-head release-candidate-verification workflows now run the full Windows+Ubuntu suite and then build, smoke-test, install, compare, uninstall and hash the same Windows candidate bytes. Stable 1.0.0 Ubuntu passed 1,578 tests in 80.26 seconds. Stable 1.0.1 run 46110206204 found three stale assertions tied to 1.0.0 and a policy test that rejected 1.0.1; corrected the expected installed version, next patch (1.0.2), and allowed 1.0.x patch versions in commit f7fcf04. Fresh run 46111029889 is queued. Do not infer Windows or packaging acceptance from Ubuntu alone.

README public download status was corrected and merged in PR #80 (commit 157629cb): removed links to superseded review artifacts and separated historical frozen-candidate evidence from current notice-corrected verification. No public download is offered until the new exact candidate gates pass.

Added full verification workflows for Stable 1.0.1 and Beta 1.1.0-beta.2. The Beta candidate manifest's previous regex rejected the actual 1.1.0-beta.2 version; this was fixed and tests now cover prerelease acceptance and stable-version rejection.

OpenSSL 3.5.9 remains in the frozen payload. The official OpenSSL project scheduled 3.5.10 for 1 December 2026. The [expanded advisory applicability review](OPENSSL_ADVISORY_REVIEW.md) covers the November 10, 17 and 24 issues; source-level non-use is not a complete transitive Qt/Python audit. Do not claim the 3.5.10 fix is already available.

Latest notice archive: run 46105057247, artifact 15247089189, 236 files, inner SHA-256 e0d723b4a78cadc46609c86a14093b3840109c554a18f55b430660033b7dcc65.

Qt source-relink pilot 46102540836 completed: QtBase and a deliberately modified QtSvg module built from the retained 6.12.0 source bundle, and the synthetic relink probe was exported. The evidence explicitly records `exact_vendor_build_configuration=false`, `redistribution_approved=false`, and a `-no-openssl` QtBase build; this is feasibility evidence only, not official PySide6/Qt binary correspondence or LGPL/source-distribution clearance. Issue #55 records the limits. Earlier no-Mesa pilot assets are superseded review-only artifacts and must not be promoted. Existing historical evidence (original build, prior acceptance, 7,760 reconciled executions, source review archives) remains supporting history, not a substitute for new exact candidate bytes.

Next: inspect the five current run IDs above; resolve concrete failures without weakening gates; verify new Portable/Setup SHA-256 and installed-payload evidence; refresh private drafts only with the newly verified artifacts. Complete Qt/PySide source/relink and native Windows acceptance. Automated in-app install remains disabled until trusted publisher identity and end-to-end upgrade acceptance exist.
---

## Historical checkpoints (not current instructions)

**Current source baseline:** main 2f3807eabb5f0ca1d9c9f0206a1ce81fe7b00696 (PR #14 merged). Continue draft PR #15 after exact-head CI. Older checkpoints below are historical; see final Integration checkpoint.

PR #9 merged into main as 9eb19971b91af8f218988a0fb9ba294eb1155603 on 2026-11-25. Both pre-merge exact-head runs 45491944270 and 45491959562 succeeded. Post-merge main run 45511520586 succeeded on Windows and Ubuntu: 928 passed, one PytestRemovedIn10Warning each; actual desktop preview capture and upload succeeded, artifacts 14978228331 (Windows) and 14976968147 (Ubuntu). Source integration only; no installer/release or native visual acceptance.

Continue from live main/open PR, not closed PR #9. Active next branch quality/beta-visual-review; inspect open PRs, exact head and CI before editing. Read AGENTS, README, PROJECT, RTL, ROADMAP, STATUS, RELEASE_POLICY, CURRICULUM_COVERAGE, DESIGN_SYSTEM, BETA_PREVIEW and relevant skill/lab docs. Preserve standalone rtl_translator.py; offline operation, Persian/English parity, RTL shell/LTR technical data, standard functional symbols and modern original visuals. Full-book coverage remains long-term; no arbitrary asset size limit; no M logo, redundant engines or external repo writes.

Next: verify visual-review branch CI, inspect actual images from artifact with the offline gallery, fix concrete layout/translation defects. Continue curriculum in focused PRs, not main directly; packaging/installer/publication still require separate authorization. Current 40 learning routes across 13 chapters; version 0.3.0-dev.1. Update relevant issue and new PR with exact evidence. Main 928/928 tests is verified; follow-up not yet verified.


## Real Windows artifact review — blocking typography defect
Downloaded Windows artifact 14978228331 from verified main run 45511520586 (143 entries). Inspected actual en-dark-editor.png and fa-dark-route-logic-cache.png at native dimensions: all text is rendered as missing-glyph boxes, including English, Persian, digits and code. Therefore prior successful CI and screenshot upload do NOT establish visual readability. This is an offscreen capture defect observed on Windows; installed native UI has not been checked, so do not claim it is affected or fixed. Qt source shows Windows offscreen uses QFreeTypeFontDatabase and scans fontDir; QT_QPA_FONTDIR overrides it. References: https://codebrowser.dev/qt6/qtbase/src/plugins/platforms/offscreen/qoffscreenintegration.cpp.html ; https://codebrowser.dev/qt6/qtbase/src/gui/text/freetype/qfreetypefontdatabase.cpp.html ; https://codebrowser.dev/qt6/qtbase/src/gui/text/qplatformfontdatabase.cpp.html . Set Windows offscreen CI font directory to installed %WINDIR%/Fonts before QApplication; Linux CI explicitly installs Noto/DejaVu system fonts. Developer-only preflight validates actual shaped glyph runs for Latin, Persian and RTL/ASM operators with UI/monospace fonts, rejects glyph zero and empty runs, records font-preflight.json before capture. Added regression. No font redistribution, new runtime dependency, translator or native startup change. New exact-head verification and inspection of regenerated PNGs required before any visual gate is closed. Main remains untouched; PR #14 only.


## Actual visual review: independent arithmetic and active-state evidence
Font preflight succeeded in all four jobs of runs 45548560320/45548555331 on head 6806baad; full tests and regenerated screenshots still pending at inspection. Downloaded Ubuntu main artifact 14976968147 (143 archive entries); inspected contact sheets for dark English editor/ALU/Booth/division, memory/cache/CAM, crossbar/serial/synchronization and other routes. Latin text is visible in inspected Ubuntu renders; many route captures showed empty traces and the arithmetic pane was crowded by unrelated CPU editor/I/O controls. Removed these controls only on the independent arithmetic inspector; explicit Use AC, DR & E remains, CPU paused and same instance/source/register state preserved. Added bilingual regression. Existing route captures retained; added eight active-state images per locale (16 total) in fresh sandboxes: real CPU fetch group, sampled D waveform, cache conflicts, dirty-page reload, serial parity error, four simultaneous crossbar grants, lost update and atomic lock. Each capture checks actual model state first. Gallery includes them under other captures; no fabricated motion or native acceptance. Current branch CI pending. Main unchanged, no installer/release/translator changes.


## Active demonstration evidence gate — 2026-11-25
PR #14 head 24b797c4c459eb1ed49fd5592bb3804c10285d41 was in progress (run 45549779916) at inspection. The eight state-asserted demonstrations in both languages now have mandatory per-image manifest records (route, state, locale, theme, dimensions, SHA-256) and a dedicated paired gallery section. Missing/duplicate/wrong-state or wrong-locale/theme/image/hash/dimension/file evidence fails validation; nine negative regression cases authored. This guards capture completeness and integrity, not pixel correctness or native acceptance. New exact-head tests pending. No changes to main, academic translator, installer or release policy.


## Structural screenshot integrity and base workflow coverage — 2026-11-25
Previous head 354af592 exact run 45549987599 in progress; earlier 45549779916 passed glyph preflight on both OS, full tests and artifacts pending. Hardened developer-only gallery: require all 66 three-theme workflow images plus both Learning Center captures, in addition to route and active-state manifests. Validate PNG chunk boundaries, IHDR, nonempty IDAT, per-chunk CRC and terminal IEND (reject truncation/trailing bytes). This is structural validation, not full pixel decoding or native signoff. Ten new negative cases authored. Local clone unavailable (DNS blocked); PySide6 not installed in local environment. Exact-head CI required. No runtime, translator, installer or release changes.


## Chapter 1 — exact minimization engine (parallel feature branch)
From verified main 9eb19971, feature/kmap-minimization adds a standalone standard-library Boolean minimizer for 2–4 variables, single-output SOP/POS and don't-care cells. Gray-order cell indices and actual group membership support later K-map rendering; exact minimum term count then literal count with deterministic lexical tie-break. Local isolated source tests: 11 passed in 0.63s, including 834 function/form cases checked against independent all-cube dynamic programming (512 three-variable binary, 162 two-variable ternary, 160 seeded four-variable ternary); initial test expectation corrected for equivalent POS term ordering. No GUI or catalog route yet, no hazard-free/multi-output or physical synthesis claim. Next: bilingual integrated Logic Lab K-map with explicit groups and wrap-around rendering, keyboard controls and both-locale tests. Keep quality PR #14 independent; exact-head CI pending. No translator, installer, runtime dependency or release changes.


## Interactive Karnaugh map — separate chapter 1 feature branch
Integrated exact minimizer into the existing Logic Lab as a fourth navigation page without shifting the existing three page indices. 2–4 variables, Gray-order cells, keyboard-accessible 0/1/X controls, SOP/POS, explicit group IDs and selected-group markers including wrap-around membership, copyable expression and optimum term/literal counts. Persian and English labels; technical map/expression LTR. Added stable Learning Center route (41 entries on feature branch) and bilingual GUI tests for keyboard edits, state, route, grouping and preservation of the circuit document. No separate engine/window, academic translator changes, installer or release. GUI execution and exact-head CI pending; native visual review not claimed. State synthesis, hazard-free and multi-output minimization remain open. PR #14 beta-quality branch unchanged.


## Circuit-to-Karnaugh workflow — chapter 1
Added explicit copy of a selected output's truth table from the existing live combinational circuit into the K-map. Supports 2–4 inputs, multiple outputs via selection, declared input order mapped to A/B/C/D and shown as a technical alias legend. Entering the tool or switching circuits does not overwrite map edits; unsupported inputs disable import, original netlist and live inputs remain unchanged. Manual cell edits affect only copied values. Five pure circuit-import test cases and two locale UI cases authored. Exact-head CI and visual review pending; beta PR #14 untouched. No academic translator/release/installer changes.


## Karnaugh-to-circuit synthesis — chapter 1 feature branch
Added boolean_synthesis.py, mapping the exact selected SOP/POS cover directly to existing Gate and CircuitDocument types (shared inverters, 2–4-input AND/OR trees, constant functions via A and NOT A). No expression parsing or duplicate simulator. Every generated circuit is verified against the chosen cover including don't-care completion before installation. Explicit bilingual Build editable circuit action requires confirmation (default No), refuses staged edits and supports existing Undo edit. No automatic replacement or mutation of K-map. New tests cover all 81 two-variable ternary functions in both forms, 136 four-variable cases, JSON roundtrip, fan-in and bilingual confirm/undo. Tests authored, not executed in this turn; current CI pending. Minimum cover is not necessarily minimum gate count, no hazard-free or physical synthesis claims. Beta PR #14 unaffected; no academic translator, installer or release changes.


## Karnaugh evidence and isolated synthesis verification
Head 6bb4fdab synthesis and minimizer blobs b267df24d73082c380c4c58ee6370f3d196e0f7c / 1476c3cdf69a9cd65b443e281d14a89c42d06d74 match local files by git hash-object. Local six parametrized tests passed in 1.24s, covering 1194 function/form combinations (162 two-variable ternary, 512 three-variable binary, 520 seeded four-variable/constant/parity cases), with independent test-double netlist evaluation, fan-in/topological assertions and deterministic regeneration. This is not execution of actual repository CircuitDocument, GUI, or serialization. Git clone DNS blocked and PySide6 unavailable locally. Added developer-only capture_karnaugh.py: require selected four-corner group B'D' and exact synthesized truth table before two images per locale/theme (12 captures). Hooks into existing disposable lab capture. New visual code not executed locally; current exact-head CI and screenshot inspection pending. Quality PR #14 remains untouched; when integrating, reconcile capture_workspace.py and shared gallery contract. No translator, installer or release changes.


## Karnaugh equivalence inspector — isolated feature PR #15
Added on-demand bilingual Verify tab beside optimal groups, with every minterm's specified value (including X), minimized-cover value and actual synthesized gate output from CircuitDocument.truth_table. Refreshes on edits and SOP/POS changes while open; no circuit replacement. Reports specified vs completed don't-care counts, with compact technical LTR table and non-color-dependent labels. Local extracted core with existing independent test-double netlist: 10 passed in 1.29s (6 synthesis + 4 comparison tests); new synthesis module git hash-object d5c997ef8125981a9896b6ae49c20c40406e14cd. Actual repository integration and Qt tests authored, CI pending. PR #14 exact head still running; no new commits there, no release/installer/academic translator changes.


## Chapter 1 encoded-state synthesis — feature PR #15
Added a pure complete-table FSM model for 1–3 state bits (2/4/8 states), one binary X and one binary Y, Moore or Mealy, D/T/JK excitation equations via shared exact Karnaugh covers. JK excitation don't-cares handled mathematically; every compiled transition checked against table. Local actual minimizer + state model tests: 13 passed in 1.20s, 1344 exhaustive/seeded machine/form cases plus validation, clock trajectories, Moore output independence. Local hashes f557dbc0fd34a40d9335d684fcf41fa414876be8 / ad96c2ef58d18486b67413200f68db127ead0cca. Added bilingual editable transition table, excitation equations and aliases, explicit clock step and bounded pre-edge Y trace in existing Logic Lab, stable route (42 entries on feature branch), two-locale GUI regressions. GUI tests not run locally; exact-head CI pending. No state assignment optimizer, shared-gate optimization, state graph, electrical timing or physical flip-flop netlist synthesis claim. PR #14 unaffected; no academic translator/installer/release changes.


## Focused directed state graph — chapter 1, feature PR #15
Added outgoing_edges grouping from actual excitation-driven steps and an original Qt vector graph for the current state and both possible input edges. Self loops, shared destinations, Moore node outputs and Mealy edge outputs, explicit next-edge marker; current-state graph updates after input, edit or clock, with accessible transition description. The full transition table remains the authoritative complete graph specification; focused drawing intentionally omits unrelated states to avoid an unreadable eight-state crossing diagram. Reused existing side-panel tabs for graph/equations and palette, no idle animation. Added two pure randomized graph-data cases and bilingual GUI regressions; added six state-design clock screenshot captures (both locales and three themes) with model assertions. Tests and rendering not executed this turn; CI pending. PR #14 unchanged, no translator, release, or installer changes.


## Behavioral FSM analysis — feature PR #15
Added state_analysis.py: BFS shortest reachability words from Q=0, unreachable states, exact output-sequence equivalence classes over all encoded states, and shortest distinguishing input sequences via pair-state BFS. Deterministic binary lexical tie-break. Output sampled before each clock for Moore/Mealy. New bilingual analysis tab refreshes with the table and does not execute clocks or rewrite the machine. Local isolated analyzer with table-backed model fixture: 2 passed, 512 exhaustive/seeded machines, independent fixed-point reachability and partition refinement plus shortest-witness checks; local source blob de5f6bfcfad5b54072d91b0e2b98707ccc48efc3. Repository state-model integration and both-locale GUI tests authored, not run locally; exact-head CI pending. Analysis only, no automatic state deletion/re-encoding. PR #14 unchanged; no translator, installer or release changes.


## Reachable behavioral state reduction — feature PR #15
Added state_reduction.py: remove unreachable encoded states, merge reachable behavioral equivalence classes, verify every reduced transition and output, retain explicit original-to-reduced mapping and abstract R0 reset class. Ideal encoding width includes zero bits for a one-state machine; no padding, encoding or original table mutation. Bilingual preview in existing FSM side panel. Local real pure-Python minimizer/state model/analyzer plus new reducer: 6 passed in 0.61s, 386 exhaustive/seeded/example machines checked against independent reachable partition refinement. Source/test hashes b46d8559a50ef761d41a18a8cd5c98b1a39972ba / 927ef6b8b527171bcec0a4a4e756fc539a304a86. GUI regressions authored, not run; exact-head CI pending. Beta PR #14 untouched; no translator, installer or release changes.


## Reduced-state binary implementation — feature PR #15
Added state_encoding.py: reachable quotient encoded with reset fixed at zero, explicit unused-code recovery to zero and Y=0, regenerated D/T/JK excitation equations through the real minimizer. Exhaustive assignment search for up to four reachable classes, objective sum of independent SOP terms then literals; larger quotients use ascending codes, no shared hardware or physical timing optimization. Single-state quotient uses one implementation bit (ideal abstract width remains zero). Bilingual preview in existing reduction tab, preserves original state table. Local real extracted model/minimizer/analyzer/reducer/encoder: 14 pytest cases passed in 2.35s (870 encoding scenarios plus 386 reduction scenarios, including fixed examples); new source/test hashes 15fab2784ce1265c6b25ce68d2e51b21e6f0a5b7 / 60f6a425c76fd5abfbae02838598376ed6980f19. GUI regressions authored, not run locally; CI pending. PR #14 unchanged; no translator, installer or release changes.


## Quality checkpoint — stabilize before further curriculum growth
PR #14 head 68cd05f6: static cross-check of capture_workspace.py and visual_review.py confirms all 68 required base PNG filenames (66 mode/theme/locale + 2 Learning Center) and all 16 active-state combinations match the capture contract. Run 45550118175: both glyph preflights pass; both pytest jobs still running; capture not verified. PR #15 head da3ddace: run 45552020294 queued. Re-executed local extracted FSM reduction/encoding suite (14 passed in 2.20s) and prior isolated K-map suite (43 passed in 2.98s; includes netlist test doubles). Added new independent assignment oracle: 6 tests passed in 1.84s, 480 machine/flip-flop scenarios, all reachable class counts 1–4 for every Moore/Mealy and D/T/JK combination. Oracle enumerates fixed-bit cubes, independently computes exact SOP term/literal cover costs and enumerates assignments; verifies selected cost, deterministic code tie-break and candidate count. Local test blob ebeb7c858fec6d3d9a099eca76abb7547a7100ab. No application changes in this checkpoint. Hold further feature changes until exact-head CI and screenshot evidence can be reviewed; next fix concrete failures, reconcile shared capture/catalog contracts before integration. No installer/release or academic translator changes.


## Portable Chapter 1 exercise files — feature PR #15
Added strict versioned `.mano-exercise.json` for Karnaugh and FSM design inputs, bounded UTF-8 reads (32 KiB), duplicate-key/type/version/domain rejection, atomic same-directory write/replace with cleanup. Local real extracted minimizer and state model: 45 tests passed in 0.37s; hashes d2f359d8895060fa0caf3ca837e9f057b16dfb38 (codec), 759d71b23706dbd90624796cc8827fadd8d868a2 (tests). Bilingual shared file actions validate before asking to replace, cancellation and invalid file preserve current design, save failures leave the old file intact; no persisted simulation trace/derived equations or alias provenance. FSM load resets state, restores complete table/model/flip-flop; map load restores values/form. Added both-locale dialog regression (not executed locally; PySide6 unavailable). Existing translator/netlist untouched. Quality PR #14 unchanged; no installer/release. Next: exact-head full CI and screenshots, reconcile capture contracts before integration.


## Real-engine workflow integration and reproducible examples — PR #15
Executed locally in Linux Python 3.13: 157 tests passed in 3.09s (`python -m pytest -q test_logic_exercise.py test_logic_workflow.py tests/test_exercise_examples.py`, extracted modules). Exact remote hashes matched local actual logic_engine.py e09e56f69f868c90c5e173e9b531114b5eaa94ab, circuit_document.py 2bf0d9f9284840241d4236d570a5d23b598c1e84 and boolean_synthesis.py d5c997ef8125981a9896b6ae49c20c40406e14cd, plus actual minimizer/state/analysis/reduction/encoding modules. No netlist test doubles in this run. Covered 44 outputs of 19 eligible library circuits in both forms, all 512 three-variable function/form combinations, 256 incomplete four-variable cases and 144 saved FSMs with 64 clocks each, plus strict file tests and four verified examples. Added the exact workflow tests and bilingual examples to the repo. Source/test hashes locally verified; Qt/Windows/exact-head CI still pending. Neither release nor installer work; independent beta branch and translator unchanged.


## Integration checkpoint — 2026-11-25
Quality PR #14 merged into main as 2f3807eabb5f0ca1d9c9f0206a1ce81fe7b00696. Its exact head 68cd05f6 passed run 45550118175 on Windows and Ubuntu (959 tests each), font preflight and artifact capture/upload. Downloaded artifacts 14995288564 and 14994237591, verified ZIP hashes/CRC, decoded all 316 PNGs and compared manifest dimensions and SHA-256 (80 route and 16 active records per OS). Visually sampled 12 per OS and all 45 Persian dark route/active thumbnails on Windows (overlapping samples); prior missing-glyph boxes absent in sampled images. Idle trace pages remain empty until interaction; CPU live canvas has whitespace. Native DPI, manual acceptance and installer are unverified. This is a source merge, not a release. Feature PR #15 integrates that main commit with both sets of regression tests and screenshots retained. New capture contract requires three additional state-asserted modes in each locale/theme (18 extra PNGs); catalog-driven routes include 42 learning entries. Exact integration-head CI and image review pending; do not merge #15 until verified. No installer, public release or academic translator change.


## Verified continuation checkpoint — 2026-11-30

The Mano RTL-to-Assembly engine repair is integrated on all three tracks. Main PR #145, Stable PR #146 and Beta PR #147 are merged. The exact merge commits and test/build evidence are recorded in [RTL_ENGINE_AUDIT.md](RTL_ENGINE_AUDIT.md).

- Main: 359 targeted tests and 1,641 full tests passed on Windows and Ubuntu; Windows x64 Setup install/offline smoke/uninstall passed.
- Stable: 326 targeted tests and 2,064 full tests passed on Windows and Ubuntu; Stable Windows candidate install/offline smoke/uninstall passed.
- Beta: 2,636 full tests passed on Windows and Ubuntu; Beta Windows development installer and full Windows candidate install/offline smoke/uninstall passed.
- The standalone `rtl_translator.py` includes Persian technical explanations; the former separate classroom guide was removed.
- The reproducible full-ISA fixture is `examples/textbook_decoder_qualified.rtl`, with expected output in `examples/textbook_decoder_qualified.asm`.

Next work: perform independent physical-machine acceptance and release-safety review (signing, native dependency redistribution and notices) before creating public Stable/Beta GitHub Releases. The current CI artifacts are Windows x64 development candidates, not public releases. Do not claim 32-bit Windows or macOS/Linux installer support.


## Latest continuation checkpoint — 2026-12-03 (Mano Studio Gen 2)

Project scope for this checkpoint is **Mano Studio only**.

- Current development branch: `develop/nextgen-v2`.
- Latest merged RTL QA change: PR [#305](https://github.com/mohammadrezamie/mano-studio/pull/305), merge commit `d8092b1001ebf58ac3686e42cfd26355a85e18da`.
- PR-head parity, Windows/Ubuntu repository regression, Windows/Ubuntu Rust core and Windows NSIS installed-WebView smoke/uninstall all passed. Exact run IDs and artifact hashes are recorded in `docs/STATUS.md` and issue [#246](https://github.com/mohammadrezamie/mano-studio/issues/246).
- Post-merge Rust core verification also passed on both Windows and Ubuntu: run [47145395818](https://github.com/mohammadrezamie/mano-studio/actions/runs/47145395818).
- Post-merge Windows package verification is pending: run [47145395973](https://github.com/mohammadrezamie/mano-studio/actions/runs/47145395973). After it succeeds, verify the landed artifact hash and update `README.md` plus `docs/DOWNLOADS.md`. Do not use the temporary PR artifact as the landed download.
- No public release has been published yet.

### Next actions

1. Finish post-merge package, lock-integrity, installed WebView and uninstall verification on the landed commit; publish its artifact link and hashes in the README/download ledger.
2. Keep PR [#301](https://github.com/mohammadrezamie/mano-studio/pull/301) gated until the owner completes physical Windows 11 Save, Cancel, overwrite confirmation, Persian path, extension and error-path acceptance using `docs/NATIVE_SAVE_ACCEPTANCE.md`.
3. After PR #301 is accepted and integrated, rebase and security-review Update Center PR [#287](https://github.com/mohammadrezamie/mano-studio/pull/287); it overlaps the native Save As files and is not merge-ready.
4. Publish the first Stable/Beta release only after the required manual acceptance, dependency/license notices, signing and release-byte verification are complete.

Do not remove the Python generation or label the Rust preview as a public Stable release until the complete desktop acceptance gates pass.


## Gen 2 continuation checkpoint — 2026-12-13 (cross-layer memory)

- PR #697 was merged after its exact head completed all four workflows successfully: repository tests, React workbench, Windows x64 Portable and Windows desktop packaging. Merge commit: `17f05a70462a4e5a317acb7b4abed5606fc7b68b`.
- The multiprocessor package remains on `milestone/multiprocessor-comparison-20261213`, rebased onto the merged development branch at `d888c2235462916229ed1f28ca15a9bf9cc136cd`. It is not yet merged or released; focused pure JS evidence is recorded in its technical doc.
- Current transformation: add a composed native learning lab that passes stable virtual-to-physical addresses from Chapter 12 paging into the existing native cache engine, validates values across both traces, compares four cache associativities and visualizes TLB/page/cache outcomes. The composition deliberately caps the trace at four distinct resident pages because the VM model has four physical frames and the cache model has no frame-invalidation protocol. Each engine has independent zero-initialized RAM; do not describe it as a unified hardware memory system.
- Graphify was queried for LearnIndex, learning routes, cache/memory patterns and test linkage. The promoted index is partial/stale at commit `a2b6e4f` and does not index all current Gen 2 components; direct current-source inspection remains necessary. Do not claim Graphify refreshed the index.
- Owner continuation rule: every continuation prompt is logged as a substantive transformation checkpoint; batch related work, then run consolidated tests. See AGENTS.md.
- Next: complete pure validation tests and bilingual browser coverage; run exact-head React/build/repository and Windows packaging workflows; update the curriculum coverage only after those checks pass. No public release action is authorized.


### Cross-layer memory pipeline implementation checkpoint

The new `MemoryHierarchyLab` now chains the validated native paging result into the existing native cache engine, with stable 4-frame mapping, per-access value checks and four-way associativity comparison. Existing CacheLab/VirtualMemoryLab validators are exposed as reusable pure validation boundaries; no second simulator was added. The new bilingual academy route, quick navigation, focused helper tests and Playwright coverage were added. The test fixture exercises TLB/page/cache outcomes, all four cache configurations, five-page rejection without IPC, and corrupted native cache evidence. Exact-head test/build/browser/Windows workflows have not yet run; review the new component and mock fixtures before qualification. Scientific limitation: separate zero-initialized RAM models, max four virtual pages, no physical timing claim.


### Exact helper evidence — cross-layer pipeline

The three new pure helper test bodies were executed against the exact committed `memory-hierarchy.js` and `memory-hierarchy.test.mjs` source in an isolated V8 adapter: 21 assertions passed. The adapter is not the repository's Node test runner and does not qualify React, browser, native Rust or Windows behavior. A bilingual Playwright test was added to the existing browser suite; exact-head Actions are still required. Current feature head before documentation update: `99bb22de4f053f6ccdba2f06eb551e99f2daecc1`.


### JSX qualification correction — 2026-12-13

The first PR #698 build caught one extra closing wrapper in `MemoryHierarchyLab.tsx` (the React workbench parser failed before browser execution). Removed the unmatched wrapper; the failure was a JSX structure issue, not native-engine or model-validation evidence. All four initial workflow attempts were blocked at `npm run build`; the repository Tests workflow was still running when inspected. A new exact-head qualification cycle is required after this fix. The draft PR remains unmerged.


### Browser fixture review — 2026-12-13

Manual review caught a test expectation issue: the compare action correctly resets the shared trace cursor to its first step, so the four-way comparison assertion must explicitly seek to the final request before expecting the physical address `010`. Updated the Playwright fixture to reflect that deterministic UI behavior. Await exact-head browser CI; no test pass is claimed yet.


### Exact-head qualification findings — PR #698

At head `6cdfba4d69e21030e98f0ed44eb1d099a8a832d6`, repository tests completed successfully on Windows and Ubuntu, the React TypeScript/Vite build succeeded, and the Windows x64 Portable preview passed. The browser suite ran 229 tests: 228 passed, including the new cross-layer pipeline in both locales and the new multiprocessor cases. Its sole failure was a pre-existing academy navigation assertion still expecting 13 quick-nav entries after the deliberate addition of entry 14. The Windows NSIS package job was still running at inspection. Correct the stale count to 14 and strengthen the pipeline fixture to demonstrate real direct-map conflict misses versus 4/8-way hits, while localizing all technical labels/statuses in Persian. Re-run the exact-head qualification; do not merge on the partial result.


### Associativity proof and Persian parity — PR #698

The new browser fixture now uses a deliberate conflict sequence (`00`, `20`, `40`, `00` virtual addresses), which maps to physical words `00`, `10`, `20`, `00` with stable frames. The expected model outcome is four misses for direct-mapped and 2-way caches, versus three misses and a final hit for 4-way and 8-way caches. Comparison-row assertions verify cumulative hit/miss and RAM word-read counts. New Persian UI text now localizes cache associativity/replacement/write-policy labels, address-field names, event statuses, cache terminology and changed-frame/line summaries. The stale academy quick-nav expectation is updated to 14; the textbook chapter count remains 13. Fresh exact-head CI is pending.


### Continuation: native cross-layer verification and comparison scope — 2026-12-13

PR #698 exact head `310720a3b887c324d6add1f9db888cdf694c6934`: Tests (49101356854), Windows Portable (49101356845) and Windows desktop (49101356873) succeeded; React (49101356834) had 228/229 passes. The sole failure compared whole-run totals with a cursor intentionally reset to request one, not an engine failure. The follow-up provides explicitly separate prefix and whole-run comparison scopes, comparison bars, selected physical frame ownership/TLB state and cache line words/traffic, with shared cursor preserved. The old browser fixture now checks both scopes, reverse stepping, all four policies, compact layout and the actual final conflict. Type guards share the existing trace types without `any`. Added an independent Rust integration test file exercising both real native engines: literal dirty eviction and 1,024 seeded policy/associativity combinations of 256 requests with final effective cache contents checked against an independent virtual word oracle. These tests are authored, not yet executed at this head; no native pass claimed. Graphify was queried (main index `a2b6e4f58107cd175c4b54f9346552b5a7a6fc69`, LearnIndex caller and test-link discovery); current Gen 2 memory files unresolved, so exact source/tests were inspected. No release changes. Keep PR draft until exact-head qualification.


The cross-layer boundary now rejects preallocated future pages, loss of a previously resident frame, inconsistent first-access fault/write/writeback flags, malformed owner/page arrays, more than 256 requests and inconsistent hit/read traffic. Its four pure test bodies passed 300 assertions in a V8 adapter against the exact authored sources (JSON cloning for plain fixture values). The adapter is not Node, Rust, React or Chromium; full exact-head qualification remains required.


## Continuation — CPU recorded-bus cache replay (2026-12-13)

PR #698 remains in qualification at `b348daf2a6fccf94442a8273c76511a5768fb37b` (Rust core and cross-engine RTL parity already successful at inspection). New stacked branch `milestone/cpu-cache-replay-20261213` extends the existing native cache engine to replay the full 12-bit CPU memory image and exact recorded memory events without changing standalone cache limits or CPU execution. Added native bounded IPC, read-value validation, explicit prefix/full comparison, hit rates by access kind, selected-clock evidence, hotspots, responsive bilingual UI, native and browser tests. See [GEN2_CPU_CACHE_REPLAY.md](GEN2_CPU_CACHE_REPLAY.md). Graphify snapshot `a2b6e4f` is incomplete for current branch, so exact source was checked. Native and browser qualification not yet complete; no public release changes.


### Focused verification and handoff

Exact source at `80d98003a9be8ddb90a4ce976bf9d91254d93bfe`: four JS test bodies passed 4,146 assertions in an isolated V8 test adapter, including every prefix of the 8,192-event maximum. The standalone new Playwright file parsed and registered its test in the adapter; it was not run in Chromium. Added native IPC shape/value rejection and exact maximum-capacity tests. Upstream #698 at `b348daf2a6fccf94442a8273c76511a5768fb37b`: repository Tests, cross-engine parity, Rust core and Portable succeeded; React and Windows desktop still running at inspection. The new dependent branch must remain separate until both upstream and combined exact-head checks pass. No version promotion.


## Continuation — CPU cache residency (2026-12-13)

Follow-on to #699: [cache residency and miss literacy](GEN2_CACHE_RESIDENCY.md). Indexed observations, stricter native reply validation, bilingual line-state inspector and miss categories; isolated JS checks executed, exact integrated browser/native qualification remains pending. Preserve frozen release lanes.


## Policy experiment and deterministic evidence (2026-12-13)

#699 integrated at `db734986f14667ceb3a1eeac9c1e86fd914bab76` after all six exact-head checks, with zero changed files from its tested head. This follow-on adds a fixed-associativity comparison of LRU/FIFO × write-back/write-through using four actual native requests on the same recorded stream; rows can switch configuration without extra IPC. Shows hit counts, RAM word traffic and pending dirty lines at the selected analysis scope. Adds insertion versus last-access event evidence; deterministic empty-way and LRU/FIFO victim checking uses prior native observations, not a second data simulator. No automatic flush or physical latency claim. No new runtime dependencies or release changes. Focused V8 adapter: 9 test bodies / 36965 assertions; browser regression extended, actual browser/native qualification not yet run. Graphify main a2b6e4f queried and file/test lookups attempted; current forward files absent, exact Rust and workbench sources inspected. Merge-parent ancestry reconciled without removing prior work.


### Bounded indexed policy replay and literal native oracle

The four-run policy study now indexes each validated observation stream once per result identity and performs prefix and slot lookups with binary search. No repeated full observation indexing on each seek. The focused V8 adapter passed 10 test bodies / 106617 assertions including all 4097 clocks across four 8192-event recordings. Added independent literal Rust policy fixture distinguishing LRU/FIFO victim selection, hit totals, RAM traffic and pending dirty data, with both write policies. Native fixture and Playwright acceptance await the single combined exact-head qualification; no performance measurement or native pass claimed.

Final parameter boundary: comparison config objects contain only ways/replacement/policy (not whole observation arrays). Isolated V8: 11 test bodies / 106626 assertions. The exact browser fixture's mocked IPC function accepted all 16 combinations of geometry, replacement and write policy, and comparison rows contain no trace arrays. Fixture compatibility only, not a browser or native execution. #700 was retargeted to develop; the initial edited event showed two workflows queued, so the final synchronized candidate requires all applicable checks rather than relying on the earlier partial run.


## 2026-12-13 — classroom source replacement consent

RTL, Assembly-to-RTL, and Computer treat a nonempty source as a draft even when it contains only spacing or line breaks. Loading a different file or example requires the existing confirmation in all three editors; the Home legacy-project route uses the same policy for its two source types. A truly empty editor still opens a file directly. Keeping the draft leaves it available for byte-exact Save Source. This does not make whitespace convertible or change program execution, recovery storage, file formats, or release scope.

## 2026-12-14 — keyboard recovery after report and checkpoint transfers

Forward baseline `9c503cc98de49c0892cddc818ac1a9ba1b96d773` (portable export-name fix #749). Audited the saved CPU checkpoint and machine-word report actions against the existing source-save focus contract. The previous compiled workbench lost keyboard focus after a cancelled checkpoint source save and a deferred audit copy. Both report directions and the checkpoint now retain or return focus without overwriting an intentional keyboard move, reopening a preview, or changing exported bytes. See [the source recovery contract](GEN2_SOURCE_RECOVERY_COPY.md).

Focused TypeScript/Vite and 14 test bodies passed, including installed-bridge simulations in Chromium in both languages and desktop/mobile checkpoint sizing, corrupted input rejection, unchanged source/report payload, stale preview and audit cases, and exact audit formats. The native bridge was simulated; Windows installer and refreshed exact forward CI remain separate gates. Graphify indexed main `a2b6e4f`; `HomePanel` and `saveExportFile` were located, newer report/preview nodes were absent and checked directly in the forward tree. Public Stable/Beta and authenticated update policy were unchanged.

## 2026-12-14 — bounded execution report inspection

After #750, forward baseline `0f31078ff9adf7c7d1860fa66ce94aab5d4abc36`.
The Basic Computer's execution report uses an indexed historical preview and
64-row memory pages without changing the report serialization path or the
native trace. Keyboard Save As ownership and stale report status are covered
in both languages. See [the trace report milestone](GEN2_TRACE_REPORT_MILESTONE.md).
The frozen installers, Stable/Beta asset lists, and update policy are unchanged.
