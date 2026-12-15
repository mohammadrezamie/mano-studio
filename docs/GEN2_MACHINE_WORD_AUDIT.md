# Native machine-word round-trip audit

Stacked on #707 exact 090152ebe4c8a39a33634948306514319082dd05; no change to frozen candidates or release policy. Uses existing independent assembler, reverse renderer and RTL matcher; no second opcode simulator. In forward direction audit emitted Assembly via freshly generated addressed RTL and recompilation (not proof that original RTL semantics are correct). In reverse direction audit the exact displayed RTL against original Assembly; do not silently substitute addressed/compact output or infer X. Listing scope compares executable word sequence, with explicit omitted data/layout. Full-program scope compares allocated addresses, words, data-versus-instruction kind and entry; label spelling and CPU execution/timing/interrupt equivalence not claimed. Source/encoding limits remain and listing comparison capped at 4096 words per side. Native structured error identifies reference/render/recompile/encode stage.

Shared bilingual on-demand audit in both translators; no background requests, source edits, automatic replacement, export changes or network. Validates native comparison rows, status, scope and entry before presentation; 20-row pages, differences filter and exact hexadecimal words; stale replies cannot revive old results. Guided outputs retain their existing non-single-instruction warning.

Independent literal Rust tests cover all 25 named instruction mnemonics, direct/indirect examples, both exact reverse modes, missing/different words, generic unresolved addresses, full image/data-kind/entry differences. Isolated V8 3 test bodies / 8623 assertions passed; browser syntax verified and actual bilingual scenarios added. Actual Rust/Node/Playwright/native packaging not yet verified. Graphify scoped to Mano, stale main index and exact current branch sources inspected. Retarget only after #707 integration.


Final grouped review adds 56 literal direct/indirect and boundary address cases, equal machine words with different data kind, entry-only differences, native IPC literal/blocked tests, and a background-thread (request-scoped) native worker so the UI thread is not blocked by multiple compiler passes. The UI validates contiguous listing sides without holes, identifies entry-only differences, and exercises full-program memory/data and contradictory status in both locales. Isolated V8 4 test bodies / 8627 assertions passed; browser syntax verified. Actual integrated native and browser qualification still required.


#707 exact integrated 284176fb11bc2439c16ad156a0d6852f61a83f6b passed all six checks, merged to 6c1ecb4e168dc15f5326ec6e395bcb5d1b0882ce; exact tested-to-landed diff empty. Preserve all five independent changed files since the original #708 stack base, including concurrent #709 project migration. Stacked Tests 49119969568 and parity 49119969587 passed. Full integrated qualification required.


Post-retarget classroom refinement: inspect exact 16-bit reference/rebuilt values, XOR mask and differing bit positions in either direction, without implying a missing word is zero or equating equal data bits with equal instruction/data kind. Focused V8 5 test bodies / 25018 assertions passed; browser syntax verified, native/Rust/Node/Playwright checks required. No extra native operation or dependency. This coherent refinement triggers qualification against the actual develop base after retarget.


## Classroom evidence export (forward development)

Both audit panels now offer explicit complete JSON/CSV report copy, including all validated rows rather than the visible filtered page, exact hexadecimal words, missing values, entry, omissions, data kind, XOR and bit positions. The report states that original RTL semantics, execution, timing and interrupt equivalence are not proven, and identifies the generated-versus-displayed RTL method. No user source text, network, automatic clipboard write, file-system capability or new dependency. Clipboard rejection exposes the full text for manual copy, with request invalidation when a translation changes or leaves the active panel. Tests include 4096 rows, entry-only mismatch, invalid replies and both UI languages. Graphify Mano a2b6e4f and current exact forward source consulted. Qualification pending; frozen release candidates untouched.


### Native Save As for report files

