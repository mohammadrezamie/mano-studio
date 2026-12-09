# RTL ISZ execution matrix — 2026-12-07

P0 verification under #246. This test-only checkpoint is independent of pending parser PRs #471 and #472. It translates literal direct/indirect ISZ RTL, checks the exact emitted mnemonic and machine word against independent constants, and executes the word through the real Basic Computer.

- 262,144 architectural states: 65,536 memory values × two addressing modes × two instruction addresses (FFE and FFF). Expected increment and PC are calculated independently modulo 65536 and 4096. Check AC/E preservation, neighbor memory, instruction memory and indirect pointer.
- 48 clock-level scenarios: six boundary values × two addressing modes × two PC boundaries × two E values. Verify the DR increment, write at T6 only, SC reset and skip after increment.
- These are authored scenarios, not passed results. Require fresh exact-head Rust tests on Windows and Ubuntu. No production code, dependencies, release assets or updater changes.
