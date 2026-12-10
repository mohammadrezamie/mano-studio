# Textbook interrupt cycle and guided native interrupt lab

10 December 2026. Refs #246, #578, #579. Substantial architecture milestone extending the live device/watch candidate, without changing the existing default non-interrupt execution contract.

## Architecture and compatibility

- Opt-in MicroComputer::with_interrupts enables synchronous interrupt request latch R and temporary register TR. Existing MicroComputer::new and Computer::step remain fail-closed on pending enabled interrupts, preserving existing callers and independent execution matrices. One-shot trace defaults are unchanged except for additive register fields.
- Normal T3 and later sample the pre-edge IEN and FGI/FGO state. ION does not latch a request on the same enabling edge; IOF and INP can latch one from the prior state. Latched R cannot preempt an unfinished memory-reference instruction. It remains set until RT2.
- RT0: AR ← 0, TR ← PC. RT1: M[AR] ← TR, PC ← 0. RT2: PC ← PC + 1, IEN ← 0, R ← 0, SC ← 0. No instruction fetch or synthetic memory read; normal handler assembly begins at 001. Hardware does not fabricate a handler, and programs must provide their own return via BUN I 000. AC, E, IR, DR and device flags are preserved through the interrupt cycle.
- Native live commands accept an optional start configuration flag; all existing guards, capacity and device/watch semantics stay intact. A pre-fetch breakpoint does not claim to stop before an interrupt's non-fetch cycle. The return-address write is observable by the real live memory watchpoint.
- Trace frames explicitly identify interrupt cycles. The register inspector exposes R/TR; the clock and RTL view distinguish RT0–RT2, include request latching, show TR-to-memory transfer and avoid a false assembly source link. History navigation indexes interrupts separately from completed instructions and records the actual bus write.
- Guided bilingual lab uses the exact main/handler assembly, safely prompts before replacing an existing draft, and explicitly starts the native session with input 42, FGI set and FGO clear. Eight checkpoints are compared with actual recorded frames, not a second emulator or fabricated results. Manual device changes disable the guided comparison. The learner can seek to each recorded checkpoint.

## Verification

Independent core regression covers 12,288 return-address/flag cases, literal RT0–RT2 register and memory transitions, ION delay, IOF/INP/OUT pre-edge sampling, request persistence through multi-clock LDA, service routine input/indirect return and default fail-closed behavior. Native session test covers watchpoint on saved PC, partial interrupt resume, source identity and breakpoint before the resumed main instruction. Workbench unit and bilingual transport regressions distinguish real interrupts from instruction fetches. Installed acceptance executes the real native 28-clock program and checks the eight educational milestones, separate instruction/interrupt counts, source attribution and TR bus path. No execution claim until fresh applicable CI completes.

Reference: existing independently exercised legacy implementation in mano/architecture/simulator.py and tests/test_microevents.py, particularly test_ion_samples_pre_edge_and_interrupt_latches_at_t3 and test_pending_request_survives_until_interrupt. Ported behavior into the primary Rust engine; legacy Python is unchanged.

Graphify main index 1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77; scoped rank, exact MicroComputer impact and tests-for inspected; exact #579 source and legacy reference verified. Parent #579 remains under qualification; this larger successor must preserve its work. No unrelated Home or Update Center changes, no dependency/workflow/signing changes, no public release. The service model is optional in native microcycle execution; no claim of interrupt support in independent instruction-only Computer::step, arbitrary asynchronous device timing, or full RTL compiler interrupt support.