Adds separate audit_json/audit_csv export formats, four MiB report-only bounds (source and project bounds unchanged), existing native Windows Save As with exact extension and atomic byte verification. The UI offers Save report as a separate user action alongside clipboard copy, handles cancel/error, suppresses stale completion and duplicate clicks. The saved bytes are the complete validated report, not a filtered view. Rust tests check exact replacement bytes, Persian suggested name, format-specific limits, extension refusal and no temporary files. Browser mocks check both locales, JSON/CSV exact IPC payloads, cancellation and failure. This does not claim that a real Windows Save dialog was exercised for audit reports, and does not modify frozen release candidates.


### Native installed-WebView audit report qualification

The smoke path now runs real Rust audit IPC, independently checks a wrong-word comparison and unresolved address rejection, exercises the forward CLA/HLT audit and reverse symbolic listing with three omitted data words through actual WebView controls, and saves JSON/CSV using the smoke-only native atomic disk sink. A literal Rust oracle validates all JSON fields and exact CSV bytes including scope and omissions; separate counters ensure the existing source, CPU trace and normal export probes remain intact. Added negative mutation/order tests. This is native IPC and file-write evidence, not a real Windows Save dialog or clean offline installation. Dedicated no-bundle qualification on the existing runtime uploads no application or prerequisite payload. Graphify Mano a2b6e4f and current exact sources reviewed.

### Clipboard and native file consistency

The browser fallback textarea follows DOM newline normalization, so manual copy from the displayed textarea can use LF, while the native file export and direct clipboard write retain the canonical CRLF CSV. The browser regression independently asserts the full literal CSV payload and the LF textarea representation; JSON behavior remains unchanged. A synchronous clipboard-operation guard prevents overlapping copy/save requests, format changes and audit reruns while an explicit clipboard operation is unresolved. Existing stale-response suppression remains in place. No file-format, native oracle, size-limit or release behavior changed. Exact branch qualification required.

### Navigate large audits

Both translators show mutually exclusive counts for equal, changed bits, kind-only, added and missing words, with entry-point difference displayed independently. Jump directly to a decimal instruction row or hexadecimal allocated address (including Persian/Arabic digits); invalid or absent addresses never synthesize a row or change the active comparison. First/previous/next/last difference controls cross 20-row pages, and direct jumps may clear the differences filter to expose the requested row. A page/filter change clears hidden bit detail; focused navigation selects the real row. Full reports remain independent of filtering, navigation and selected row, with byte format unchanged. Independent exhaustive key/page checks and bilingual browser tests for sparse images, entry-only mismatch and cross-page navigation included. No new IPC or simulated equivalence claim. The combined candidate preserves both #729 and #728 history; exact integrated qualification required. Graphify Mano a2b6e4f consulted; newer files inspected directly.

## Check the listing size before rendering

The listing audit now validates and classifies Assembly once, then checks the 4096-instruction limit before it generates any optional addressed RTL. A syntactically valid oversized reference reports the audit limit, not a misleading generated-RTL limit. Malformed input still reports its original diagnostic and location. The existing output-size limit still applies when addressed RTL is actually needed; supplied RTL is recompiled unchanged. Complete-image scope, data/layout disclosure, exact words, conversion output and release packaging are unchanged.

## Keep verified evidence if a worker is interrupted

An active same-input recheck leaves the prior result, selected word and
filter visible with an explicit earlier-evidence label. Saving, copying and
switching report formats are blocked while the recheck runs. Only the
native interrupted-worker diagnostic (a valid `AUDIT_INTERNAL` with the
explicit `stage: "unknown"` marker) can retain earlier evidence after a
failure. The generic label for an absent or unrecognized stage is not that
marker. Semantic diagnostics and malformed replies remove the old result and
its export actions without changing the translated text.
Changing the source, displayed translation, scope or workspace still
invalidates stale results. A retained report has the same verified words, differences and limitations,
but its exported provenance is explicit: version 2 JSON records
`evidence_state: "earlier-verified"`, and CSV appends `report_version` and
`evidence_state` to each row. Suggested filenames include `-earlier`.
Successful current reports retain the exact version 1 JSON and CSV format.
The audit does not claim new success or broader equivalence.
