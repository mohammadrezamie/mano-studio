# Native live Basic Computer debugging milestone — 10 December 2026

Refs #246 and #576. This is the next coherent implementation batch; it extends the already integrated-in-candidate trace debugger without changing the existing default Generate trace contract. Keep #576's ongoing validation evidence; do not merge an obsolete candidate independently of this successor without reconciliation.

## Actual implementation

- Native managed state owns one MicroComputer session, including memory, registers, timing state and original-source mapping. The initial AC, E, INPR, FGI and FGO are configurable; PC comes from the assembled program. Default one-shot trace uses the same native execution implementation and original 512-clock bound.
- Execute one clock, complete the current/next instruction, or continue in a selected batch of up to 512 clocks. A real stop at a selected PC occurs before T0, including at the first instruction. Continue bypasses the stopped address once; a later visit stops again. Single-step ignores the address stop.
- Session history is capped at 4,096 clocks, with explicit capacity, halt, unsupported word and pending interrupt outcomes. No unbounded loop, host execution, file access or network dependency. A new valid session replaces the old one; malformed assembly leaves the native slot intact.
- A monotonic session ID and per-request revision plus expected frame count reject stale requests, including a zero-clock stop. Session commands are serialized by the managed Mutex. UI detaches on editing/replacing source or failed/stale responses; history review never rewinds the live CPU. Native slot is bounded and replaced on next start; ending the frontend session detaches its cursor.
- Bilingual controls expose initial values, clock/instruction execution, address stop, continue, end and return to current endpoint. Existing recorded-history watchpoints are still replay-only. No claim of live data watchpoints, arbitrary state edits, interactive peripheral events or interrupt service.
- Source lookup is indexed by 12-bit address, with exact fetched-word comparison. The existing original-image semantics and actual RTL actions are preserved.

## Verification

Six independent native Rust tests cover configured I/O, pre-T0 stops, partial-instruction continuation, memory state preservation, repeated visits, stale and invalid requests, zero-clock duplicate rejection, bounded loops, halted and unsupported/interrupt terminal behavior, and identical one-shot/split trace results. Existing native arithmetic tests and all #576 independent execution matrices remain. Browser tests simulate IPC only to verify bilingual controls and exact request cursors. Installed smoke exercises actual native session from configured INP through STA, OUT and HLT, plus history protection.

Graphify main index 1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77; target #576 exact head 22ac0f1749839717e9b5cbc31fa79e176ac0c5ad on Beta 8fb041b9b4db16de4f1640a56bd9792a89d88dd0. Scoped rank, trace_cpu impact/tests-for and exact native/core/UI source reviewed. Main-only index lacks direct links for these newer files. No local execution claim; require fresh integrated Rust, parity, general, workbench, portable and native installer checks. No workflow, dependency, signing or published release changes; reconcile shared main.rs with independent updater work.

## Limits

This is bounded genuine native execution, not arbitrary backward execution or an unbounded debugger. Only initial register/I/O configuration is editable. The current model refuses enabled pending interrupts rather than servicing them. Native session memory is process-local, not persisted as a .mano file. No public release until all acceptance gates pass.
