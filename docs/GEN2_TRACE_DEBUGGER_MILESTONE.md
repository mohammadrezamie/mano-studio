# Integrated Basic Computer debugger milestone — 10 December 2026

Refs #246, #573, #574, #575, #538/#539/#540. First consolidated implementation batch under the binding owner policy in AGENTS.md and BATCH_DEVELOPMENT_POLICY.md.

## Delivered scope

- Real native RTL/Assembly execution verification: all 65,536 machine words plus 8,174 repeated rejection scenarios after a completed instruction (#573), and 24,576 translated self-modifying programs across all starting addresses and both STA addressing modes (#574). Preserve the exact test blobs and existing all-25-instruction coverage ledger.
- A bilingual trace debugger indexes the existing immutable native trace once. Step to recorded instruction boundaries (including an explicitly partial last segment); inspect the actual fetched address/word, original source line when available, and every fetch/data read/write event. Click history rows to inspect the corresponding recorded clock. No second CPU or fabricated execution.
- A fetch stop and one data watch address with read/write/both filters support previous/next matching event and automatic playback pause. Stops occur **after** the recorded fetch/access, not before execution. They do not halt or modify the native CPU or its trace endpoint, and cannot resume computation beyond the bounded trace. Invalid addresses are ignored with localized feedback. No interrupt service or mutable debugger state is claimed.
- Integrate the independent register/flag bit inspector and native ADD lesson tests from #540's CPU portion. Preserve current native trace command and diagnostics; append the prior test module rather than replacing newer native code. Update Center changes from #541–#545 are intentionally excluded; preserve that parallel lane and reconcile the shared CPU files on its next integration.
- Preserve #575's bilingual original-source provenance behavior and native self-modifying program acceptance. Add actual installed navigation/watch/fetch assertions to that case. Add independent bilingual browser interaction tests and pure JS index/navigation tests using existing test entry points. Simulated transport tests do not establish native CPU execution.

## Qualification

The exact #573 word-domain test functions passed on Windows/Ubuntu; #574 core workflow reported success, with its exact log confirmation tracked separately. Previous individual runs do not qualify this integrated candidate. Execute applicable core, parity, general, workbench, native and packaging checks once after the complete batch. No local Rust or installed Windows execution in this chat runtime. Fresh CI and review required before merging; no release promotion or change to signing, updater gates, dependencies or workflows.

Graphify: main indexed 1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77; target Beta 8fb041b9b4db16de4f1640a56bd9792a89d88dd0. Scoped rank, CpuPanel impact and tests-for locate native trace, CpuPanel, CpuDataflow and Workbench; no direct indexed test links. Exact Beta source, existing memory index, UI tests, installed smoke and relevant PRs reviewed directly. Native file differs from #540's older base; only its test module is transplanted. No unrelated repository changes.

## Remaining scope

True live break-before-execution, resumable machine state, editable memory/registers, multi-marker debugger, interrupt service, longer traces and signed distribution remain separate capabilities. The present debugger is an honest bounded replay of actual native execution.
