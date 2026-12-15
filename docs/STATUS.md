## 2026-12-15 — direct saved projects to the Home opener

The RTL, reverse Assembly and Computer source pickers now distinguish a valid Home-only Mano project from a malformed source file. Home's existing loader must validate the original .mano bytes before either language suggests switching workspaces. No file is moved or opened automatically; drafts, source limits and the existing circuit and wrong-source diagnostics are unchanged.

## 2026-12-15 — restore keyboard focus after translation

Forward and reverse Translate restore focus after a delayed native reply only while the original button still owns it. Editing, navigating, or choosing another control invalidates that ownership; editor shortcuts leave focus in the editor. Existing native disabled states, Save As behavior, translations and export bytes are unchanged.

## 2026-12-15 — lower the cost of reopening the plain RTL editor

The previous compiled app ignored a saved Plain choice and started the professional editor. The fixed path skips the roughly 4 MB uncompressed Monaco JavaScript chunk until explicitly requested, while keeping source bytes, selection, focus and explicit conversion controls. Bilingual browser regressions cover reload, demand loading, Unicode and BOM, selection transfer, storage refusal and the existing Undo behavior. This is measured chunk avoidance, not a claim about milliseconds or Windows startup. Exact-head packaging and release decisions are separate.

## 2026-12-15 — keep origin navigation focus at the ends

