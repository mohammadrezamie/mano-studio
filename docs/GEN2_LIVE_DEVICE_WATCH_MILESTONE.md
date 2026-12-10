# Interactive native I/O and live data watch milestone

10 December 2026. Refs #246, #578. A substantial integrated batch after the verified live CPU debugger landed.

## Contract

- Native read/write/both data watch stops occur immediately after the matching clock, using real recorded memory bus access; instruction fetch is excluded. Indirect pointer reads are included. Continue resumes at the next clock; the pre-T0 address breakpoint remains independent.
- Native MicroComputer accepts a new input byte only at SC=0, while running and with FGI clear. It refuses to overwrite an unread byte. Output acknowledgement returns the outstanding byte and sets FGO only when FGO is clear at a running instruction boundary. These are explicit manual device actions, not CPU instructions or interrupt service.
- Device actions create separate bounded events with clock boundary, kind, byte and resulting register snapshot. No invented clock/frame, no mutation of the original initial image or prior CPU frames. Multiple events at one boundary are shown in order; the register inspector displays the last event snapshot for that boundary. Original clock dataflow remains the actual clock and a localized note explains the difference.
- Session generation, request revision and expected clock count guard device and watch commands. Device refusals are atomic. History viewing cannot mutate the live endpoint. The 4,096-clock and 8,192-event limits remain explicit. Pending enabled interrupts still stop honestly rather than simulating service.
- Bilingual controls offer input, output acknowledgement and live watch filter, plus a separate device event history. Existing default one-shot trace API and old live stepping command remain compatible; empty device history is omitted from serialization.

## Verification and limits

Three new native tests cover preserved clock count, latch and boundary guards, stale request rejection, ordered device snapshots, data/pointer read and write stops, exclusion of fetch, continuation and pending interrupt behavior. Independent browser transport fixtures verify bilingual controls and exact command arguments; actual installed smoke verifies INP, STA, OUT, a second input, HLT and clock history in the native application. Existing core and native suites remain. Fresh integrated core, parity, general, workbench, Portable and NSIS qualification required. No local execution claim.

Graphify main index 1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77; target landed Beta fce1f5ef169b6be97a83b18940f44f12148db242. Scoped rank, exact MicroComputer symbol impact and micro.rs tests-for used; weak indexed test links, direct source and regression inspection. #578 all six workflows passed; exact landed tree 535bf0f893b71ec7ee405d4876800dacb660ddd9 matches tested source. Separate Home workspace #577 and Update Center lanes are not modified.

Manual peripheral interaction only, no automatic devices, interrupt service, arbitrary register writes, or asynchronous native background execution. No new dependencies, workflows, signing, release publication or costs.
