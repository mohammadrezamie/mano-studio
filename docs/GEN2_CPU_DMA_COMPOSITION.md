# Cross-chapter CPU and DMA shared-memory adapter

Stacked on Chapter 13 candidate `30550208784d4c93853c2e4f7a0518033e21dd9b` (PR #608) to preserve its qualification. The new adapter operates the actual Basic Computer MicroComputer and its 4096-word memory: C executes one complete instruction with real T0–T6 trace; D grants one word (interleaved) or the remaining burst. Transfer directions share the same live RAM as instruction fetch, indirect access and CPU stores. The adapter rejects invalid descriptors, bounds the schedule to 128 actions, restricts DMA to instruction boundaries and preserves registers on DMA grants. It explicitly allows program-word overwrite at a boundary; unsupported CPU words or pending unimplemented interrupt fail closed. Completion is an educational event, not an IRQ. This is not hardware clock-level cycle stealing, arbitrary wiring, coherent DMA or a full peripheral controller.

Bilingual editable program, descriptor, schedule and watch list in the I/O Academy; actual CPU microoperations and transfer traces, watched words, completion and device output. Independent oracle authored for 64 schedules × 2 modes × 16 input pairs = 2,048 scenarios; literal burst/interleaved divergence (16 versus 10), CPU-to-device read after a store, invalid bounds and unsupported instruction rejection. Native IPC and both-locale browser fixture tests plus installed smoke stage 87. Counts are authored, not executed or passed in this session.

Graphify main index `1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77`: scoped rank, MicroComputer impact with exact symbol id and tests_for (three weak matches, no direct indexed tests). Reviewed exact branch microcycle and assembler code plus independent microcycle tests. Main-only index is not evidence for Beta; fresh integrated tests required. No dependency, signing, public release, or Stable changes. Remaining: generic module/project persistence, cycle-accurate DMA/IRQ coupling, and formal native visual/accessibility assessment.

## Same-tab draft recovery

The classroom lab keeps editable Assembly, transfer controls, the schedule,
and watch addresses across workspace navigation and a reload in the same
tab. Incomplete text such as an empty word count is preserved, but remains
invalid for execution and file export. Traces, device output, and live CPU
state are not restored. The checkpoint is neither a project file nor
permanent or cross-tab storage.

Home asks before a different CPU/DMA project replaces a recoverable draft.
Keep or Escape leaves the draft unchanged; Replace loads the project inputs
without running them. An identical draft can reopen without confirmation.
If the tab cannot keep its recovery copy, the lab warns before the user
leaves instead of presenting the older saved input as current.

## Verified DMA replay continuity

A replacement experiment or comparison does not hide the last verified
result while the native bridge is working. Both separately verified mode
replies are required before replacing a two-mode comparison; a refused
second reply cannot replace either half or the selected replay position.
Persian and English status text distinguish an earlier verified result from
a newly verified one. A successful single run replaces the comparison,
and editing the experiment inputs still clears incompatible history. These
are in-memory replay semantics; project files still contain inputs only.