The compiled Workbench previously dropped keyboard focus on reaching the last instruction. Source and output origin paging now keep the same control focused at either boundary, expose its unavailable state without processing another activation, and announce the current position. Both translator directions share the same behavior and the native map, output and file bytes are unchanged. See [the origin explorer notes](GEN2_TRANSLATION_ORIGINS.md#keyboard-continuity-at-navigation-boundaries); full exact-head browser and installed Windows evidence must be verified before merge. No public release change.

## 2026-12-14 — keep keyboard focus after Academy project saves

Architecture, Microprogram and CPU/DMA project exports now reuse the workbench focus guard. An asynchronous native Save As result restores focus only if the initiating button owned it and the same lab is still mounted; cancellation and errors preserve the editable project. Each Save button references its own result message. Browser downloads, save payloads, engines and replacement confirmation are unchanged. The old compiled workbench lost focus to the document body in all three bilingual lab paths. See the pull request for exact build, browser and Windows evidence. Browser fixtures do not establish native focus or offline installer acceptance.

## 2026-12-14 — Circuit Lab keyboard continuity for project files

The Circuit Lab recovers keyboard focus when its pending-read Cancel button disappears, without stealing focus from a newer target. The picker now references the result; Escape from Cancel keeps the diagram intact. An edited diagram still asks before replacement and initially focuses Keep circuit. Native project export reuses the existing focus ownership guard so settlement restores an orphaned keyboard action only while it is still active. Save stays a snapshot; an earlier completion cannot mark a newer edit saved. The existing behavior across uncancelled workspace navigation and the on-disk format are unchanged. Both missing-focus failures were reproduced in the compiled base through delayed file/IPC fixtures. See the pull request for candidate browser and Windows checks; fixture focus tests do not prove native Save As focus or release readiness.

## 2026-12-14 — keep classroom clipboard actions in order

Forward and reverse translation, guided lab listings, machine-word audit reports, and the manual download address now share one in-flight clipboard write per app window. Replacing a result, changing workspaces, or closing a dialog does not release a still-pending write. A second action stays keyboard-focusable where appropriate, explains the wait in English or Persian, and requires a fresh explicit activation after settlement. No automatic retry, clipboard read, external request, or change to export content. A compiled-browser regression reproduced the unlocked replacement on the previous tree; the new tests exercise source replacement, direction changes, reports and a closed download dialog through a controlled asynchronous clipboard boundary. Check the pull request for exact integration evidence. Public Stable/Beta downloads, signing and updater policy are unchanged.

## 2026-12-14 — exact build identification in About

The bilingual About dialog shows the copyable canonical build version and the explicit Preview, Beta, or Stable build channel. The version is isolated left-to-right even in Persian. The frontend build rejects mismatched Tauri, Cargo and locked app version metadata; it never consults an update feed. Hosted installed smoke compares the About fields with the actual native package report. This is diagnostic information, not publisher authentication, signed updater trust, or release approval.

## 2026-12-14 — exact saved CPU word navigation

The read-only Qt CPU checkpoint identifies the inspected address and its original word, even when the word is a sparse zero. Saved PC/breakpoint navigation is numeric, bounded and separate from the live CPU. Invalid or unsubmitted address input cannot remove the selection. Bilingual browser regressions use the actual saved Qt fixture plus unordered and empty breakpoint sets; they also retain exact source recovery, draft preservation and offline isolation. The installed smoke adds a native-hosted check on the same saved bytes. Local TypeScript, Vite, the focused Chromium scenarios and smoke script syntax passed; exact hosted browser and installed Windows qualification are separate gates. No format, engine, dependency, release or installer policy changed.

## 2026-12-14 — Assembly-to-RTL output fidelity and recovery

The bilingual reverse editor identifies when the new listing leaves operand addresses in comments, distinct from inherited warnings. Explicit Addressed and Full Program retries use the original Assembly, preserve the prior output/format until a valid reply, and keep copied/saved warning bytes identical. See the [verification scope](GEN2_FULL_PROGRAM_RTL.md#recover-a-complete-result-from-the-current-assembly). No change to RTL semantics or downloaded releases.

## 2026-12-13 — explicit cancellation of a pending Circuit Lab import

Circuit Lab now offers a bilingual Cancel import action while reading or evaluating a selected file. Cancellation restores focus to Open, preserves the current diagram and dismisses late results, then allows a fresh import. An import still completes in the background if the user switches workspaces without cancelling; it must not redirect or change work in the foreground. Preserve the existing exact browser test for that behavior, ordinary errors, confirmation and Undo. The earlier automatic navigation cancellation candidate conflicted with this regression and is superseded. The new browser case covers cancellation after returning to the lab, delayed valid and invalid files, and simulated desktop evaluation; IPC fixture evidence is not an installed Windows run. Graphify main `a2b6e4f` Workbench symbol and exact forward source consulted. No release changes.

## 2026-12-13 — completed memory trace literacy implementation (qualification pending)

The memory milestone now includes exact bit partitions, prefix rates, direct step seeking, native snapshot change summaries, bounded paging inputs, malformed unused RAM row rejection and keyboard-accessible tables. Five focused presentation test bodies passed 19,496 assertions in an isolated JavaScript adapter (not full Node/browser/Windows CI). Integrated startup repair retains the original no-inert assertion and adds modal detachment/focus conditions. All related changes are grouped with the #694 product integration for comprehensive qualification. Graphify 23ac478 main index consulted; no release or native trust changes.

## 2026-12-13 — owner continuation directive and next integrated milestone

Owner rule #696 merged on main at a2b6e4f: sustain meaningful execution on every continuation and record concrete outcomes and blockers. Carry the rule to this forward milestone without overwriting branch-specific policy. #695 archive-preflight review passed general regression and merged at bab7979; no real archive read or release approval. #694 exact browser run 49083143693 failed one startup assertion (inert still true). The native readiness script now waits for actual modal detachment, unlocked workspace and restored opener focus. Preserve the original test and extend its assertions. Combine with the memory trace literacy milestone (cache/paging exact bit fields, rates and replay), then qualify the complete tree. No native updater permission, frozen candidate or public release changes.

## 2026-12-13 — integrated forward product checkpoint (pre-qualification)

Polling UX #688 passed all four exact-head workflows and merged at 26cafe2. Preserve module draft replacement #691 (b1874c58), safe annotated translation copy #692 (a6f89dc), and Update Center validation/interaction #693 plus fb1df10. Shared browser/CSS/status changes reconciled against their common base; all 15 remaining changed source/test/document blobs copied without modification. Original PR histories and evidence remain intact. Graphify 23ac478 main-only consulted; actual forward sources remain authoritative. This complete integration tree is not yet a qualified build; require applicable exact integrated checks and unchanged base before merge. No frozen release or native update trust gate changed.

## 2026-12-13 — polling compact-layout regression repair

Browser run 49080119595 rejected horizontal overflow at 390px. Bounded the disclosure content grid and nested cards, improved compact register layout, preserved a keyboard-scrollable history and expanded geometry/feedback checks without removing existing semantic assertions. General/Portable passed on the prior head; fresh integrated qualification pending. Graphify 23ac478 main-only consulted; exact forward CSS, component and failed test logs inspected. No public release changes.

## 2026-12-13 — polling visual and interaction quality package

Scoped native polling lesson dashboard, observed selected-clock registers, accessible prediction choices, compact feedback history, stronger Academy entry hierarchy, and memoized reference comparison. No new runtime or external dependencies, no simulated values, no claimed timing gains. Bilingual compact-layout and trace-display regression authored; stacked on #686 to preserve in-flight qualification. Full browser/native gates pending. Graphify main 7dc0264 and actual forward source consulted.

## 2026-12-13 — safe bilingual translation copy

Both converters expose a shared explicit clipboard action on validated output. Forward copy uses the same annotated payload as Save As, preserving guided and inherited round-trip warnings (including beyond the file export limit); reverse copy uses the same RTL payload as Save As. Clipboard denial/unavailability offers the exact payload for manual selection, not raw unannotated instructions. Pending source replacements and saves block copying; stale completions do not claim a new draft was copied. New bilingual browser tests cover exact payloads, guided/round-trip comments, clipboard denial and stale completion. No native clipboard permission, dependency or engine change. Graphify 23ac478 main-only consulted; exact forward code inspected. Full qualification pending.

## 2026-12-13 — polling prediction, execution and feedback milestone

Eight optional bilingual checkpoint predictions now accompany the native I/O lesson. Answers reveal only after matching actual observed checkpoints; no extra native calls or second simulator, no score on divergent trace, and session-local reset. Consolidated with Academy navigation and safe replay; focused literal key comparison performed, unit and bilingual browser tests authored, full exact-head qualification pending. Graphify 7dc0264 main-only and exact forward source consulted. No frozen release changes.

## 2026-12-13 — academy-to-native polling navigation

Direct guided and challenge entry points from Academy I/O and chapter 11, presentation-only navigation with no automatic source/session replacement, keyboard-safe cancellation focus, checkpoint progress and return-to-live-edge navigation. The existing bilingual browser regression verifies all 26 actions plus cross-workspace session retention and captures actual lesson panels using literal IPC fixtures. No second simulator or frozen release changes. Stacked on qualified polling milestone; fresh combined qualification pending. Graphify 7dc0264 main-only consulted.

## 2026-12-13 — polling milestone exact-head qualification passed

Exact development head `8569999446feea62d5475125d485613ffcab8158` passed all eight checks: Linux/Windows general tests, Linux/Windows Rust core, RTL cross-engine parity, React/browser regression, Windows Portable preview and Windows NSIS package with installed WebView smoke. The browser suite passed 207 tests with zero failures, including the bilingual 26-action polling route. The installed package smoke verified the embedded and installed executable hashes, 190 Rust packages and 337 bundled license/notice files, real WebView startup, repeated ASM/RTL/.mano export, RTL-first flow, registered-install identity, draft-preserving RTL handoff and clean uninstall. [General tests](https://github.com/mohammadrezamie/mano-studio/actions/runs/49075963009) · [Rust core](https://github.com/mohammadrezamie/mano-studio/actions/runs/49075963017) · [RTL parity](https://github.com/mohammadrezamie/mano-studio/actions/runs/49075963008) · [Browser](https://github.com/mohammadrezamie/mano-studio/actions/runs/49075963003) · [Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/49075963019) · [Windows install smoke](https://github.com/mohammadrezamie/mano-studio/actions/runs/49075963035). This is a qualified development milestone, not a public release or Stable/Beta promotion. Graphify index `78db0e9` is main-only and predates the milestone; exact branch source and CI are the current evidence.

## 2026-12-13 — consolidated polling learning milestone

The guided 26-checkpoint ISZ polling lesson and independent two-byte backpressure exercise now share one bilingual panel, source replacement confirmation and existing native live controls. The free experiment loads a distinct original program and never claims the fixed guided comparison. Both native matrices are retained: 257 byte pairs for the counter program and 1,024 configurations for the drain-loop program, each original and RTL-rebuilt. Full native/React qualification pending. Graphify 78db0e9 main-only consulted; exact stacked branch sources reviewed.

## 2026-12-13 — interactive Basic Computer polling lesson

A bilingual native-session guide loads an original two-byte polling program only after existing source replacement confirmation. Learners explicitly execute instruction boundaries and device actions, with 26 literal checkpoints across 97 clocks and five non-clock device events. Reference comparison rejects changed image, wrong device event, wrong memory write and divergent outcomes. Shared fixture connects JS observation checks and the native RTL/Assembly round-trip test across the byte domain. No duplicate CPU or automatic device action. Focused JS checks performed; integrated native and browser qualification pending. Graphify 92ff61d main-only consulted, exact forward debugger/core inspected.

## 2026-12-13 — native lesson trace feedback

The exact original lesson graph and edge count now identify a reference trace; native recorded output is compared with literal checkpoints. Shows matched/different values and jumps to each observed edge, with no second simulation or grade. Any changed topology, input or edge count is not labeled as an original lesson. Existing native response validation and invalidation remain authoritative. Focused mutation checks and bilingual browser regression added. Integrated qualification pending. Graphify 92ff61d main-only consulted; exact forward architecture and lesson sources inspected.

## 2026-12-13 — six guided native module recipes

Bilingual original lesson catalog with accumulator/memory, mux/register, ALU carry and zero, counter/decoder, shift register, and RAM write/read. Editable recipes load into the independent authoring history, not the active graph; answers are explicitly for original lesson inputs. Shared exact flattened graph fixture binds JS compiler and native Rust tests with 24 literal checkpoints. No new runtime or simulator. Focused graph checks executed; integrated native/browser gates pending. Graphify 25a8c28 main-only consulted and exact forward source reviewed.

## 2026-12-13 — portable incomplete module authoring

Explicit save/open of a separate canonical `.mano` authoring envelope, including incomplete numeric edits and invalid wires. Native Save As uses the existing atomic project export with the parent architecture lock; browser fallback is a download. Opening a bounded fatal-UTF8 file requires local replacement confirmation and is reversible, never applied or simulated implicitly. Runnable architecture files are rejected by the draft importer. New codec/browser tests authored; full installed qualification pending.

## 2026-12-13 — independent local module draft recovery

The module authoring draft now survives navigation and reload within the same tab/session, even with missing numeric values or temporarily invalid connections. A bounded canonical recovery codec rejects malformed or oversized data and never applies it to the active graph. Undo history is intentionally not persisted. Storage failures are visible; explicit apply/save remains necessary for durable projects. Focused codec and bilingual reload tests added; integrated qualification pending. Graphify 27b64ac main-only consulted; exact forward composer and recovery source reviewed.

## 2026-12-13 — visual module map and local transaction recovery

The custom module composer now renders an inspectable module-level connection map, shows invalid wires and precise missing inputs, and has independent bounded undo/redo for local edits (including clearing or loading examples). Module-level map never executes or changes the active graph; existing native graph confirmation remains the only apply path. Keyboard activation locates the corresponding editor and local shortcuts do not undo the active project. Focused diagnostics and browser checks authored; full qualification pending.

## 2026-12-13 — complete native word-module catalog and identity editing

Expand the local composer from five to seventeen types: twelve additional exact native primitive wrappers with explicit typed ports, rename with incident wire preservation, duplicate without implicit drivers, retain positions of surviving expanded nodes, bilingual controls and independent port/order regression tests. No new native execution engine, no release change. Full integrated qualification remains pending.

## 2026-12-13 — custom typed module composer (stacked forward work)

A local bilingual module editor can create and remove typed catalog instances, edit parameters and edge count, connect only matching free inputs, inspect ports, disconnect and review a complete compiled project before replacing the active graph. Uses the existing module compiler, cycle diagnostic and architecture history/save/recovery path. No second simulator; no arbitrary nested user-defined modules. Focused helper and bilingual browser regressions added; full integrated qualification pending. Graphify main-only index 5ba5a91 consulted and exact stacked source reviewed. No release changes.

## 2026-12-13 — recover exact Assembly from legacy CPU checkpoints

[Recover a separate Assembly copy](GEN2_LEGACY_CPU_CHECKPOINT.md#recover-an-assembly-source-copy) directly from a validated Qt CPU snapshot. Export preserves the stored text without restoring or executing the snapshot, replacing drafts, changing the original, or publishing new binaries. Native dialog and package qualification are separate from browser and IPC-boundary tests.

## Gen 2 compatibility with portable logic exercises

Home's **Open saved project** can inspect the original Gen 1 `mano-exercise` v1 JSON files: Karnaugh maps retain their stored minterms, don't-care cells and SOP/POS form; finite-state designs retain their exact Moore/Mealy model, flip-flop choice and transition/output table. The same read-only previews are used for their corresponding Qt `.mano` files. The portable codec keeps the 32 KiB limit including a UTF-8 BOM, rejects duplicate keys, non-integer numeric spellings and invalid values, and does not change any workbench draft or the previous valid preview on rejection. Circuit Lab still accepts circuits only. Exercise editing/export and public downloads are unchanged.

## Gen 2 exact wider-gate circuit migration

- [Open, create and round-trip three- and four-input combinational gates](GEN2_WIDE_GATE_MIGRATION.md) without approximation. The original two-input projects retain their existing contract, and unsupported Gen 1 layouts and project kinds remain unsupported. Public downloads and release gates are unchanged.

## 2026-12-09 — save editable RTL/Assembly source independently

- Add an explicit bilingual source Save As action to both conversion directions, using the existing native atomic file API and safe suggested filenames. Preserve the exact source text even if conversion is impossible; no automatic newline, no output substitution, no current draft replacement. Browser preview may save plain text locally without pretending to translate. Disable during pending replacement, import, conversion or save; suppress stale completion after edits. Browser fixture test covers invalid draft, exact IPC payloads, cancellation, stale status and disabled controls. Fresh exact-head browser/native tests pending. No public release change.

## 2026-12-09 — disclose unavailable source-draft recovery

The Gen 2 RTL, Assembly and Basic Computer editors now disclose when this tab cannot keep its source recovery copy, including drafts above the 1 MiB UTF-8 limit and browser storage failures. The notice clears after a successful checkpoint. The current text remains editable and is never truncated; this is not a native Save As operation or a change to public downloads.

## 2026-12-08 — locate malformed execution groups in RTL traces

For rejected timed and untimed traces, keep the specific existing diagnostic when possible. Otherwise, when a known memory-instruction execution prefix matches exactly, report the first divergent group rather than the earlier correct group. The result remains a rejection; accepted syntax, instruction mappings, and public downloads are unchanged.

## 2026-12-08 — make the hosted workbench check reproducible

The Gen 2 browser gate pins Ubuntu 24.04 and allows 18 minutes for dependency setup plus the full workbench suite. On an earlier Ubuntu 26.04 run, browser dependencies took about 11 minutes, so the 12-minute job limit cancelled the suite after 16 passing tests. The retry completed all 74 tests. Pinning the image keeps operating-system upgrades explicit; the larger timeout leaves room for transient setup delays. The locked browser dependencies, test commands, evidence uploads, and Beta-only scope are unchanged.

## 2026-12-08 — locate unresolved Assembly operands before running

The forward workbench identifies actual `X` operands in the native Assembly listing. Its bilingual notice is associated with output and export, and a keyboard-accessible action selects the first placeholder in the read-only listing. A draft can still be exported verbatim; the assembler still requires a real effective address, and nothing infers or inserts an address. The notice clears with an edited source or a result containing only exact operands.

## 2026-12-08 — keep the current RTL document during repeated transfers

Sending identical reverse output in automatic mode leaves the translated output and file name intact and dismisses any older, unconfirmed replacement. An explicit mode-only switch for the same source invalidates the old translation without dropping its imported filename. Browser regression covers both paths; the installed Windows smoke also checks that a repeated transfer cancels an older example prompt without writing a file. No engine, release, or download change.

## 2026-12-08 — reconcile shared parenthesized skip action

- Carry #472's exact single-action normalization and regression cases onto current Beta after #482. Preserve all intervening changes. Original five CI workflows passed; fresh combined-tree qualification required before merge. No release change.

## 2026-12-08 — Windows source import size accounting

- The RTL translator, reverse translator, and Basic Computer now allow explicitly marked UTF-16 source files to use more bytes on disk than in the editor. The normalized text still has the same 1 MiB UTF-8 limit, plain UTF-8 retains its existing file limit, and Qt JSON is unchanged. Oversized files do not replace drafts.
- The workbench regression checks both byte orders and passes the untruncated source through all three workspace commands. Native Windows CI is required on the exact candidate; no public download changes.

## 2026-12-07 — compact ISZ equality order

- Extend the existing direct and indirect compact ISZ templates to accept literal-first zero equality, matching the already supported register predicate convention. Keep canonical reverse output unchanged and require every repeated address to resolve identically. No change to timed execution or other predicates.
- Regression adds eight valid source variants across three entry points, three mismatched-address cases and five unsafe predicate/transfer cases. Fresh exact-head Rust CI required; not executed locally. No public release or updater change.

## 2026-12-06 — forward Beta RTL baseline reconciliation

Public Gen 2 Stable v1.0.0 is the release baseline. This change imports its independently tested RTL numeric-radix, instruction-selector, parallel-timing and guided runtime implementation and regression tests into the forward development branch. Compared both trees against common ancestor cca97018214271aa4c91696e4e1e953c40420292; all 8 imported core paths are non-conflicting. The forward branch's independent assembly line-ending and reverse-engine improvements are retained byte-for-byte. This is a core-only integration step; native export/workbench reconciliation, Beta packaging/version identity and release qualification are still separate. No public binary changed. Run fresh independent parity, core and full regression gates on this combined tree.

## 2026-12-06 — keyboard-safe CPU example replacement

The Basic Computer example prompt focuses Keep draft in English and Persian. Escape or Keep preserves the Assembly draft and the selected trace frame; confirming explicitly replaces the draft and clears its trace. Switching away does not give the pending prompt focus until the CPU workspace is shown again. The browser regression uses an IPC trace fixture; no simulator semantics or release downloads changed.

## 2026-12-06 — owner-approved minimal IC/M identity

The owner selected a simple integrated-circuit silhouette with one M, replacing the former detailed ALU mark. The vector has twelve symmetric pins, a navy/steel palette and no decorative circuit traces, orbit or text dependencies. The workbench SVG, generated Windows ICO and deterministic NSIS header/sidebar use the same geometric identity. Brand tests verify exact SVG equality, raster color samples, repeatable BMPs and rejection of stale SVG. No new runtime dependency or release asset mutation; public v1.0.0 keeps its historical branding. New artwork is for the next qualified Gen 2 build.

## Reverse conversion program-content notices, 5 December 2026

- The Rust reverse converter now reports layout omission separately from the count of omitted data words. The desktop workbench shows only the applicable warning; a contiguous symbolic program with no data words is not described as an incomplete instruction listing. Named operands still resolve to numeric addresses. The output is not an edit of the source file, and the existing export/microoperation semantics are unchanged.

---

## RTL and Assembly file byte-order markers, 5 December 2026

- Both source file pickers retain markers during UTF-8 decoding, then reject a repeated initial marker before it can create a replacement prompt or be hidden from the Rust engine. A single outer marker still works for plain text and Qt JSON envelopes. Malformed files preserve the current source, output and export availability; code-level diagnostics remain in the Rust engine.

---

## Qt project migration guidance, 5 December 2026

- The Gen 2 circuit file picker distinguishes incompatible Qt projects from malformed files. It directs valid legacy RTL and Assembly files to their own workspaces and unsupported Qt circuit or simulation projects to the Qt edition. Rejection never changes the open circuit or rewrites the selected file. Compatible Qt circuits still open normally.
- The bilingual browser regression uses an actual Qt-exported enabled-low decoder and full adder, valid legacy source files, unsupported simulation data, and malformed envelopes. No additional import format or release approval.

---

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

## 2 December 2026 — current Gen 2 checkpoint

- PR #280 (Unslop skill) and #282 (Rust Gen 2 / Python academic contract) merged. PR #277 (deterministic Mano NSIS artwork) merged; duplicate #275 closed.
- PR #276: latest exact head has passing full Tests and React workbench; Windows packaging is still running. Reduced-motion setting was restored after the browser test caught its omission.
- PR #281: current integrated Windows packaging is still running. Its pre-rebase run verified 3-day installer and 14-day evidence retention.
- Native Save As remains blocked by #273's atomic-write requirement; #266 is divergent/dirty and #274 only tests the legacy Blob download path.

## Gen 2 engine contract clarification — 2 December 2026

Clarified the older conflicting Python-only wording: the root `rtl_translator.py` remains the instructor-facing, self-contained Python academic deliverable; Gen 2 product development may use the owner-approved Rust/Tauri engine. The UI must not fork translation semantics; Python/Rust behavior is guarded by independent parity and regression tests. Documentation/agent-guidance only; no runtime changes.

## 2 December 2026 integration checkpoint

- PR #280 (pinned Unslop agent skill) is merged; PR #277 (deterministic NSIS circuit/ALU artwork) is merged as `30528464e0895085b09031dfa6b96f67e41f7e30`; duplicate PR #275 is closed.
- PR #276's exact head has passing React workbench and full test runs; Windows packaging remains in progress. Active color-motion and disabled-motion screenshots are separate and have been visually reviewed.
- PR #281 reduces the 303 MB offline NSIS setup artifact retention to 3 days and small evidence retention to 14 days; exact-head Windows packaging is still in progress.
- Native Save As is not integrated. Issue #273 records the required atomic-write fix; PR #266 is divergent/dirty, and PR #274 only validates the legacy WebView Blob-download path.

## Supplemental agent quality skill — 2 December 2026

Added the MIT-licensed `nattergabriel/unslop` agent skill under `.agents/skills/unslop/`, pinned to upstream commit `d3af98136e7d48dbaf0e14b69bd966f06c8f07c1`. The complete router and seven reference files are included with the upstream license, provenance and a Mano-specific adaptation. It complements, rather than replaces, `.agents/skills/mano-quality`. The adaptation protects RTL/Assembly terminology, existing architecture, security checks, the standalone classroom translator, bilingual UI and the selected Mano visual identity. No runtime source, dependency, installer content or release artifact changes. Documentation/agent-guidance only; no Actions run was dispatched. PR #280 merged as `c60e22cd0b59d550c4c4763c7b125245a5a67543` into `develop/nextgen-v2`.

## Gen 2 assembly grammar consistency — 2026-12-01

Unify the comment grammar for the numeric encoder, symbolic assembler and reverse converter: #, /, // and ; are comments in assembly (not RTL operators). Reverse numeric conversion now uses the same encoder directly without a second preprocessing pass. Add independent literal cross-path checks for BOM/CRLF, comments containing fake directives, unresolved operands and source-line diagnostics, plus nonmonotonic ORG/source-order and data omission checks. No change to instruction opcodes or RTL syntax; fresh CI required. Stacked on #253 without changing its in-flight tested head.

## Gen 2 bidirectional draft safety — 2026-12-01

Both conversion directions now request confirmation before replacing a nonempty differing draft with the toolbar example. Forward conversion and export are blocked during replacement prompts; reverse transfer invalidates competing pending operations. Browser and native smoke regressions cover cancel/confirm; fresh CI is required. Native physical disk save remains unverified.

## Address-preserving reverse conversion checkpoint — 1 December 2026

#253 initial head `1949a1cfa11315985165dc6f09c87463e5e5d68a`: parity 46686174820, browser 46686174691 and general 46686174739 passed. Rust 46686175087 and Windows 46686174838 failed the same erroneous undefined-label test: A is a valid hex literal if undeclared. All 57,344 compact round trips and other four reverse tests passed. Corrected the oracle, added explicit `#@mano-word` validated timed mode with another 57,344 exact round trips and native contradiction tests. Latest head must pass fresh CI. The previous #251 artifact remains the last all-gates-passing engineering preview; no official replacement.

## Bidirectional conversion checkpoint — 1 December 2026

#251 exact head `d73d3449d9ff49c3a4e3a0f8ad65c889f2ebf0d3` passed all five workflows and merged `dd0f502f6d3ef4ec9e6792fff054870a47f754fe`. [Verified unsigned Windows engineering preview](https://github.com/mohammadrezamie/mano-studio/actions/runs/46683515929/artifacts/15508380570), SHA-256 `9e1347a8e72aeb2e4d9266f6fd485790c154bda765ec1d9a2ddc227a456b7ed8`. Owner adds mandatory reverse Assembly-to-RTL conversion; new development slice implements four canonical modes, numeric/symbolic source, data omission count, exact compact operand round-trip, safe transfer and RTL file import/export. New 57,344 exact memory-word round trips and all 32 forms in four modes await fresh CI. No public promotion; physical save, locale audit, curriculum and release gates remain.

## Current implementation checkpoint — 1 December 2026

#251 previous head `d64158cb704e1bfb07665d079ea0bb8d1433fe69`: Windows installed smoke 46675648691, Rust 46675648687, general 46675648716 and parity 46675648605 succeeded; browser 46675648874 failed a symbol insertion caret race. Current changes restore the caret synchronously, test Monaco replacement and undo, and implement unsigned power-of-two division/remainder with explicit effect notes and independent exhaustive checks. Fresh exact CI required. Next: resolve remaining tests, verify physical native file operations, advance locale separation and lesson coverage; no public replacement yet. See [current product plan](GEN2_PRODUCT_PLAN.md).

## Gen 2 RTL example search

The RTL example library finds the same teaching text when queried with ordinary keyboard assignment arrows, ASCII prime, punctuation spacing, Persian or Arabic-Indic digits, and common Persian keyboard spelling variants. Search does not rewrite the example to be loaded or change the translator grammar.

## Latest owner-directed checkpoint — 1 December 2026

See [current product plan](GEN2_PRODUCT_PLAN.md) for the authoritative scope, evidence, RTL UX, curriculum, localization, credits and release gates. The previous Python retention mandate is superseded. Current development branch implements RTL symbol pad/file confirmation/annotated guided export, first learning practice, About and startup changes; exact fresh CI pending. Earlier checkpoints below are historical.

## Gen 2 RTL editor keyboard navigation

The Gen 2 RTL editor lets Tab and Shift+Tab reach neighboring workbench controls in English and Persian. Monaco's separate indentation commands and the plain-text fallback remain available. Keyboard activation of the symbol pad retains focus in both editors while advancing the insertion caret. Pointer replacement and Monaco undo are unchanged. Native WebView keyboard and assistive-technology acceptance remain separate.


## Current checkpoint — 30 November 2026 (instructor review and foundation reset)

## Current product direction — professional public project and Gen 2

Owner decision, 30 November 2026: public-facing documentation addresses ordinary engineering users, not classroom delivery; the course origin is acknowledged only as context. Team attribution is canonical in [CONTRIBUTORS.md](../CONTRIBUTORS.md). Full original Mano curriculum is the goal, with separate Learn, Tools and Labs, real direct-manipulation experiments and a VS Code-inspired workbench.

Python is no longer mandatory for new development. Preserve current Stable/Beta source, standalone Persian-commented converter, verified download artifacts and independent maintenance/release gates. Evaluate a parallel Gen 2 (preferred Rust/Tauri 2/React/TypeScript/Monaco) on its own branch, not by overwriting current production. [Architecture and benchmark contract](NEXTGEN_ARCHITECTURE.md); [#179](https://github.com/mohammadrezamie/mano-studio/issues/179), then #172/#173/#174/#175. Do not claim the new application is implemented before evidence. [DOWNLOADS](DOWNLOADS.md) remains current; historic delivery notes are not the project's public identity. Runtime/Qt/security review #149 and native acceptance still apply.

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

## Current verified checkpoint — 30 November 2026

Main, Stable and Beta decoder/diagnostic changes are merged. Current independently tested PR sources and download evidence: [CLASSROOM_HANDOFF.md](CLASSROOM_HANDOFF.md) and [CONTINUE.md](CONTINUE.md). Stable #148: 2,097 tests per OS; Beta #159: 2,673 per OS; both exact candidate packaging workflows successful. Main's Persian technical comments are newer than the tested package sources. The earlier checkpoint below is historical, not the current download recommendation.

Follow-up: CLI now rejects empty exports while retaining the existing `translate()` behavior. Added isolated real-file fixture and alias regression tests; exact new CI results pending. No runtime approval, physical Windows acceptance or public promotion is claimed.

## Latest verified classroom and all-track checkpoint — 30 November 2026

The Mano RTL-to-Assembly semantic engine is integrated on all three tracks. Main PR #145, Stable PR #146 and Beta PR #147 are merged. All three tracks use the exact same standalone translator blob `ca7ac135023e57645aad398078579db3cad46255`.

| Track | Merge commit | Targeted RTL tests | Full Windows tests | Full Ubuntu tests |
|---|---|---:|---:|---:|
| Main (#145) | `61afbb42672cf0fd53fa9d7c48f4926ce7940d1a` | 359 | 1,641 | 1,641 |
| Stable (#146) | `17ab5b1b572c018f4f86c08cfaeeb97080538862` | 326 | 2,064 | 2,064 |
| Beta (#147) | `705802580ab30792e158b2f50642ff3f8369af0d` | Included | 2,636 | 2,636 |

Exact validation:
- Main tests [46379512697](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512697); Windows Setup/Portable build and install/offline smoke/uninstall [46379512694](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512694).
- Stable tests [46381039848](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039848); Windows x64 candidate [46381039761](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761).
- Beta full verification and Windows candidate [46381055470](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055470); generic Windows development installer [46381055418](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055418).

Recommended classroom review candidate: Stable 1.0.1 Setup [artifact 15359130039](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761/artifacts/15359130039), EXE SHA-256 `51fa5b04a8d64402843dc092f75bc99f0a186cc72320c8a8ecb5d31524d66be4`; Portable [artifact 15358651887](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761/artifacts/15358651887). This is an internal unsigned CI candidate, not a public release. Its manifest says native acceptance and license review are incomplete.

The engine covers all 25 Mano instruction families, D0-D7 decoder qualifiers, D7 I' register-reference, D7 I I/O, D7' I indirect pointer fetch, direct/indirect addressing, exact timing and SC termination. Persian teaching notes are in `docs/RTL_TRANSLATOR_CLASSROOM_FA.md`; reproducible full fixture is `examples/textbook_decoder_qualified.rtl` with expected output `.asm`.

Release remains blocked pending exact runtime/security and Qt redistribution review in [issue #149](https://github.com/mohammadrezamie/mano-studio/issues/149), plus owner physical-Windows acceptance. The latest Stable candidate's runtime probe reports OpenSSL 3.0.16, while the earlier candidate referenced in #149 reported 3.5.9; reconcile exact binary provenance and the project's patch baseline before any public promotion. All candidates are Windows x64 only and unsigned. Do not claim 32-bit, macOS or Linux installer support.

## Historical checkpoint — 28–29 November 2026

- Both release tracks now remove the seven obsolete app-private TLS paths when replacing their earlier OpenSSL installers. Hosted Windows run 46222882143 passed settings and document preservation, executable identity, cleanup, launch, and uninstall for both corrected review packages. [Exact replacement evidence](WORKBENCH_RELEASE_EVIDENCE.md#installer-replacement-from-the-openssl-review-builds)

- Current Stable and Beta test packages are staged and post-build attested. The new Beta test installer uses native Windows TLS, verifies exact academic source and Qt notice bytes, and passes Windows packaging and installed checks. Both public releases remain private drafts while acceptance and dependency reviews continue. [Exact release evidence](WORKBENCH_RELEASE_EVIDENCE.md)

- Workbench full source regression passed on Windows and Ubuntu with 1,582 tests per platform. Both hosted Windows replacement profiles passed, with exact installer/executable verification and user settings/document retention. The aligned published Windows PySide6 wheel set at or above 6.12.1 was unavailable at the time of review. [Exact package and open gates](WORKBENCH_RELEASE_EVIDENCE.md)

- Stable classroom Workbench merged in [#106](https://github.com/mohammadrezamie/mano-studio/pull/106). The exact review package source is `d448863`. The reported 1,582 local tests, 163 focused Windows tests, Portable smoke, Setup installation, launch and uninstall apply to that revision. The public Stable draft still references an earlier source. [Classroom validation](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445)
- Beta 1.1.0-beta.1 remains a private draft. Its Windows remediation pilot is documented separately. Exact runtime selection, its security and redistribution review, and native Windows acceptance remain open. [Beta pilot](https://github.com/mohammadrezamie/mano-studio/actions/runs/46151649796)
- Stable 1.0.1 passed both operating system regressions and the Windows build. Beta 1.1.0-beta.2 includes merged onboarding and its exact-head verification was running at audit. [Stable run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46188706528) · [Beta run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46188707332)
- The [project delivery plan](PROJECT_DELIVERY_PLAN_FA.md) is the current map for classroom acceptance, public release, maintenance, Beta development, curriculum and the open issue/PR backlog.

## Historical 28 November checkpoint

## Four concurrent delivery lanes

The owner has explicitly authorized all four lanes to remain active: public Stable, public Beta, Stable maintenance updates, and forward Beta development. No public Stable or Beta release has been published; both release objects remain private review drafts.

| Lane | Current source / state | Exact verification checkpoint |
| --- | --- | --- |
| Stable 1.0.0 | Private draft 460598745; frozen source 926272ff0ebfa4731cfb0b00c149c7e12b4d5a56; notice PR #70 head 7fbd0c94 | Run 46110089096: Ubuntu full regression passed, 1,578 tests in 80.26s; Windows job queued; installer build follows both platforms |
| Beta 1.1.0-beta.1 | Private draft 460607136; frozen source 2dd55994d36f2596dd3d17ea54dd3c3e43829ae2; notice PR #71 head d95b3f49 | Run 46110092703: Ubuntu full regression running; Windows job queued; installer build follows both platforms |
| Stable 1.0.1 update | Branch maintenance/stable-next; latest head f7fcf04bd13bcc2dda712a554ef5d0718ec8f766 includes corrected version-specific tests | Run 46111029889 queued: full Windows/Ubuntu regression, then Windows Portable/Setup install/uninstall |
| Beta 1.1.0-beta.2 update | Branch develop/next-beta; product source 68425aa542fab4792f40d139d79ab77c7bac553d | Run 46110374115: Ubuntu in progress, Windows queued; integration run 46110374019 has Windows core passed, 7 jobs queued |

## Verified corrections

- Earlier PR #70/#71 general Tests and Windows installer jobs were skipped by branch filters. Notice-only green jobs did not constitute full application acceptance. Exact-head workflows were added to both release branches; do not count skipped checks as passes.
- Added separate full-verification workflows for Stable 1.0.1 and Beta 1.1.0-beta.2. The Beta candidate manifest had a real version-regex defect that rejected 1.1.0-beta.2; it now accepts semantic-version prereleases and tests reject an unmarked stable version.
- Stable 1.0.0 Ubuntu exact-head regression passed 1,578 tests in 80.26 seconds. Stable 1.0.1 first full run 46110206204 exposed three stale tests still hard-coded to 1.0.0 / rejected 1.0.1; the tests were corrected to assert 1.0.1 no-self-update, 1.0.2 future update, and allow 1.0.x patch versions. Fresh exact-head run 46111029889 is queued. No Windows pass is claimed yet.
- Qt source-relink pilot 46102540836 successfully built QtBase and modified QtSvg and verified the synthetic probe export. It used `-no-openssl`, did not match the exact vendor wheel build configuration, and explicitly did not approve redistribution; corresponding-source/legal review remains open (issue #55).
- The [OpenSSL advisory review](OPENSSL_ADVISORY_REVIEW.md) covers the 10, 17 and 24 November 2026 advisories. The bundled runtime is 3.5.9; upstream has scheduled 3.5.10 for 1 December 2026. Do not claim 3.5.10 is already published or present in current candidates.

## Remaining release gates

- Complete the matching Windows full regression and exact Portable/Setup build, offline smoke, installation, installed-payload comparison, uninstall, hashes and manifest for each lane.
- Verify official OpenSSL 3.5.10 release and artifact provenance after publication; rebuild and retest with the exact new runtime before public promotion.
- Complete Qt/PySide corresponding-source and relink obligations, module notices, independent security review, and the native Windows acceptance handoff. Hosted CI is not independent physical-machine acceptance.
- Do not promote OLD-REVIEW-ONLY or superseded pilot assets. Do not enable automatic in-app installation without trusted publisher identity and end-to-end upgrade acceptance.

## Academic contract

Keep root rtl_translator.py as one separate, downloadable, standard-library-only file. Preserve byte-identical source packaging; no UI, simulator or unrelated dependencies in the academic converter.

## Immediate next actions

1. Poll 46110089096 and 46110092703; inspect the Windows regression results and the subsequent candidate build jobs.
2. Inspect 46110206204 and 46110374115 for the two update lanes; verify the Beta version-regex tests pass.
3. Reconcile exact source SHA, build dependencies, Portable/Setup hashes, installed-payload report and candidate manifest before refreshing either private draft.
4. On/after 1 December, verify the official OpenSSL 3.5.10 publication and repeat the release gates on rebuilt bytes.
## Completed and verified history
- Standalone Python RTL translator and catalog cover 25 named instructions / 32 documented forms; prior Linux tests: 64 passed.
- Desktop preview: three input modes, Persian/English, Light/Dark/Night, persistent settings, file operations, diagnostics, source viewer, numbered editor and error highlights. Initial CI failed on missing libEGL (run 45388211041); fixed runtime dependencies, both platforms passed run 45388377303. Screenshot/test workflow 45388500498 succeeded before later changes.
- Mano Glass Qt/QPainter design and four-instruction animated educational demo are implemented on branch. Not native Apple refraction or general simulator. Global glass/reduced-motion preferences and manual-only update service implemented with tests; latest complete CI not yet verified. All core features offline, no global online mode, startup requests or telemetry.

## Current installer checkpoint
Added requirements-build.txt, installer/build.ps1, installer/mano-studio.iss, installer/collect_notices.py and installer/smoke.ps1. PyInstaller onedir includes readable rtl_translator.py, examples, docs and license; Inno Setup x64 per-user install, optional desktop shortcut and uninstaller. main.py --smoke-test checks real frozen UI translation, invalid-input rejection and bundled source/example. Windows Actions workflow builds and tests, installs, smoke-tests, uninstalls and uploads development installer plus SHA256 as a temporary artifact only; no public release or stable tag. Build result not yet confirmed. Installer unsigned; review third-party Qt redistribution obligations and pin verified build dependencies before public distribution.

## Next work
1. Inspect current Windows installer workflow and test logs; resolve failures and inspect actual screenshots.
2. Test on independent clean Windows machine (no Python), verify no network dependency, source viewer, install/uninstall and settings; refine visual polish, autocomplete and academic attribution as verified.
3. Class target: 2026-11-30 to 2026-12-06, explicitly marked 0.x beta only, subject to verification. Current version 0.3.0-dev. Issue #4 packaging, #2 UI, #10 comfort/update preferences remain open. Full simulator #3 and reverse #8 deferred if needed.

## Installer CI resumed
Merged current main history into the development branch at a749b03b99343c63e209992e14d7c811a977c719, preserving the development tree byte-for-byte (compare returned zero file changes). Added pull_request trigger for installer workflow and build dependency manifest, plus tests for real UTF-8 RTL-to-ASM file export, stale/error export protection, and Python network guard on ordinary tool usage. Installer workflow run 45390227664 and Tests run 45390227734 were in progress when last inspected (revision f07c6434671592f20452bd74fa3026447c0838ea; subsequent tests require newer run). Inspect Actions for latest results; no installer artifact verified yet. Keep PR #9 draft, no stable release. Do not edit main status separately unless essential to avoid repeated branch divergence.

## Latest checkpoint — feature development only
Owner explicitly deprioritized packaging, release and hands-on testing. Windows installer workflow now manual-dispatch only. Added mano_isa.py, assembler.py (two-pass, named 25 instructions, labels, ORG/END/DEC/HEX), simulator.py (instruction-level CPU and structured step events), ui/program_lab.py (actual user ASM, machine listing, registers/memory, run/step/pause/speed and I/O), toolbar integration and regression tests. These latest features have not been runtime verified in this turn. No release or installer requested. Next: improve live event-driven visual datapath, learning features and visual polish; add program lab integration tests. Read SIMULATOR.md. Interrupt timing is approximate; combined register-reference instructions unsupported. Keep independent original RTL translator. PR #9 remains draft; no release.

## Logic Lab checkpoint
Added logic_engine.py (15 circuits, shared netlists/evaluation/truth tables, 4-bit ripple adder), ui/logic_lab.py (auto-layout schematic, signal values, interactive inputs, truth-table selection, zoom/pan), grouped Labs menu, bilingual labels, tests/test_logic_engine.py and docs/LOGIC_LAB.md. New tests authored, execution and visual review not verified this turn. Original translator remains main classroom deliverable. No installation or release activity. Next: circuit canvas, sequential logic, actual program-event datapath, improved lab navigation and visual design.

## Gate symbol and translator usability checkpoint
Added ui/gate_symbols.py with seven original distinctive gate outlines and pin anchors, configurable 2–4 input AND/OR/NAND/NOR/XOR/XNOR (NOT fixed one), live logic diagram integration and preliminary orthogonal bypass routing/fanout junctions. Added tests for all arities and UI. Primary RTL editor gained searchable bilingual 25-instruction reference with address/direct-indirect selection, translated preview and insertion (Ctrl+Space); regression tests authored. Latest tests and visual review not executed this turn. Dense schematics require routing review; no transistor-level simulation, free wiring or physical IC pin numbering. Next: prioritize RTL grammar/diagnostics and editor usability; extend logic canvas/sequential and chapter-based learning incrementally. No installer or release activity. PR #9 remains active.

## UX consolidation checkpoint (latest)
Owner prioritizes integration, high visual quality, simple UX and live GitHub commit history. docs/UX_PLAN.md and issue #12 establish ordered milestones. Step 1 implemented: Computer replaces separate Live Lab and Program Lab, uses one assembler/CPU and a DatapathView of actual StepEvent; former fixed demo and tests retired, integration tests updated. Animation is optional, bounded and stops when hidden/paused. Step 2 started: File/Help menus, one primary Translate button, prominent Open RTL and Export ASM, disabled invalid/stale export, compact editor tools and contextual diagnostics. New code not yet runtime/visually verified this turn; conceptual datapath is not a clock-cycle bus trace. Next: unify builder/reference interactions, source mapping and examples, then visual system review. No new optional labs until primary flow is refined. No installer or release work. Continue draft PR #9.

## Incoming owner request — documented before implementation
Owner authorizes global web/GitHub research and appropriately licensed reuse; requires documentation updated first on every new instruction and continuously with completed work. Current plan: research established IDE patterns and Mano tools, then refine primary RTL flow through shared instruction picker/builder and source/output navigation. No new labs or release activity. Record references, licenses and limitations after implementation.

## Documentation-first research and RTL integration checkpoint
Owner instruction recorded in AGENTS.md, UX_PLAN.md and STATUS.md before code. Reviewed VS Code contextual navigation, Qt selector APIs, MIT Mano Simulator and GPLv3 Logisim-evolution; recorded URLs and license/reuse decisions in REFERENCES.md. No external source/assets imported. Step 2: integrated searchable instruction reference into existing builder, Ctrl+Space and Help open same panel, no-match and invalid-address guards, line-safe insert, retired separate dialog. Linked RTL/ASM cursor navigation using translator source line metadata, disabled when invalid/stale; added regression cases for search, insertion and mapping. New GUI changes not runtime/visually verified this turn. Next: offline examples and file workflow, visual system refinement and actual screenshot review; no additional labs or releases before primary flow refinement.

## Latest owner clarification — permanent academic boundary
Documentation must be current continuously, not merely before/after code. Owner requires actual RTL-to-ASM implementation in independent root rtl_translator.py for instructor source inspection and student defense; preserve for project lifetime. Optional modules may use justified technologies/licensed resources but must not introduce dependencies into translator. Current checkpoint: clarify contract, improve source comments/defense guide without changing translation behavior, add standalone regression check. No installer or release work.

## Academic contract implementation checkpoint
Updated AGENTS.md, UX_PLAN.md and PROJECT.md for continuous documentation and permanent standalone translator. Added bilingual source overview and explanatory comments to rtl_translator.py (no intentional executable logic changes). Added tests/test_translator_isolation.py for standard-library-only imports and isolated CLI with one copied file, including invalid-input preservation. Expanded Persian defense guide with seven code sections, examples, questions and study practice. Verified by reading current source that GUI Source viewer reads the actual file and future packaging includes it; no installer activity. New isolation tests authored, not executed in this turn; grammar remains provisional pending instructor examples. Next: resume primary RTL UX/visual plan, keeping academic core independent.

## Current work — translator workflow refinement
Continue UX_PLAN step 2: add integrated bilingual offline examples using canonical RTL and the same translator; protect unsaved work, distinguish opening examples from opening a real file, improve Save As/export defaults and document identity, and correct actual screenshot styling. Keep rtl_translator.py unchanged and all core functionality offline. No installer/release or manual acceptance testing. Record code and regression results as they become available.

## Owner clarification during current work
The instructor needs only the marked standalone rtl_translator.py file in the repository, not an in-app source viewer. Remove the unnecessary viewer and its menu action; identify the exact file in README/defense guide. Keep optional features out of the core. Continue example/file workflow refinement. No change to translator logic, installer or release.

## Latest checkpoint — examples, file workflow and academic file marking
CI run 45394071511 failed in three Computer tests because DatapathView.event shadowed QWidget.event (177 passed on Ubuntu). Renamed state to last_step and updated tests; run 45395541255 confirmed 180 passed on each Windows and Ubuntu. Then added example_catalog.py (four bilingual examples; optional CPU data kept out of RTL-to-ASM output), integrated Examples menu, Save As, remembered directory, document title/dirty state, filename suggestions, stale-output invalidation and regression cases. Fixed screenshot capture initial theme. Owner clarified no in-app source viewer; removed it and prominently marked rtl_translator.py in README and defense guide. Translator blob dc495ca2bf2484a28fa9aa440e7868ea6932254c verified unchanged this turn. Latest example/file/UX tests still pending at checkpoint (runs 45395666753 and 45395784861); visual signoff pending. Next: visual system refinement and follow up on CI. No installer, publication or manual acceptance activity. Continue PR #9.

## Current work — visual system checkpoint
UX_PLAN step 3: consolidate palette, typography, icons and focus/disabled states; make the actual editor surfaces coherent and readable across three themes; introduce consistent document status and compact tools. No new windows, dependencies, release or installer activity. Keep academic core unchanged. Inspect previous CI results and record actual validation.

## Latest checkpoint — visual system refinement
Verified run 45395897557: 183 passed on each Windows and Ubuntu after examples/file workflow and removal of source viewer. Implemented refined three-theme palettes and native Qt palette/QSS in ui/theme.py; original local scalable SVG icons (ui/icons.py), shared editor panels, contextual output count/error/awaiting label, offline indicator, theme-aware syntax and accessible editor names, Computer theme inheritance, shared startup/capture theme, regression case for visual status and palette. No new external assets/dependencies. Latest visual CI pending (run 45396434156 in progress for intermediate revision; final revision 4a828fe11eb43211a0183077d6886260f70c7014 not indexed yet); screenshots not visually reviewed. Verified rtl_translator.py blob dc495ca2bf2484a28fa9aa440e7868ea6932254c unchanged. Next: verify latest CI and inspect actual UI; continue visual polish and then integrated circuit workspace. No installer/release or manual acceptance activity.

## Current work — unified circuit editing
UX_PLAN step 4 begins with an editable combinational netlist in the existing Logic Lab. Presets and user circuits share Circuit.evaluate, gate symbols and truth table. Add validated pin connections, circuit save/open, undo and clear error messages; do not claim freehand wire drawing or timing simulation yet. Review prior visual CI; preserve independent academic translator. No installer or release work.

## Latest checkpoint — integrated circuit editor
Confirmed visual-system run 45396606423: 184 passed on each Windows and Ubuntu; actual screenshots still not visually reviewed. Added circuit_document.py with bounded v1 JSON, topology validation/sort and compile to existing Circuit; ui/circuit_editor.py embedded staged gate/pin/output editor; Logic Lab integrates custom presets, apply/cancel, 30-step applied-edit undo, save/open and unsaved-change guards. Pin selection uses editable signal-name dropdowns; no freehand wiring, drag placement, sequential timing or coordinate persistence yet. New regression tests cover all preset roundtrips, bad connections, ordering and UI edit/undo. Latest CI in progress (45397342877 for revision 82e9af93bd1df826ac05f6b41eead341b875c222; subsequent strict JSON validation commit b834848b7d1b6ea175c1a7784f1f0ed7c96523e6). Academic rtl_translator.py blob unchanged, verified. No installer/release/manual acceptance activity. Next: inspect new CI, improve graphical wiring/placement in same Logic Lab and visual review. Continue draft PR #9.

## Current work — graphical circuit interaction
Continue UX_PLAN step 4: use same Logic Lab netlist and symbols, add graphical source-to-pin connection and drag placement, persist optional coordinates in backward-compatible circuit JSON, retain table editor as advanced editing surface. Validate each connection before applying, support undo, preserve input values and stop invalid moves. Add schematic and truth-table export if practical. Keep academic translator unchanged, no installer/release work. Latest prior CI to be checked; actual visual signoff remains separate.

## Latest checkpoint — graphical circuit interaction
Confirmed run 45397436379: 192 passed each Windows/Ubuntu. Intermediate canvas integration run 45398054977 also passed 192 each (before new regression cases). Implemented CircuitDocument v2 with v1 compatibility, validated immutable reconnect and placement, source-to-pin mouse selection with preview, drag placement with snap/overlap guard, stable input state, undo/auto layout, orthogonal routing with cache and dashed fallback warning, SVG schematic and CSV truth-table export. New tests cover file compatibility, rewire/cycles, placement, routing, actual Qt pin clicks and export. Extended actual screenshot capture to both labs. Latest new test run 45398223390 in progress at inspection; later screenshot changes not yet verified. Actual screenshots not visually inspected. Freehand bend editing and fully collision-free dense routing remain out of scope; gate creation still uses embedded table. Core translator blob dc495ca2bf2484a28fa9aa440e7868ea6932254c unchanged. Next: check new CI, improve schematic quality, then integrated sequential models/waveforms. No installer/release/manual acceptance activity. PR #9 draft.

## Owner request — first development build
Owner requests a first working development build in GitHub Actions and authorizes read-only inspection of TakinTech skills. No write to TakinTech or any other repo. No public tag/release or stable version. Plan: use prior verified core/canvas, integrate sequential educational view, strengthen frozen smoke, trigger one exact-head Windows development build and regression CI. Reuse general UX/QA principles from inspected skills only; no TNA code/assets or credentials. Keep rtl_translator.py untouched. Record actual build/test status, not a promise of background work.

## First development candidate — build requested
Prior exact-head run 45398375394: 201 passed each Windows/Ubuntu. TakinTech skills inspected read-only (REFERENCES.md), no writes or copied code. Added integrated sequential tab, six clocked models and real sampled waveforms, regression tests; source capture extended. Version 0.3.0-dev.1, expanded frozen smoke, one candidate-marker-triggered Windows portable and installer workflow, no public release/tag. Candidate commit contains BUILD_CANDIDATE.md. Actual build, latest test and screenshot review pending. Keep academic translator unchanged, manual acceptance by owner. Inspect Actions for exact-head outcomes.

## Candidate CI orchestration
Intermediate sequential revision 1d8df6893acbb99d9b4a092f792179ddeda478c0 verified 208 passed on each OS (45398887634). Candidate 054cbc995f88f5cb07a6406e38c97922dbb48235 had Tests in progress but no separate packaging run visible. Switched to reusable Windows build invoked by Tests after successful matrix for deliberate `build: candidate` push; no duplicate auto-trigger workflow. Exact final candidate build/visual result not yet confirmed. Source unchanged.

## Candidate verification handoff
Run 45399054249 on candidate code 054cbc995f88f5cb07a6406e38c97922dbb48235 completed successfully: 208 tests each on Windows and Ubuntu; both real desktop preview archives exist. Reusable build orchestration revision 8b004aa7f2074c508dacd04f5ac403ac0a7297e5 had no visible run at inspection. This checkpoint is a deliberate candidate push to invoke the gated build on the final source. No executable or installer artifact yet verified; check exact-head Actions. TakinTech remains untouched, no release/tag. No claim of unattended assistant development.

## Local reusable reference library
Owner requests local copies of useful resources from TakinTech and DarsChin. Read-only inspection of both; no source repo changes. Copied 11 licensed reference files including licenses and provenance into dev-resources/reference-library, with exact source commit/blob manifest. Added Mano-specific active quality skill under .agents/skills/mano-quality and root AGENTS pointer. Source archives are static and not executable skill installs; no search scripts/datasets, private data, source app code, brand assets or dependencies imported. Academic translator and runtime/build files unchanged. Documentation-only checkpoint, not new binary acceptance evidence.

## Current major development batch
Owner requests ambitious continued development with selective research/reuse, quality and integration above feature count. Next: chapter 3/4 data representation and ALU in existing Computer inspector, shared word arithmetic with CPU; chapter 5/6 debugging via execution history, breakpoints, reverse step and source mapping; reverse canonical assembly-to-RTL as an optional editor import (not a change to academic translator); improve real offline workflows and check candidate CI. Last candidate build workflow not visible at inspected head; distinguish verified test/source artifacts from executable. No external repository writes, no public release. All new work remains in draft PR #9. Preserve independent translator.

### Core checkpoint
Added fixed-width 4/8/12/16-bit representation and ripple ALU, shared with CPU ADD/AND/CMA/INC/CIR/CIL without changing Mano E semantics. Added bounded reversible execution history using existing StepEvent register and memory deltas, breakpoints and explicit external-I/O barriers. Tests added; GUI integration next. Design inspiration: chapter 3/4 and GDB record/replay (https://sourceware.org/gdb/current/onlinedocs/gdb.html/Process-Record-and-Replay.html); original implementation, no code copied.

### Computer integration checkpoint
Integrated debugger trace, breakpoint/continue/back, source mapping, CSV export, external-I/O barrier and shared Data & ALU view in existing Computer inspector. No separate lab; independent Computer access with invalid RTL now opens example instead of blocking. New UI regression authored; pending CI.

### Reverse import checkpoint
Added optional asm_to_rtl.py and File > Import ASM as RTL (canonical named instructions only; no data/directives/labels, no partial conversion). Forward verification through actual independent translate(), source file untouched, new unsaved document. All 25 instructions and invalid cases have regression coverage authored. Exact-head CI unavailable so far; no claim of runtime success.

### CI recovery checkpoint
No workflow runs or confirmed candidate binary at inspected newer heads since reusable-workflow change. Restored the last known working simple test matrix and manual-only Windows installer workflow (no reusable job). This is a recovery attempt, not evidence of root cause. Connector exposes no workflow dispatch action; exact-head runs need verification. Local container lacks PySide6 and GitHub DNS access. No public release.

### Interaction refinement
ALU base switching preserves valid operands rather than silently reinterpreting them; invalid text remains available for correction. Trace table incrementally appends and handles bounded rollover rather than recreating every cell each step. Extended screenshots to debugger/ALU in all languages and themes. Recovered original simple regression workflow; run 45402185504 in progress at inspection. New changes require new CI confirmation.

### Candidate recovery and expanded smoke
Restored simple matrix confirmed: run 45402185504 at ddadc84dae86526c6d4f39f010c202a574182619 completed 265 tests on each platform. Interaction refinement c4884a1c2d2198700da6f4c09573e5600a0075d4 run 45402415040 in progress at inspection. Added source smoke to matrix and expanded it for debugger reversal, ALU and reverse import. Replaced unavailable reusable build invocation with ordinary dependent Windows job, explicitly triggered by candidate commit or manual dispatch. Legacy manual workflow retained as fallback. This candidate requests actual portable/installer artifacts after matrix passes; no release/tag. Latest build and visual acceptance not confirmed.

## Latest verified development checkpoint
Run 45402415040 on c4884a1c2d2198700da6f4c09573e5600a0075d4 succeeded: 266 tests each Windows/Ubuntu; both preview artifacts verified present (14923922173,14922733877), not visually reviewed. Ordinary dependent build-job variant 0e813efabbc75a5c8a0554cd3eb32ed862a753be still showed no observable runs. Restored simple matrix, manual-only Windows installer workflow retained; added subprocess application smoke regression to exercise the same entry point as frozen app. No workflow dispatch tool available, no verified Windows executable/installer, no public release. New final smoke test pending exact-head CI. Next: verify final test results, manually dispatch Windows workflow when possible, improve actual screenshot review and deeper architecture topics. Translator unchanged; external repos untouched.

## Current owner request — bidirectional file workflow and number bases
Keep RTL-to-ASM default and standalone academic core. Integrate optional ASM-to-canonical-RTL in the same editor, Choose file, guided builder, diagnostics, and direction-aware save/export. Provide direct access to number conversion in the existing Data & ALU inspector, with a conversion-only mode. Show evidence-based progress and actual screenshot artifacts when accessible. Do not fabricate screenshots or completion percentage; no release. Preserve files on cancel/failure and keep external repos read-only.

### Bidirectional workflow implementation
Direction selector defaults to RTL→ASM, optional reverse uses the same text editor, guided builder, Choose file, line mapping, diagnostics and direction-aware save/export; reverse RTL symbol pad disabled rather than inserting incompatible syntax. Old separate reverse import removed. Files auto-convert after selection, editor can be used directly, output remains guarded. Added direct Number bases & ALU menu action opening existing inspector, conversion-only mode. Reviewed actual Linux/Windows screenshots from run 45402415040: Linux readable, oversized editor tools area; Windows offscreen captures missing font glyphs. Compact editor mode implemented; Windows capture font issue pending. New CI and screenshots not yet verified. Academic translator untouched.

### Current verification and scope assessment
Pre-bidirectional exact-head run 45402779873: 267 tests passed each Windows/Ubuntu (including subprocess smoke). Run 45403295115 on 91fe38f682ec3d4a13cf2488ec4e4dccb89e5809 in progress at inspection. Added conversion-only number view, explicit ADD default, reverse source-mapping/builder regression and number-only regression, direction-aware output-name guard, localized reverse diagnostic, extended actual captures. New exact-head tests pending. Estimated first usable development candidate scope roughly 70–75% (judgment, not a measured metric), academic forward core near complete for provisional dialect; remaining visual polish, native Windows build/smoke/visual review, richer architecture coverage, recovery/accessibility and instructor validation. No claim of full-book coverage or stable readiness. External repos untouched and no publication.

## Owner quality and localization checkpoint
Owner rejects current visual quality as provisional; prioritize genuinely usable bilingual desktop tools, coherent visual hierarchy, calm animation and credits/copyright. Added shared UI diagnostic localization, translated several inspector labels and diagram captions, readable 12pt code font, toned-down backdrop, shared academic acknowledgment and exact LICENSE copyright in About/splash. Instructor English spelling is provisional; no unverified affiliation asserted. Complete Persian/English coverage and native Qt dialog text, small-window/visual review still require audit. User also requests in-app update download/install capability; design must be opt-in and authenticated, see RELEASE_POLICY.md. No actual auto-install implemented yet, no release. Translator unchanged.

### Localization verification handoff
Confirmed prior bidirectional/number-conversion head 41193fdf88c841c848b44d453ce6b68ecce8eaa4, run 45403522479: 269 tests passed on both Windows and Ubuntu. Added localization/credit regressions and corrected diagram locale initialization and splash text geometry. New localization/visual changes not yet verified in CI. Update installation is a planned opt-in feature; current code still checks GitHub only. No verified installer or signing identity. Remaining: full bilingual audit incl. Qt standard controls, stronger visual redesign, real Windows capture and safe updater build/signing/upgrade validation. No public release.

### Update UI checkpoint
Added bounded release metadata check with version, plain-text release notes and optional indicative setup size. Bilingual Settings displays installed/new version and opens only the fixed official releases page upon explicit user interaction. Existing check_updates API retained. No download or execution of installers; signing trust and upgrade/rollback smoke remain prerequisites. Added offline-injected regression cases. Prior localization CI run 45404520469 in progress at inspection. No release or academic core change.

## Windows-first owner decision
Owner requests a polished, usable Windows desktop app for the next classroom week (2026-11-30–2026-12-06), with maintainable architecture rather than superficial feature proliferation. Linux/mobile/macOS delivery deferred; retain portable domain engines and Linux regression checks. Added WINDOWS_READINESS.md with architecture boundaries and explicit acceptance criteria. Latest pre-plan run 45404750645 completed successfully: test (ubuntu-latest): 2026-11-24T13:34:52.2402514Z 274 passed, 1 warning in 27.81s; test (windows-latest): 2026-11-24T13:35:17.6991317Z 274 passed, 1 warning in 37.84s
. No verified frozen Windows artifact or visual acceptance yet. No public release. This checkpoint is documentation only; do not represent it as new executable functionality.

## Current work — schematic notation and connectivity review
Owner requires internationally recognizable components. Consulted Logisim documentation, KiCad wire/junction conventions and TI product reference (SCHEMATIC_STANDARD.md). Plan: original distinctive symbols, explicit parity labels, net-aware junction/ambiguity rendering and complementary output notation. No physical IC package claims, no external code or asset reuse, no new runtime dependency. Windows-first; academic translator unchanged.

### Schematic implementation checkpoint
Added net-aware wire notation and cached junction/ambiguity geometry, actual schematic warning markers, explicit multi-input parity labels and complemented Q display. Six pure regression cases authored. No copied code/assets; references in SCHEMATIC_STANDARD.md. Dense routing and visual acceptance still open; CI pending. No change to academic translator or release scope.

### Schematic convention selection
Added bilingual persistent ANSI-style/IEC-style gate notation setting; no change to simulation or pin anchors. Correctly distinguish two-input XOR from multi-input parity in rectangular qualifiers. Added GUI regression. Prior wire-notation run 45406594226 in progress at inspection, current exact-head CI pending. Academic translator blob verified unchanged. No new package, no release.

## Curriculum scope checkpoint
Owner requests full-book mathematical and visual coverage with continuously updated docs/issues. Opened issue #13, added provisional 13-chapter coverage ledger CURRICULUM_COVERAGE.md; instructor edition unconfirmed. Prior schematic notation CI 45406811712 verified: test (windows-latest): 2026-11-24T13:47:05.3229179Z 281 passed, 1 warning in 34.13s
; test (ubuntu-latest): 2026-11-24T13:46:48.3872406Z 281 passed, 1 warning in 31.69s. Start expanded combinational presets and generated per-gate equations in existing Logic Lab; keep Windows priority and isolated translator.

### Combinational expansion
23 presets total; added eight gate-level components (enabled decoders, mux4, priority encoder, comparators, full subtractor, parity). Added netlist-derived equations beside truth table in same Logic Lab. Independent exhaustive truth-table tests and GUI test authored. Prior notation verified 281 each OS; new CI pending. Issue #13 curriculum / #11 logic. Academic core unchanged; no public release.

## Next sequential increment
Verified previous combinational expansion on run 45407504795: test (windows-latest) 2026-11-24T13:51:28.4699929Z 290 passed, 1 warning in 50.22s
; test (ubuntu-latest) 2026-11-24T13:50:43.8024044Z 290 passed, 1 warning in 25.66s. Expand clocked models in the existing Sequential tab: serial and universal shift, synchronous clear/load up/down counter, ring and Johnson counters. Add explicit next-state equations, pure preview, pin-count-aware diagrams/waveforms, exhaustive transition tests. Reference functional behavior from Nexperia 74HC194 overview and All About Circuits ring counter chapter; educational abstractions, not physical IC models. No public release or change to RTL assignment.

### Sequential expansion checkpoint
11 clocked models, pure shared next-state transition, explicit state equations and preview, scalable diagram/waveform. Exhaustive shift/universal/up-down transition tests, ring/Johnson cycle tests, GUI test authored. Prior combinational head confirmed 290 tests each OS, latest CI pending. Issue #11/#13 updated separately; no release or changes to academic translator.

## Memory and representation increment
Previous clocked expansion verified run 45408365820: test (ubuntu-latest): 2026-11-24T13:55:59.2298259Z 297 passed, 1 warning in 34.22s; test (windows-latest): 2026-11-24T13:56:15.1741873Z 297 passed, 1 warning in 32.51s
. Next: ideal RAM/ROM memory chip with explicit active-low select/read/write controls, Z on inactive outputs, addressed cells, event-driven operations and functional bus diagram; independent data code conversions (BCD, Gray, ASCII, Hamming). Integrate in existing Logic Lab/Computer inspector. Reference memory concepts https://www.allaboutcircuits.com/textbook/digital/chpt-15/digital-memory-terms-concepts/ and BCD valid digits https://www.allaboutcircuits.com/textbook/digital/chpt-8/dont-care-cells-karnaugh-map/. No physical timing claims, no new runtime dependencies or public release. Preserve academic translator.

### Memory and code implementation checkpoint
Added pure memory_model.py/data_codes.py, integrated six RAM/ROM configurations and eight data-code modes in existing labs. Actual memory access, Z, write isolation, ROM immutability and single-bit Hamming correction tested by authored regression cases. Previous sequential run verified 297 passes each OS. New CI and native visual review pending. No release or changes to standalone academic translator. Update issues #11/#13.

## Memory expansion and shared bus increment
Prior RAM/ROM and data codes run 45442065237 at inspection: [{"name":"test (ubuntu-latest)","status":"completed","conclusion":"success","summary":["2026-11-24T16:52:53.8571584Z 309 passed, 1 warning in 30.56s"]},{"name":"test (windows-latest)","status":"in_progress","conclusion":null}]. Implement depth/width expansion using the actual MemoryChip model, bank decoder and lane slices; explicit read/write with visible mapping and no new independent simulator. Add tri-state resolution and controlled register transfer with explicit Z/X and multiple-driver warning. Sources: https://open-book-project.github.io/courses/csa_course/registers-shift-registers-and-memory.html and https://digisim.io/docs/tri-state-buffer. Educational ideal logic, not electrical timing. Keep both views in existing Logic Lab; Windows remains sole delivery target. Preserve academic core.

### Memory organization and bus implementation
Added MemoryArray composition, register-bus resolution and transfer, integrated bank table and bus diagram under existing Memory & bus tab. 18 parameterized array cases plus bus and GUI regressions authored. Independent models, exact chip slices, no artificial state. Previous Ubuntu 309 passes verified; Windows result pending at previous inspection. Current exact-head CI pending. No release or change to academic translator.

### Bank table review
Fixed lane column offset so bank range/select cells are never overwritten, removed unused signed spin box, and added explicit table regression for active bank and both data slices. Prior memory/data codes CI evidence: [{"name":"test (ubuntu-latest)","status":"completed","conclusion":"success","summary":["2026-11-24T16:52:53.8571584Z 309 passed, 1 warning in 30.56s"]},{"name":"test (windows-latest)","status":"completed","conclusion":"success","summary":["2026-11-24T16:53:36.6612488Z 309 passed, 1 warning in 57.99s\r"]}]. Current head needs exact-head test and visual validation.

## CPU control / instruction cycle increment
Verified previous memory array/bus exact-head run 45442794121: test (windows-latest): 2026-11-24T16:57:20.9980303Z 330 passed, 1 warning in 53.38s
; test (ubuntu-latest): 2026-11-24T16:56:55.7329673Z 330 passed, 1 warning in 46.29s. Plan: record actual register snapshots and memory deltas at each fetch/decode/indirect/execute timing group inside the single CPU.step implementation, preserving named instruction semantics and history. Expose a selectable bilingual cycle trace in Computer inspector, no fake microstep execution. Cross-check timing groups against https://open-book-project.github.io/courses/csa_course/timing-control-and-the-instruction-cycle.html . Interrupt remains boundary-approximated; no combined instruction bits or electrical timing claim. Preserve academic core, Windows-first and no publication.

### CPU cycle implementation
Actual CPU assignments recorded as timing-group snapshots for all named instructions and interrupt entry; read-only bilingual inspector and historical selection. Existing instruction boundary API and reverse history preserved; no second CPU, no live microstep or exact interrupt latch/SC claim. 36 core regression cases and one GUI case authored; exact-head pending. Prior memory/bus run 330 passes each OS. Preserve translator and Windows delivery scope.

### Blocking regression repair
Run 45443855329 failed on both platforms: CycleView.event shadowed QWidget.event, causing Qt layout initialization to fail. Renamed the stored trace to current_trace throughout code/tests. Do not claim previous cycle revision passed. Exact-head CI still required before acceptance. Next: real live timing groups using a single resumable CPU engine, rollback/replay of bounded partial instruction and I/O boundary guards.

### Live timing engine checkpoint
Refactored CPU timing trace into single resumable execution path, integrated Next/Previous timing controls and partial trace, atomic completion/history, partial cancel and bounded replay reversal. I/O guarded at instruction boundaries; breakpoints ignore partial PC. Added 35 core/GUI regression cases. Previous Qt construction failure fixed in ecc7b59; neither fix nor new engine yet confirmed by exact-head CI. No physical timing/SC/R claim, no release, translator unchanged.


## Chapter 10: register arithmetic algorithms
Added signed radix-2 Booth multiplication and unsigned restoring division to the existing Data & ALU inspector (4/8/12/16-bit operands). Pure `arithmetic_algorithms.py` models actual register transitions; Booth uses n+1 accumulator bits to handle the most negative signed input, n iterations, 2n-bit result. Division displays shift, trial subtraction, restore decision, remainder and quotient; zero divisor is rejected. Existing ALU and CPU instruction semantics unchanged; these are educational algorithms, not Mano ISA opcodes. References: https://csg.csail.mit.edu/6.175/archive/2016/labs/lab2-multipliers.html and https://ebooks.inflibnet.ac.in/csp2/chapter/81/ . Authored exhaustive 4/8-bit tests, 12/16-bit boundaries and invalid inputs. Exact-head CI and native UI review pending. Signed division, non-restoring division, floating point and decimal arithmetic remain open. No installer or release work.

### Verification update
The previous live timing-group revision `13d7c350135af290e2db6f70a48806013f50785f` completed successfully in Actions run 45444538323 (Windows/Ubuntu matrix). Arithmetic revision `361576fde939949b7aa8184698f570a943d7589f` queued in run 45445162711 when inspected. Added integration regression for both new algorithm modes, divide-by-zero clearing and switching back to ADD; current exact-head CI remains pending. Native Windows visual review still deferred.


## Extended division algorithms
Added non-restoring unsigned division (old remainder sign selects addition/subtraction, new sign yields quotient bit; one final correction when negative) and signed restoring division (two's complement input, magnitude trace, quotient truncates toward zero, remainder follows dividend sign, explicit MIN/-1 overflow). Both reuse Data & ALU; no new ISA instructions, no CPU or academic translator changes. Reference: https://eclipse.umbc.edu/robucci/cmpeRSD/Lectures/Lecture18__Iterative_Implementations_of_Elementary_Arithmetic_Functions/ and https://ic.unicamp.br/en/~rodolfo/Cursos/mc732/2026s2/slides/C03-arithmetic/ . Exhaustive 4/8-bit cases, 12/16-bit boundaries, input guards and GUI integration regression authored; exact-head CI pending. Intermediate signed magnitude is displayed as a trace, not a physical hardware implementation. Decimal arithmetic, floating-point and SC/R remain open. No release or installer work.


## Decimal arithmetic checkpoint
Packed 8421 BCD ADD/SUB for 1–4 digits in existing Data & ALU. Input base represents the raw word (HEX recommended: 0099 encodes decimal 99). Shared data_codes.bcd_decode rejects invalid nibbles. Per-digit binary sum, +6 correction, decimal carry, nine's complement plus initial one for subtraction and explicit borrow; output wraps modulo 10^digits. No signed-decimal or fractional BCD claim. Exhaustive 1/2-digit independent expected-value tests, long carry/borrow chains, invalid input and GUI regression authored. Previous Booth/restoring arithmetic head 427a481 verified successful Actions run 45445236390; extended division and decimal exact-head CI pending. Next: floating-point representation and control timing. Academic translator unchanged, no installer or release.


## Floating-point checkpoint
Added IEEE binary16 decode and four arithmetic operations to Data & ALU: raw 16-bit fields, exact rational finite intermediates, nearest-even rounding with explicit scaling quantum/truncated/discarded/rounded significand, signed zero, subnormal, infinity and canonical quiet NaN. Width locks to 16 only in this mode. Modern IEEE format is a teaching extension, not historical Mano floating-point format or Basic Computer instructions; NaN payload/signaling and full exception flags are not modeled. Reference: IEEE 754-2019, https://doi.org/10.1145/3585515 . Authored exhaustive 65,536 encoding classification/finite round-trip tests against Python struct, deterministic finite-operation samples, tie/boundary cases, special values and GUI regression. Exact-head CI pending. Earlier Booth/restoring head 427a481 green; division/BCD results pending at inspection. Next: SC/R timing and historical floating-point algorithms. Translator unchanged; no release or installer.


## Synchronous control state checkpoint
Replaced immediate boundary interrupt approximation with SC (4-bit timing counter), I (IR bit 15 at T2), and latched R. On each T3–T6 normal edge, pre-edge IEN and FGI/FGO determine R set; ION does not request on its own edge, IOF/INP can latch an already enabled request before clearing their flag. R selects next interrupt cycle; RT2 clears R/IEN/SC. SC increments after non-final groups and clears at completion. Existing reversible snapshots include all three fields. Breakpoints do not pause on a PC whose next cycle is interrupt service. Cycle view shows actual SC/I/R and RT timing labels. Reference https://open-book-project.github.io/courses/csa_course/register-reference-io-and-interrupts.html . External I/O remains restricted to instruction boundaries for deterministic replay; combined instruction bits, electrical delay and asynchronous input remain unmodeled. Tests revised for intentional interrupt latency change and new edge semantics; exact-head CI pending. No academic translator, installer or release changes.


## Functional common bus and control observation
Each actual MicroEvent now carries explicit semantic controls, raw pre-edge D0–D7 opcode decode, active timing group, interrupt cycle flag, S2:S0 and 16-bit bus value. Mano source codes 001 AR, 010 PC, 011 DR, 100 AC, 101 IR, 110 TR, 111 memory; 000 denotes no selected modeled transfer, not a voltage. AC arithmetic/DR/INPR dedicated paths remain separate. Controls are annotated at actual assignments, including conditional increments and same-value loads; no duplicate CPU, gate equation synthesis or electrical model. Existing CycleView renders a compact functional bus diagram with active path, value and control labels for historical/live selection. Source: https://open-book-project.github.io/courses/csa_course/registers-shift-registers-and-memory.html and timing-control-and-the-instruction-cycle.html in same course. Added independent named bus path, all 32 forms, memory value, interrupt, conditional and GUI tests. Previous binary16 and BCD exact-head CI green (45446139087, 45445875595); SC/R and this increment require exact-head confirmation. No release, installer or translator edits.


## Chapter 7 microprogrammed control — first increment
Distinct Chapter 7 example architecture: 128×20 control store, CAR/SBR 7 bits, PC/AR 11 bits, AC/DR 16 bits. F1/F2/F3, CD U/I/S/Z (I from DR15), BR JMP/CALL/RET/MAP (DR11–14 maps to opcode×4), AD. Actual concurrent pre-edge register transfers, single-port memory, conflict and reserved-field rejection before mutation, 7-bit address wrap, single SBR (not stack). Existing ALU reused. Computer inspector adds one bilingual Microprogram tab with editable sparse hexadecimal control/data images, explicit load/reset and one-step execution, register before/after, decoded fields, selected next address and memory access. Original demo direct/indirect ADD with shared subroutine. Reference: Mano 3rd ed., chapter 7 Table 7-1; https://nebians.consica.com.np/app/syllabus/bca-course/microprocessor-computer-architecture/unit-4/ . Authored exhaustive format round trips, mapping and branch cases, parallel swap, actual demo and atomic validation/GUI tests. Exact-head CI pending. No symbolic microassembler, full chapter ISA, nested-call stack, electrical timing or native visual signoff. Separate educational architecture explicitly not the Basic Computer; academic translator and existing CPU unchanged. Previous SC/R run 45446425770 green. No release or installer.


## Symbolic microassembly checkpoint
Two-pass independent microassembler with decimal ORG/explicit hex, labels, NEXT, comma-separated operations, CD/BR/AD, line diagnostics and atomic rejection of invalid control images. Existing Chapter 7 inspector offers symbolic/raw input without silently replacing source and shows actual assembled HEX listing. Original four-opcode demo (ADD, negative BRANCH, STORE, EXCHANGE), shared indirect routine; tests cover direct/indirect variants, non-taken branch, complete program and diagnostic/GUI behavior. Grammar and limitations in docs/MICROPROGRAM.md. Reference chapter 7 lecture https://www.carmimerimovich.net/teaching/history/2020-1/2020-1S-Architecture/chap07.pdf . Common bus exact-head CI green (45446937052); first microprogram and current CI pending at inspection. No complete 16-opcode claim or native Windows visual signoff. No academic translator, installer or release changes.

Post-commit source review caught an escaped literal newline in raw example rendering; fixed actual newline delimiter before claiming CI success, clarified source label, rejected labels on ORG and added regression. Exact final head still requires CI.


## Chapter 7 reversible sequencer checkpoint
Bounded 512-entry microinstruction history stores register snapshots and actual memory deltas, including previously absent sparse cells; reverse restores exact presence, CAR/SBR, and all datapath state. Failed steps never append. Four CAR multiplexer inputs (CAR+1, AD, SBR, opcode mapping) are derived from the recorded pre-edge state; functional 4:1 diagram highlights the selected input and resulting CAR. Existing Microprogram inspector adds register/address selector/history tabs and bilingual previous-step action, avoiding another window; source edits/reset invalidate history. Tests authored for full demonstration reverse/replay, capacity, errors, sparse zero versus absent cells, selector branches and UI. Previous initial Chapter 7 exact-head run 45447474346 green; symbolic and current exact-head CI pending. Diagram is a functional teaching abstraction, not gate-level/electrical certification. Native visual signoff deferred. No academic translator, installer or release edits.


## Guided microinstruction builder and source navigation
Added field builder within existing Chapter 7 inspector: F1/F2/F3, CD/BR, AD and ORG, immediate binary/HEX preview from the same symbolic assembler, conflicting operations rejected. Explicit append validates the complete source, prevents occupied-address overwrite in both raw and symbolic modes and invalidates live execution. History row inspection links to exact original source lines and recorded register/selector values without changing live CAR or memory. Regression authored for conflicts, duplicate insertion, source preservation, both modes and history inspection. Earlier symbolic commit 753c25c failed run 45447886710 (Ubuntu 575 passed, one GUI failure caused by literal escaped newline); correction already committed in 0dc4f53, exact-head confirmation pending at inspection. Native Windows visual review remains deferred. No academic translator, release or installer changes.


## Chapter 8 general register organization and register stack
Added independent functional Chapter 8 teaching models in cpu_organization.py, integrated into one Computer inspector tab with two subpages. Seven 16-bit registers, 14-bit SELA/SELB/SELD/OPR word, source 000 external input and destination 000 no write, two pre-edge source values and shared ALU result. OPR implements the textbook example subset (MOV, INC, ADD, SUB, DEC, AND, OR, XOR, NOT, SHR, SHL); not a complete ISA. 64-word ascending register stack, 6-bit SP modulo 64, explicit FULL/EMPTY, PUSH increments before writing, POP reads before decrementing, retained physical words and distinct occupancy. Invalid/overflow/underflow operations leave state unchanged. Bilingual controls, actual hex tables and state transitions. Authored all selector combinations for implemented OPRs and stack wrap/LIFO/error tests plus GUI regression. Reference Mano 3rd edition chapter 8, general register organization and register stack organization. Symbolic microassembler repair 0dc4f53 exact-head Actions run 45447956337 green; later history/builder and new Chapter 8 CI pending at inspection. Next: memory stack, addressing modes and instruction format examples. Native visual review pending; no translator, release or installer changes.


## Chapter 8 memory stack and effective addresses
Existing CPU organization inspector now switches between ascending register stack and descending full memory stack (UI reserved HEX 0400–043F, empty SP=0440; configurable pure model range). PUSH predecrements and POP postincrements, bounds checked atomically; physical words retained. Eleven addressing modes: implied, immediate, register, register indirect, auto increment/decrement, direct, indirect, relative, indexed, base. Explicit post-fetch PC, raw 16-bit field, signed displacement for offset modes, word-addressed modular arithmetic, sparse memory zero default, ordered actual reads and explicit register side effect. Pure resolver does not mutate memory or input state; UI commits only selected auto-update. Bilingual table and controls reuse Chapter 8 inspector; independent boundary, all displacement patterns, and GUI tests authored. Reference Mano 3rd ed. chapter 8, stack organization and addressing modes; chosen 16-bit address width and memory bounds are educational configuration rather than a new ISA. Switching stack type resets that model, explicitly documented. Earlier reversible microprogram head bd6ff95 verified green run 45448320824; guided builder and chapter 8 exact-head CI pending at inspection. Next: instruction formats, postfix stack evaluation, pipeline. Native visual acceptance pending; no translator/installer/release changes.


## Chapter 8 address-count instruction formats and postfix execution
Added a bounded shunting-yard infix parser, actual zero/one/two/three-address pseudo-instruction generation and execution, using existing RegisterStack and ALU. A–D raw 16-bit words and decimal literals, binary + - * /, parentheses and precedence; wrap modulo 65536 and signed truncating division, explicit divide-zero/invalid grammar rejection. No eval or fabricated ISA encodings. Separate temporaries are abstract storage; instruction counts include explicit final result write. The existing CPU organization inspector gains one bilingual subpage with actual postfix, instruction sequence, per-step AC/stack/writes and result. Tests authored for all formats, noncommutative operations, precedence, wrap, division, error and GUI regression. Reference Mano 3rd ed. chapter 8 instruction formats and reverse Polish notation. Guided-builder head b2286a4 verified green run 45448601374; current exact-head CI pending. Next chapter 9 pipeline simulation. Native visual review pending; no academic translator, installer or release changes.


## Chapter 9 five-stage pipeline first increment
Independent functional IF/ID/EX/MEM/WB pipeline with actual 16-bit register and word-memory effects, separate instruction/data memory, R0 zero, pre-edge stage snapshots, RAW interlock, optional EX/MEM-to-EX and WB forwarding, one-cycle load-use stall, EX-resolved taken BEQ flushing younger slots, cycle limit 512. Original limited symbolic teaching ISA ADD/SUB/AND/OR/XOR/ADDI/LD/ST/BEQ/NOP; not chapter 5 CPU or encoded machine ISA. Bilingual Computer inspector timeline, next-cycle/run, committed state, actual stall/flush counters and completed-run speedup vs five equal cycles per retired instruction. Authored timing, RAW, load-use, newest producer, zero register, branch, store/load, wrap and UI tests. No branch prediction, structural conflicts, variable stage latency or vector execution yet. Reference Mano chapter 9 pipeline processing; five-stage RISC-style teaching configuration explicitly chosen. Earlier guided-builder CI green; chapter 8 and current exact-head CI pending at inspection. Native visual review pending. No translator, installer or release edits.


## Chapter 9 structural hazard and branch prediction
Optional shared instruction/data port blocks IF when MEM performs LD/ST; RAW holds take priority and are counted separately, and recovery redirect is queued for the next cycle. Branch prediction supports static not-taken (default), static taken and per-PC 2-bit saturating counters initialized weakly not-taken. Fetch records predicted next PC; EX compares actual next PC and flushes younger slots only on mismatch; direction and next-address mismatch are distinguished (same target as fall-through does not require a flush). Actual register/memory execution remains the same pipeline. Bilingual controls and timeline counters, independent sequential oracle across 36 configurations, loop learning, port conflict and UI tests authored. This is an ideal single-port timing abstraction, not a unified mutable instruction/data address space or cache. No variable memory latency yet. Exact-head CI and native visual review pending; no academic translator, installer or release changes. Next vector and matrix arithmetic.


## Chapter 9 arithmetic pipeline and vector/matrix processing
Added one ideal three-stage LOAD/MUL/ADD-ACC engine for vector MAC, add, subtract, elementwise multiply, dot product and rectangular matrix product; per-output keyed accumulation and actual cycle records. 16-bit modular words, decimal input with signed or raw representation, signed decimal output and hexadecimal intermediate stages; matrices up to 8×8, vectors up to 8 entries, one job per cycle, n+2 total clocks. Existing Pipeline inspector groups instruction and vector/matrix pages; bilingual input, step/run, result and speedup against serial three-stage work. Tests authored for stage latency, matrix oracle, signed wrap and GUI. Reference Mano chapter 9 arithmetic pipeline/vector processing, cross-checked https://slideum.com/doc/3990736/chap.-9-pipeline-and-vector-processing . Model is ideal integer arithmetic, not physical multiplier, floating-point pipeline, memory bandwidth or array-processor timing. Exact-head CI and Windows visual review pending. No academic translator, installer or release changes. Next arithmetic floating-point stages or memory interleaving, then I/O organization.


## Chapter 9/12 memory bank interleaving
Extended existing MemoryArray with optional low-order interleaving while preserving default high-order mapping and actual RAM chips. One in-order request per clock, independent non-pipelined banks (1/2/4), latency 1–16 cycles including issue, completion at end of clock, available next clock; actual memory read/write at completion. Integrated bilingual Pipeline subpage with low/high mapping, contiguous and stride examples, per-bank active request and local address, conflict stalls, completion values and speedup versus serial service. Fixed UI capacity 16 words/bank, 16-bit words; no cache, refresh, DRAM timing or out-of-order bus claim. Authored bijective mapping and chip tests, independent timing formula, read-after-write and GUI cases. Memory stack/addressing exact-head run 45449159201 green; later/current CI pending at inspection. Native visual review pending. Next floating-point arithmetic pipeline then chapter 11 I/O. No academic translator, installer or release changes.


## Chapter 9 four-stage floating arithmetic pipeline
Added independent ideal binary16 ADD/SUB pipeline: compare effective exponents, align signed significands by exact rational shifts, add signed significands, shared binary16 normalize/round-to-nearest-even. Each stage consumes previous-clock latch; n+3 cycles for n jobs. Reuses decode_half/encode_half and existing float_alu special handling; supports subnormal, signed zero, infinities, canonical NaN and overflow per existing engine. Bilingual Pipeline subpage with raw hexadecimal input, actual intermediate trace and completed results/status, serial speedup. Authored exact stage tests and 4,096 deterministic random mixed-operand comparisons against existing ALU plus edge cases and UI. The modern IEEE binary16 format and unit-latency schedule are teaching choices, not historical Mano floating encoding, electrical implementation, full IEEE exception environment, or pipelined MUL/DIV. Reference Mano 3rd ed. chapter 9 floating-point arithmetic pipeline. Chapter 8 postfix exact-head CI green (45449420126); later/current CI pending at inspection. Native Windows visual review pending. Next chapter 11 handshake, priority and DMA. No academic translator, installer or release changes.


## Chapter 11 asynchronous handshake and priority interrupt
Independent ideal event-driven source/destination-initiated four-phase handshakes, explicit VALID/READY and 8-bit stable data bus, exactly one capture per transaction, invalid transitions reject before mutation. Four-device priority interrupt controller (IRQ0 highest), latched requests, enable mask, global IEN, higher-priority nesting, acknowledge clears selected request, EOI pops service stack. Parallel eligible bits and equivalent daisy grant path PI/ACK/PO; vector addresses 0100+4*i chosen for demonstration, not Basic Computer vectors or commercial PIC. Integrated bilingual I/O organization inspector with actual event history and priority state. Authored all 256 bytes in both handshake modes, all 256 pending/mask combinations, nested/masked/invalid cases and GUI regressions. Reference Mano 3rd ed. sections 11-3 and 11-5; university lecture https://old.dauniv.ac.in/public/frontassets/coursematerial/computer-architecture/CompArchCh11L04AsynchDataTransfers.pdf . No fixed asynchronous event duration, electrical timing, CPU ISR execution, DMA or serial framing yet. Chapter 8 postfix exact-head CI green; newer runs pending at inspection. Native visual review pending. Next DMA and FIFO/serial. No translator, installer or release changes.


## Chapter 11 DMA and circular FIFO
Added actual bidirectional 16-bit DMA using shared MemoryArray RAM chips, explicit request/grant/transfer/release and CPU-cycle gaps in cycle-stealing mode, burst mode, bounded start/count, address/count registers and completion IRQ2 via existing priority-controller UI callback. Model also accepts an optional interrupt controller directly for independent tests. DMA is an independent teaching bus, not the Chapter 5 CPU bus or a physical DMA controller. Added circular FIFO capacities 4/8/16, read/write pointers, occupancy/full/empty, simultaneous full exchange, no empty bypass, atomic error handling and retained physical words. Bilingual DMA/FIFO subpages, cycle trace and actual destination/queue state. Authored transfer direction/mode, boundary, interrupt, wrap/exchange and GUI tests. Reference Mano 3rd ed. chapter 11 DMA and asynchronous data transfer. Instruction pipeline (45449757058), predictor (45450015378) and vector pipeline (45450320763) exact-head CI green; newer/current CI and native visual review pending. Next serial framing and I/O modes. No translator, installer or release changes.


## Project-wide Learning Center and focused tool navigation
Owner requested a transformative change across the project. Added one offline bilingual curriculum catalog spanning all 13 chapters and 33 real-tool learning entries across chapters 1–12. Each entry has a concrete exercise, stable route and honest chapter gap; chapter 13 is planned, not falsely marked implemented. Learning Center replaces the crowded Labs menu, with Ctrl+K, chapter/keyword search, unpracticed filter, explicit personal practice marks saved in QSettings, and direct navigation into existing Computer/Logic/translator surfaces. Practice count is not chapter completion or automatic mastery. Existing engines reused; no duplicate simulation, external network or new dependency. Computer hides unrelated CPU editor/controls when independent tools are selected and pauses the CPU timer while preserving state. Existing CPU tabs and primary RTL workspace remain intact. Added route/catalog and GUI regression tests. Previous DMA/FIFO head 1bb6f07 passed both Actions runs 45452014765 and 45451994986; current exact-head CI pending. Native Windows visual acceptance and remaining curriculum gaps pending. No installer, release, or academic translator edits. Next: verify current CI, refine responsive layout and connect additional chapters through catalog routes.

Navigation refinement: refreshed stale chapter overview to match actual partial models; added per-chapter personal practice counts and keyboard activation; verified 33 catalog entries in committed source. Opening the translator route focuses the current document without silently switching direction or discarding user edits. Added focused-tool timer/state preservation regression. All previous exact-head runs through 1bb6f07 verified green; Learning Center exact-head verification still pending.


## Design system and motion checkpoint
Owner reaffirmed full Morris Mano coverage, exceptional modern minimal appearance, restrained purposeful animation, clean integration, modern technology and continuous documentation. Kept established PySide6/Qt 6 Widgets and shared scientific engines; no parallel shell or new dependency. Added shared spacing/radius/type tokens, improved learning center hierarchy and focus/list/progress styles, and lightweight 160 ms tab-indicator motion across editor, Computer, Logic and nested inspectors. Global reduced-motion preference snaps active indicators immediately; hidden/resized tabs snap, no idle animation or text/circuit opacity. Authored contrast-token, plain fallback, motion policy and UI role tests. Exact prior Learning Center head adbe584 passed both runs 45470016045 and 45470000518. Latest CI and native visual verification pending. Qt Quick is a selective future option, not implemented or required; see DESIGN_SYSTEM and TECH_STACK. No translator, installer or release changes.


## Quality-first lab navigation checkpoint
Owner removed the application-size constraint: select the highest-quality technology and assets by demonstrated benefit, license/provenance, maintainability, scientific correctness, offline compatibility and actual UX, not arbitrary binary size. Do not interpret this as permission to degrade responsiveness or copy incompatible code. Reviewed Ripes, Logisim-evolution, QFluentWidgets and Qt model/view docs for design patterns; original implementation only, no third-party code/assets or dependency imported in this increment. Added shared NavigationRail to Computer and Logic labs: 13 top-level pages accessed through labeled high-DPI SVG navigation, live sync with existing pages and learning deep links, persistent per-lab compact fallback with original tabs, keyboard list navigation, theme and RTL support. No duplicate pages or engines. Added new icons, shared rail styles and regression cases. Previous motion checkpoint exact-head CI was still running at initial inspection; current CI and native visual review pending. No translator, installer or release changes. Next: real visual QA, richer simulation diagrams and remaining curriculum, including cache/virtual memory/multiprocessors.


## Live architecture canvas redesign
Owner explicitly requests a contemporary, visually exceptional simulator, not a legacy industrial UI. Replaced the old three-card instruction summary with a layered interactive architecture canvas: seven modeled common-bus sources, recorded selector/value, actual source and explicit load/write highlights, register values and before/after changes, memory access address/value, dedicated ALU control and I/O/control state panels. Native timing-group picker, previous/next inspection, focus canvas toggle preserves CPU execution controls. Recorded events only; inspecting earlier groups does not change CPU state, partial instruction groups are displayed as they execute. Short 240 ms event-driven pulse respects reduced motion; no electrical path or dedicated ALU connection inferred. Original Qt vector painting, no external dependencies or duplicated models. Tests authored for actual fetch/read/ALU controls, partial execution, focus and offscreen render. Previous motion/navigation CI pending at initial inspection; exact current CI and native Windows visual review pending. Next: refine circuit canvas and waveform visualization, expand remaining textbook models. No academic translator, installer or release changes.


## Procedural visual identity and continuation checkpoint
Owner authorizes useful technologies, plugins/skills and generated artwork, with live/code-driven visuals preferred and static artwork only where it adds clear value. Implemented single original vector M/circuit mark in ui/brand.py, shared by multi-size app/window icon, splash and 44px workspace header. Theme-aware gradients and plain/compact variants; 360ms result-driven pulse after actual RTL/ASM translation success/failure, no idle loop, reduced-motion snap and hide cancellation. This is UI feedback, not hardware activity. No raster or external asset added; prior generated concept images not committed or used in runtime. Added SVG validation, geometry and UI tests. Exact prior verified green head adbe584; subsequent motion/navigation/canvas checks still running at initial inspection. Current CI and native visual review pending. Canonical handoff docs/CONTINUE.md and beta scope docs/BETA_PREVIEW.md added. No version bump, release, installer, academic translator or new dependency.


## Phase Aperture and first multiprocessor model
Owner rejects M-letter branding. Replaced geometry in the shared vector source with non-letter opposed angular signal arcs and a central diamond (Phase Aperture); all existing size/theme/splash/feedback consumers inherit the change. Generated raster artwork optional, not required or imported. Chapter 13 first interactive model: four queued masters, one shared 64×16 RAM, fixed or rotating priority, actual one-word read/write per ideal cycle, per-master service/wait counters, live grant canvas and trace. 34 catalog routes across all 13 indexed chapters, still partial book coverage. New pure model tests (priority, continuous contention, visibility, rejection) and GUI regression authored. Motion head f02f517 both runs green, navigation run 45479351841 green; newer exact-head results pending at inspection. Native review and Windows executable remain unverified. No academic translator, installer, release or new dependency changes. Reference: Mano 3rd ed. ch.13 sections 13-2/13-3; https://studylib.net/doc/28115266/manuel-computer-system-architecture-by-morris-mano-- .


## Interactive waveform analyzer
Replaced the existing static sampled trace with a live analysis viewport over the same ClockedCircuit model. Stable absolute event indices across the bounded 64-sample deque; 8/16/32/64 visible samples, scroll position, follow latest, mouse/keyboard cursor and actual historical values, rising-edge markers only where preceding sample is retained. CSV exports all retained actual samples, not just viewport; no electrical timestamps or inferred timing. Historical inspection never changes the live circuit. Theme-aware vector rendering, no idle animations or new dependencies. Pure analysis and GUI regressions authored; current CI pending. Native visual review and verified Windows artifact still outstanding. No academic translator or release changes.


## Chapter 12 cache laboratory
Added one functional 32-word cache above the existing MemoryArray (1024 x 16), 4-word blocks, 1/2/4/8 ways, LRU/FIFO, write-back or write-through with write-allocate in both modes. Valid/dirty/tag and actual data, decoded 10-bit word addresses, deterministic eviction and flush, exact word traffic and hit/miss statistics. Existing Logic Memory & bus inspector gains bilingual cache page, vector address field visualization, selected line and backing-RAM comparison, conflict example and bounded transaction trace. Configuration changes reset the entire demonstration (including RAM). No actual CPU cache integration, byte addressing, physical timing, multilevel hierarchy or coherence. Added mapping, replacement, dirty eviction, invalid input and 16 deterministic randomized oracle test configurations plus GUI route test; exact-head CI pending. 35 learning entries, all 13 chapters represented but partial. References: https://www.cs.cornell.edu/courses/cs3410/2025sp/notes/caches.html and https://notes.cs61c.org/content/caches-ii/fully-associative/ . No translator, release or installer changes.


## Chapter 12 associative and virtual memory
Added functional 8×8 masked CAM (all valid matches, lowest-index priority) and one demand-paging model: 256 virtual words, 64 physical words using existing MemoryArray, 16-word pages, four frames, 2/4-entry exact associative TLB with LRU, FIFO/LRU page replacement, actual dirty-page writeback and reload, invalidation on eviction. Integrated bilingual nested CAM/virtual memory page in existing Logic Memory & bus inspector; actual page table, frame owners, TLB and trace, vector address path, demo. 37 learning routes. Tests authored: exhaustive four-bit masked comparison (4096 cases), four randomized paging oracle configurations, dirty eviction, invalid input, GUI routing. No real OS, memory protection, multiprocess, CPU integration or electrical timing. Both canvas head dac6bea workflows 45480455602/45480443205 verified green; newer exact-head CI and native visual review pending. No translator/release/installer changes.


## Serial framing and receive buffering — Chapter 11
Implemented ideal aligned serial bit slots: 5–8 data bits LSB first, none/even/odd parity, one/two stop bits, deterministic single-bit corruption, real receiver shift accumulation, start/parity/stop error flags, and valid-frame insertion into the existing CircularFIFO (four entries). Bad frames are discarded; a valid frame received when full is dropped with overrun. Completion notifies the existing IRQ3 latch even for errors/overrun (coalesces while pending). Bilingual I/O subpage with code-drawn TX/RX waveform, per-slot trace, manual step, explicit paced playback/pause and immediate completion, queue contents. Playback stops when hidden; no physical timing claim. Config/reset clears the demonstration including queue. 38 learning routes across all 13 chapters. Tests authored for 24 legal configurations/2880 payload cases, corruption, overrun, IRQ, invalid inputs and GUI. Latest verified canvas dac6bea both runs green; later CI pending at inspection. No real UART sampling, electrical serial, baud recovery, CPU integration, translator, release or installer changes.

Serial playback guard: refuses to start paced playback while hidden; regression shows the dialog, switches to Interrupt, checks the timer stops and the partial frame survives, then resumes completion. No idle/background timer. Exact-head CI remains pending.


## Crossbar and bilingual checkpoint
Owner explicitly reconfirmed bilingual parity: all new user-facing explanations, controls, diagnostics and accessibility labels in Persian and English; Persian shell RTL, technical register/binary/hex and diagrams LTR. Preserve language across restarts; both-language tests required, native review still pending. Added 4×4 crossbar over existing MemoryArray (four 16-word banks), common Request/validation/priority order with shared bus, independent per-bank arbitration, fixed or rotating priority, one queue head per master, actual reads/writes, simultaneous transfers across banks and head-of-line blocking. Crosspoint canvas distinguishes requested and granted switches; explicit bilingual labels, queue/wait and throughput counts, deterministic demos and trace. Existing Computer multiprocessor page groups shared bus and crossbar with stable routes. 39 catalog entries across 13 chapters. Tests authored for all 256 head destination combinations per policy, parallel/conflict, fairness, visibility and both-language UI. Prior procedural brand head 441d94c both workflows 45483609692/45483592655 green; newer CI pending at inspection. No electrical timing, coherence, translator, installer or release changes.


## Synchronization experiment and beta convergence
Added deterministic two-processor shared-word increment lab, unlocked read/increment/write versus atomic test-and-set protected critical section. Uses existing MemoryArray, explicit local registers, lock owner, blocked acquisition, release, actual modular 16-bit writes, manual scheduler and alternating schedule. Code-drawn state canvas and localized trace; existing multiprocessor tab and stable learning route, 40 entries. Tests authored for all 20 unlocked interleavings, 96 randomized locked schedules, wraparound, invalid input and both-language UI. Prior exact-head waveform and first multiprocessor each have one successful workflow (45485174201 and 45484353471); other runs, latest CI and native review pending. No real CPU threads, OS mutex, memory-ordering or coherence claim. No installer dispatch, translator or release changes.


## Beta quality checkpoint: actual visual route evidence and functional pin states
Owner reaffirmed international conventions, original high-quality visuals and scientific accuracy. Added numeric 0/1 state labels at functional gate terminals in both ANSI-style and IEC-style drawings; terminal and inversion-bubble roles are separately tagged for geometry regressions (not package pin numbers). Explicit RTL/LTR dialog direction in Learning Center, Computer and Logic labs; technical editors and schematics retain LTR. Added regression for all supported gate/arity/style combinations and both-locale route/document preservation. Expanded existing CI screenshot script to render each unique learning route in English and Persian dark theme, with Learning Center images and a JSON manifest mapping all 40 catalog entries per locale to actual images, dimensions and SHA-256. Existing three-theme editor/selected lab captures retained. Capture is automated offscreen evidence, not manual visual approval or formal IEC/IEEE certification; other themes for every route, native scaling and accessibility review remain open. Latest observed cache workflow 45485766455 green, counterpart pending; other latest CI pending. No installer dispatch, publication, new dependency or translator changes.


## Beta correctness and localization: real translation path
Corrected virtual-memory canvas: TLB hit uses a distinct bypass to physical address, resident TLB miss uses page table, page fault visits simulated backing storage with dirty writeback/load indication. Active routes are derived from completed model events, not an invented timing sequence; inactive paths dashed, labels distinguish bypass, fault and load. Localized CAM match/priority, paging counters/status, cache hit/miss and traffic, serial format and start/parity/stop/overrun errors and counters; technical hex controls explicitly LTR, crossbar wait/request labels localized. Added both-language transaction-feedback test for the three real paging cases, cache hit/miss and serial parity error. Existing scientific models unchanged. Prior CI still pending at inspection; latest cache run 45485766455 success, no latest exact-head pass or native visual acceptance claimed. No new dependencies, installer or translator changes.


## Post-merge visual review increment
PR #9 merged into main as 9eb19971b91af8f218988a0fb9ba294eb1155603 on 2026-11-25. Both pre-merge exact-head runs 45491944270 and 45491959562 succeeded. Post-merge main run 45511520586 succeeded on Windows and Ubuntu: 928 passed, one PytestRemovedIn10Warning each; actual desktop preview capture and upload succeeded, artifacts 14978228331 (Windows) and 14976968147 (Ubuntu). Source integration only; no installer/release or native visual acceptance.
New branch quality/beta-visual-review starts from verified main. Removed the iterator parametrize deprecation identified in logs. Added developer-only offline index.html to screenshot artifacts: all 13 chapters, side-by-side en/fa route captures, original-image links and other three-theme captures. Validate full entry/locale coverage, route identity, PNG header dimensions and SHA-256; fail capture if evidence is inconsistent. Tests authored for missing/duplicate/incorrect route, image, hash, dimensions and missing file. No screenshot pixel review or formal certification claimed; new CI pending. No runtime dependency, academic translator or packaging/release changes.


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

## Repository layout integration

The layout migration is reconciled with current main, including the classroom and release evidence handoffs. The verification workflow checks the migrated entry points and Windows freeze/install/launch/uninstall directly against the branch. Workspace tests explicitly dispose their Qt trees after each test so repeated theme application does not accumulate closed widgets. The academic translator is byte-identical to main.

Initial migrated-source validation passed 1,215 tests on each of Windows and Ubuntu. The package job exposed an existing notice-collection failure when long vendor metadata was serialized as email headers. The collector now preserves the installed metadata text directly. Packaging also checks the raw standalone translator blob on the Windows checkout.


## Mano RTL engine — verified all-track checkpoint (2026-11-30)

The decoder-qualified Mano RTL engine repair has been merged to Main, Stable and Beta. Exact merge commits, Windows/Ubuntu test counts, Setup/Portable candidate runs and remaining release gates are recorded in [RTL_ENGINE_AUDIT.md](RTL_ENGINE_AUDIT.md).

The acceptance matrix covers all seven memory-reference instructions, twelve register-reference instructions and six I/O instructions; direct/indirect addressing; D0-D7 decoder qualifiers; D7 I' / D7 I / D7' I control groups; fetch/decode; exact timing and SC termination; and strict rejection of incomplete or ambiguous RTL.

The classroom source is the independent standard-library-only `rtl_translator.py`, now annotated in Persian, with `docs/RTL_TRANSLATOR_CLASSROOM_FA.md` as the companion presentation guide. Public releases remain gated on physical Windows acceptance, signing and dependency redistribution/notice review. Current Windows x64 CI artifacts are development candidates only.


## Guided bitwise constant masks — 2026-12-01

Independent Gen 2 branch: extend explicit guided conversion with constant bitwise masks (&/∧, |/∨, ^/⊕). Original lowering performs one full 17-bit E:AC right-rotation cycle with per-bit edits using only CIR, CLE and CME, preserving initial E and all memory, at most 49 instructions. No claim of timing/PC/SC/interrupt equivalence. Preserve strict mode, reject scratch and malformed expressions, and show bilingual effects in UI and annotated export. Independent local Python vector model passed 3,145,728 state/mask/operator checks (not a Rust execution). Rust regression adds exhaustive input values for eight masks, every mask with four boundary states, and selected actual machine-word execution. Fresh CI and integration with #253–#256 required; no release claim.


Integration update: reconciled guided bitwise branch against merged #253 (f0e0216) while retaining both workspaces and all draft/transfer guards. Native smoke now checks a literal XOR-with-mask sequence through the real IPC and verifies annotated-only UI export. Fresh combined-head CI required; earlier standalone Rust/browser/parity/general success does not establish integration acceptance.


## Gen 2 RTL QA hardening — PR #305 merged (2026-12-03)

Merged into `develop/nextgen-v2` as `d8092b1001ebf58ac3686e42cfd26355a85e18da`.

### Engineering changes

- Timing-label diagnostics now report the original source column, accounting for indentation and Unicode subscript timing digits.
- Regression tests cover physical source-line mapping across BOM, CRLF, comments, semicolon-separated shorthand groups, untimed microsteps and timed fetch/decode blocks.
- All 32 blocks in `examples/textbook_decoder_qualified.rtl` are mutated one at a time to a different valid decoder qualifier; every contradictory form must be rejected with `RTL_DECODER_MISMATCH`.
- Guided runtime offset, power-of-two shift and scratch-backed add/subtract/multiply output is assembled and executed through the actual Basic Computer. The test runs 224 CPU programs and checks AC plus the documented E/scratch effects.

### Exact-head evidence

- Cross-engine RTL parity passed on PR head `65b91252201ee276e4687f075135624dedb6b5a2`: [run 47141934361](https://github.com/mohammadrezamie/mano-studio/actions/runs/47141934361), evidence artifact [15742997715](https://github.com/mohammadrezamie/mano-studio/actions/runs/47141934361/artifacts/15742997715), SHA-256 `f795945c6b61aabbbb3153c2b4062fdb083a21bdf82a4ea854cc55de07509a72`.
- Existing repository regression passed on Windows and Ubuntu: [run 47141934365](https://github.com/mohammadrezamie/mano-studio/actions/runs/47141934365). Each OS passed 414 targeted Mano RTL tests and 1,783 complete repository tests.
- Gen 2 Rust core passed on Windows and Ubuntu: [run 47141934476](https://github.com/mohammadrezamie/mano-studio/actions/runs/47141934476). New source-map, diagnostic, 32 decoder-mutation and actual CPU tests passed on both.
- PR-head Windows NSIS package, lock integrity, installed WebView smoke and uninstall passed: [run 47141934384](https://github.com/mohammadrezamie/mano-studio/actions/runs/47141934384). Review artifact [15745089298](https://github.com/mohammadrezamie/mano-studio/actions/runs/47141934384/artifacts/15745089298) is temporary and is not the landed download.

### Post-merge verification and remaining gates

- The merged commit's Rust core passed again on Windows and Ubuntu: [run 47145395818](https://github.com/mohammadrezamie/mano-studio/actions/runs/47145395818).
- The merged commit's Windows packaging workflow is still running: [run 47145395973](https://github.com/mohammadrezamie/mano-studio/actions/runs/47145395973). Do not update the public download ledger from a PR artifact; wait for this landed-branch artifact.
- First public release is not published. PR #301 still requires physical Windows 11 interactive Save/Cancel/overwrite/Persian-path/extension/error acceptance as specified in `docs/NATIVE_SAVE_ACCEPTANCE.md`.
- Update Center PR #287 is stale and overlaps the native Save As changes in PR #301. Reconcile/rebase it only after the Save As branch is accepted and integrated.

### Gen 2 startup keyboard isolation and desktop smoke

The splash and quick tour keep the underlying workspace out of keyboard focus and the accessibility tree. A first packaging run for this change reached the native CPU smoke stage but both Setup and Portable failed there. The pre-existing probe could navigate by synthetic clicks while the splash or tour was still open; subsequent real focus checks require an unlocked workspace. The smoke-only probe now waits for the splash, dismisses the tour through its existing control without persisting that choice, and starts workspace tests only after the lock clears. Ordinary launches still present onboarding. The browser regression runs the actual probe JavaScript against the built workbench with mocked native replies; it does not replace the exact Windows smoke or clean Windows release acceptance.

### Gen 2 guided integer literals

The guided expression parser accepts Persian and Arabic-Indic decimal digits alongside ASCII digits. Fixed addresses, instruction notation and strict modes are unchanged. Regressions cover radix and width errors, original diagnostic columns, no implicit token joining, AC/E execution, and a deterministic 768-expression digit-variant matrix. This is scoped arithmetic input support, not arbitrary RTL execution.

### Gen 2 compact BSA and I/O transfer order, 8 December 2026

Compact RTL accepts either textual order for BSA's branch/save pair and for the INP/OUT data-and-flag pair, provided the transfers share one comma-separated group. BSA's repeated addresses still have to agree and the I/O instructions still need the corresponding flag clear. Canonical Assembly-to-RTL output and timed control rules are unchanged. The Rust suite includes all 8,192 BSA address/mode combinations and rejects mixed addressing, wrong flag controls and sequential splits. Offline Chromium exercised the real Rust conversion and export in both directions. Fresh Windows CI is required; no public release changes.


## Gen 2 — cross-layer virtual-to-cache pipeline (2026-12-13)

Merged checkpoint #697 (`17f05a7`) completed all four exact-head workflows: Tests, React workbench, Windows x64 Portable and Windows desktop packaging. A new forward transformation extends Chapter 12: a single virtual request sequence is run through the native paging engine; its validated stable physical-address sequence is passed to the existing native cache engine. Each request's address and resulting word are checked across the two traces. The learning view exposes VA/VPN/offset/PFN/PA and cache tag/set/word-offset, TLB hits, page faults, cache hits/misses, RAM word traffic and semantic frame/line changes; it can compare 1/2/4/8-way caches. It caps inputs at four unique resident pages because only four physical frames exist and the cache engine has no frame invalidation protocol. The two engines have separate zero-initialized RAM, so this is a chained educational model, not a single unified memory or physical timing simulator. The feature branch includes focused helper tests and bilingual browser tests; exact-head CI remains pending. Graphify was queried, but its promoted snapshot is partial and predates the current source. No release or installer changes.


## Gen 2 — cross-layer pipeline implementation details

Added `MemoryHierarchyLab` in the existing Learning Academy. It composes the current native `trace_virtual_memory` and `trace_cache` commands: validates the VM trace with the same validator as the standalone lab, derives stable physical addresses, feeds those exact addresses into the cache engine, validates the cache trace with the existing CacheLab validator, then cross-checks the observed word per access. A pure helper rejects syntax/range errors, more than four distinct VPNs, page eviction/frame reuse and cross-layer address/value drift. The bilingual UI shows VA→VPN/PFN→PA→tag/set/offset, TLB/page/cache outcomes, hit/fault rates, RAM word traffic and semantic page/cache changes; comparison runs all 1/2/4/8-way configurations against the same translated stream. Tests added to the existing test command and browser suite. Qualification is pending exact-head CI. This is chained educational modeling with separate zeroed memories, not unified physical RAM or real CPU timing.


## Cross-layer pipeline — focused helper check

The exact committed helper and test sources were executed in an isolated V8 adapter: 3 test bodies, 21 assertions passed. This is a focused JavaScript check only, not the Node test command, browser suite, Rust core, or Windows package. The browser suite now includes an English/Persian Playwright case using native IPC fixtures for the virtual-to-cache chain, four associativity runs, page-limit rejection without IPC, and corrupted-cache-response rejection. Full exact-head CI remains pending. No release changes.


## PR #698 initial build failure and correction — 2026-12-13

The first exact-head workflow attempt exposed one unmatched JSX closing wrapper at the end of `MemoryHierarchyLab.tsx`. React build failed, so React/browser, Windows Portable and Windows desktop packaging were blocked before their functional stages. Removed the extra wrapper in the next commit; this is a source syntax correction only. The isolated helper check remains 21 assertions; no full Node/browser/Rust/Windows pass is inferred. Re-run all applicable workflows on the corrected exact head. PR #698 remains draft and unmerged.


## PR #698 browser fixture correction

The four-way comparison correctly resets the trace cursor to step one; the new Playwright case was adjusted to seek to the last request before asserting the corresponding `010` physical/cache address. This is a test expectation correction, not a production behavior change. Await fresh exact-head CI.


## PR #698 — exact-head first functional results

On head `6cdfba4d69e21030e98f0ed44eb1d099a8a832d6`, complete repository regression passed on both Windows and Ubuntu; React TypeScript/Vite build passed; Windows x64 Portable preview passed. Browser suite result: 228/229 passed. The new composed memory pipeline browser test passed in both English and Persian, as did multiprocessor tests. The only browser failure was an existing academy quick-navigation count hard-coded to 13; the new memory-hierarchy entry correctly makes it 14. Windows NSIS preview packaging was still running at inspection. Follow-up fixes update the stale expectation, add a conflict trace proving associativity changes cache outcomes, and localize the new technical labels and status values in Persian. A fresh exact-head CI cycle is required.


## PR #698 — strengthened cache-associativity evidence

Updated the browser fixture to use a deterministic conflict trace: VA `00`, `20`, `40`, `00` maps to PA `00`, `10`, `20`, `00`. Under the current eight-line/four-word-block model, direct-mapped and 2-way have four misses; 4-way and 8-way have three misses then a hit. Assertions read the exact comparison cells rather than parsing concatenated row text. Persian parity was improved for cache terminology, address-field names, hit/miss/fault/resident statuses and changed-state labels. The existing quick-nav count assertion is corrected from 13 to 14; chapter count remains 13. Run a fresh full exact-head qualification.


## PR #698 — comparison scope and actual native integration evidence

Previous exact head `310720a3b887c324d6add1f9db888cdf694c6934` passed repository, Portable and Windows desktop workflows; React had 228/229 successful tests and the only failure was the comparison cursor mismatch (run 49101356834). Added explicit prefix/whole-run scope, labeled hit/miss bars, physical frame mapping and selected cache-line/word inspection without new IPC calls. Strengthened bilingual replay tests and added actual Rust cross-layer integration tests (literal conflict/dirty writeback, 1,024 seeded configuration/trace combinations with 256 requests and independent effective-memory oracle). This exercises both existing native engines, not the browser fixture. Exact-head tests pending; no claim of unified RAM or page replacement coherence. Graphify index stale/partial; current code verified directly.


The cross-layer boundary now rejects preallocated future pages, loss of a previously resident frame, inconsistent first-access fault/write/writeback flags, malformed owner/page arrays, more than 256 requests and inconsistent hit/read traffic. Its four pure test bodies passed 300 assertions in a V8 adapter against the exact authored sources (JSON cloning for plain fixture values). The adapter is not Node, Rust, React or Chromium; full exact-head qualification remains required.


## Gen 2 — CPU recorded-bus cache replay (2026-12-13)

A separate stacked transformation on PR #698 connects the Computer workspace to the existing native cache engine. It seeds the full 4096-word CPU image, replays up to 8192 exact recorded accesses with value validation, and preserves the standalone 1024-word model. New compact IPC and a lazy bilingual UI expose prefix/full scope, four mappings, access-kind hit rates, traffic, selected-clock address fields and hotspots. Authored native independent word-oracle and actual CPU integration tests, JS mutation/boundary tests and bilingual Playwright coverage. Qualification pending; not hardware timing or CPU state modification. Graphify consulted, stale main-only index documented. No installer or public release changes.


### Focused verification and handoff

Exact source at `80d98003a9be8ddb90a4ce976bf9d91254d93bfe`: four JS test bodies passed 4,146 assertions in an isolated V8 test adapter, including every prefix of the 8,192-event maximum. The standalone new Playwright file parsed and registered its test in the adapter; it was not run in Chromium. Added native IPC shape/value rejection and exact maximum-capacity tests. Upstream #698 at `b348daf2a6fccf94442a8273c76511a5768fb37b`: repository Tests, cross-engine parity, Rust core and Portable succeeded; React and Windows desktop still running at inspection. The new dependent branch must remain separate until both upstream and combined exact-head checks pass. No version promotion.

### Forward workbench: native Save keyboard return

A delayed native save could disable its own focused control and leave keyboard
focus on the page after the request finished. RTL input, Assembly input, both
translation output exports (including annotated guided Assembly), and Computer
source now recover the still-applicable Save control only when focus was lost.
A different focus target or workspace keeps ownership. The file bridge, byte
snapshots, warning text, destination selection, and revision safeguards are
unchanged. The bilingual compiled-browser regression exercises success,
cancellation, rejection, another focused control, and switching workspaces.
Installed Windows validation and release qualification are separate.

### Forward workbench: portable export suggestions

Check reserved Windows basenames on the final shortened stem, not only the
original filename. Keep the 255-byte budget and do not duplicate the guided
marker on re-export. Compiled-browser fixtures exercise bounded ASCII and
Unicode imports with unchanged drafts, results and warning annotations.
A separate generated filename matrix was checked by the real Rust suggestion
validator; it did not open a native dialog or touch a user file.
