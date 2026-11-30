# Mano Studio RTL-to-Assembly Engine Audit Report

**Audit date:** 2026-11-30  
**Reference architecture:** M. Morris Mano, *Computer System Architecture* — Basic Computer  
**QA branch:** \`qa/rtl-engine-audit-2026-11-30\`  
**Pull request:** #135  
**Verified source commit:** \`ee31b375aefbfd1f11c4a3ae3beb76832abea575\`

## Executive result

The RTL-to-Assembly engine and its bilingual workspace integration pass the audited regression suite on both Ubuntu and Windows. A fresh Windows x64 portable build and Setup installer were also built, launched, installed, smoke-tested and uninstalled successfully.

This is a verified **development candidate**, not a public GitHub Release or a Stable release.

## Test report

| Measure | Ubuntu | Windows |
|---|---:|---:|
| Pytest tests passed | 1,406 | 1,406 |
| Failed | 0 | 0 |
| Skipped | 0 | 0 |
| Warnings | 1 | 1 |
| Desktop preview capture | Passed | Passed |

- Cross-platform PR workflow: run **46339209311**, commit \`be37ee1\`.
- Windows package workflow: run **46339200254**, same commit; its full regression run also reported **1,406 passed**.
- Matrix executions: **2,812 passing test executions** across the two operating systems.
- The single warning is an unrelated \`DeprecationWarning\` in \`tests/test_collect_notices.py\` for an abstract \`locate_file\` method. It did not fail the suite.
- No skipped or failed tests were reported by these final runs.

The acceptance suite includes the 7 memory-reference instructions, direct and indirect forms, all 12 register-reference instructions, all 6 I/O instructions, T-labelled and untimed microprograms, instruction boundaries, aliases, whitespace stress, malformed input, semantic ambiguity, CLI/file handling and Persian/English workspace import/translate/export.

## Root-cause analysis

### 1. Conditional PC increment was mistaken for an internal microoperation

The mode detector searched a complete \`IF ... THEN PC ← PC + 1\` line for an unconditional internal PC increment. That caused instruction-level skip templates and literal-address ISZ templates to enter the microprogram recognizer. The recognizer then treated valid skip instructions as incomplete microoperation sequences.

**Repair:** the detector now separates the conditional portion before testing for an independent PC transfer. A condition on the internal DR register remains a microprogram/ISZ signal.

### 2. ADD could be accepted without its carry side effect

A sequence containing \`AC ← AC + DR\` could be lowered to ADD even when \`E ← Cout\` was absent or occurred in another microstep.

**Repair:** microoperation-level ADD now requires \`E ← Cout\` in the same ALU microstep. Its source order within that step is irrelevant because the assignments are simultaneous. A memory read and its consumer cannot occupy the same microstep: parallel RTL would consume the old DR value.

### 3. Memory-reference and control-flow recognition overlapped

The earlier recognizer could identify the PC branch part of BSA as an additional BUN, and an indirect branch written as \`PC ← M[address]\` could lose the indirect bit.

**Repair:** BSA's store/increment/branch shape is recognized as one instruction; the branch component is not emitted a second time. A memory-sourced PC transfer preserves indirect BUN semantics.

### 4. Incomplete and partial RTL could be over-interpreted

Register-reference execution context was too dependent on a narrow fetch/decode spelling, and partial datapath transfers could be promoted based on a matching fragment.

**Repair:** the IR preserves operations, conditions, decoder markers, timing and source order. Recognition now checks the relevant fetch/decode context, execution step, read-before-consume order, simultaneous side effects and instruction boundary. Unproven sequences return diagnostics rather than guessed Assembly.

### 5. Diagnostics and formatting were inconsistent

Several error columns pointed to the start of a line rather than the offending expression; Unicode prime/subscript and decoder spellings were not normalized consistently before parsing.

**Repair:** normalize Unicode timing/decoder notation before tokenization and relocate diagnostics to the source expression. Error codes distinguish syntax, unknown registers, invalid slices, incomplete expressions, unsupported operators, timing order, partial sequences and missing ISA equivalents.

## Repaired defects and semantic safeguards

- All seven memory-reference instructions are covered in direct and indirect forms, including indirect AND.
- Register-reference and I/O recognition checks the execution step rather than translating isolated internal transfers.
- CIR/CIL require the shift and both carry-bit transfers in the same microstep, preserving old AC/E values.
- ADD requires its same-step carry output.
- ISZ tests the incremented DR value after write-back.
- BSA stores the old PC at the old effective address, increments AR in the store microstep and branches using the incremented AR later.
- Indirect addressing requires the pointer fetch \`AR ← M[AR]\` after the address field is loaded; the I bit alone does not imply indirect mode.
- Fetch/decode transfers are control plumbing and are not emitted as separate Assembly instructions.
- Repeated time labels are permitted for simultaneous operations; conflicting writes are diagnosed. Gaps are allowed; decreasing timing labels are rejected.
- Failed translations cannot be exported as successful Assembly.

## Accepted syntax and aliases

| Purpose | Accepted forms |
|---|---|
| Assignment | \`←\`, \`<-\`, \`:=\`, \`<=\`, \`=\` |
| Logical AND | \`AND\`, \`∧\`, \`&\` |
| Complement | \`AC'\`, \`AC′\`, \`¬AC\`, \`~AC\` |
| Bit index | \`AC(15)\`, \`AC[15]\` |
| Bit range | \`AC(0-7)\`, \`AC[0:7]\`, \`AC[7:0]\` |
| Memory | \`M[AR]\`, \`M [ AR ]\`, \`M[100]\` |
| Indirect memory | \`M[M[100]]\` (one level) |
| Timing | \`T0:\`, \`T 3 :\`, \`t3:\`, \`T10:\`, \`R′T₀:\`, \`D₁T₄:\` |
| Decoder | \`D0-D7\`, \`D0...D7\`, \`D0, ..., D7\`, \`Decode IR\` |

The detailed grammar and error-code reference is in [RTL.md](RTL.md). The standalone engine and compiler pipeline are described in [TRANSLATOR.md](TRANSLATOR.md).

## Explicit limitations

- Arbitrary microcode is not necessarily reducible to a Basic Computer ISA instruction. Valid datapath transfers without a proven instruction equivalent remain diagnostics.
- OR/XOR are not operations in Mano's Basic Computer ISA.
- More than one level of indirect memory nesting is not supported.
- Symbol definitions, assembler labels/directives and symbol resolution are outside the forward translator's scope.
- When the input only contains \`AR ← IR(0-11)\`, the operand is not known. The engine emits \`X\`; it must not invent distinct \`X\`, \`Y\`, \`Z\` symbols from instruction order. Therefore the three-block TEST 032 fixture correctly yields \`LDA X / ADD X / STA X\` unless explicit addresses or a symbol table are supplied.
- Incomplete, ambiguous or unsupported RTL is not forced into Assembly.

## Windows x64 development build verification

**Build workflow:** run **46339200254**, commit \`be37ee1\`.

| Check | Result |
|---|---|
| Full Windows regression suite | Passed — 1,406 tests |
| PyInstaller portable build | Passed |
| Frozen portable application smoke test | Passed |
| Inno Setup x64 installer build | Passed |
| Install from generated Setup executable | Passed |
| Run installed application smoke test | Passed |
| Uninstall and verify executable removal | Passed |
| SHA-256 sidecars | Generated and independently checked |

Both uploaded smoke reports contain \`PASS\`. The install workflow explicitly reports: “Install, frozen application smoke test, and uninstall passed.”

Verified files:

| Artifact | File | SHA-256 |
|---|---|---|
| Setup | \`ManoStudio-Setup-v0.3.0-dev.1-x64.exe\` | \`02df3c64dcca48ccddac25ba204427a9b7cb6d362574434828c51f5de09baca2\` |
| Portable | \`ManoStudio-v0.3.0-dev.1-Windows-x64.zip\` | \`555edb370e7f2ff9f0b86d1a21a1556b940c8a1ed8fa35566fd59277aa645050\` |

GitHub Actions artifacts (14-day retention):

- Setup and build evidence: [ManoStudio-Windows-x64-development](https://github.com/mohammadrezamie/mano-studio/actions/runs/46339200254/artifacts/15341570886)
- Portable and build evidence: [ManoStudio-Windows-x64-portable-development](https://github.com/mohammadrezamie/mano-studio/actions/runs/46339200254/artifacts/15341114329)
- Installed and portable smoke reports: [installed-smoke-report](https://github.com/mohammadrezamie/mano-studio/actions/runs/46339200254/artifacts/15341351768)

The Setup and portable artifacts are development candidates, not signed public releases. This audit did not produce a 32-bit Windows, macOS or Linux installer and did not publish a GitHub Release.


## Second-pass semantic hardening — PR #136 (merged)

PR #136 is merged into main at `946cab8a402201909ec647ddbec8433a262f1245`. The final code head was `419f1aadb6f91220fb2a1be34f3dedf67973c11d`.

### Exact-head validation

- Tests workflow [46347659064](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347659064): **1,469 passed on Ubuntu and 1,469 passed on Windows; 0 failed, 0 skipped, 0 pytest warnings**.
- Windows development package workflow [46347653309](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309): Portable build, frozen smoke, Setup build, install, offline launch smoke and uninstall all passed.
- Setup: [artifact ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309/artifacts/15344364273), containing `ManoStudio-Setup-v0.3.0-dev.1-x64.exe`; ZIP SHA-256 `cf651f2e9b1bab8d9cb41810f364e7e5cee40f451d2a4beebf68085b0d35d251`.
- Portable: [artifact ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309/artifacts/15344931846); SHA-256 `651afba2c3e6c9c53eda3537f0b3cbb42b12e3d6af421a45b85b2f2d336ba453`.
- Installed smoke evidence: [report artifact](https://github.com/mohammadrezamie/mano-studio/actions/runs/46347653309/artifacts/15344903179).
- The pytest warning from the test-only `Distribution` fixture was removed by implementing `locate_file`. Remaining Node deprecation notices originate from GitHub Actions runtime dependencies, not pytest or the Mano application.

### Semantic safeguards

The second pass validates fetch ordering, effective-address readiness, indirect pointer dereference order, ISZ read/increment/write separation, BSA store/AR increment simultaneity and later branch, conflicting untimed parallel writes, and canonical indirect Assembly output `LDA I X` while retaining legacy input compatibility.

The seven-transfer fixture in `examples/non_equivalent_microoperations.rtl` remains a negative semantic case. `E ← AC(15)` changes the architectural E flip-flop. `CLA` clears AC but does not clear E, so reducing the entire sequence to `CLA` is unsound. PR #134 was closed unmerged; the regression `test_isolated_AC_clear_inside_incomplete_microprogram_is_not_assumed_to_be_CLA` protects the no-fabricated-Assembly behavior.

### Release boundary

The generated Setup/Portable artifacts are development candidates, not public Stable or Beta releases. They are Windows x64 only and unsigned. Independent physical-Windows acceptance and native dependency provenance, redistribution, corresponding-source notice and signing review remain separate release gates.

Stable and Beta are divergent branches and received separate, scoped backports: [Stable PR #146](https://github.com/mohammadrezamie/mano-studio/pull/146) merged as `17ab5b1b572c018f4f86c08cfaeeb97080538862`; [Beta PR #147](https://github.com/mohammadrezamie/mano-studio/pull/147) merged as `705802580ab30792e158b2f50642ff3f8369af0d`. Track-specific application code, dependencies and installer steps were preserved.


## Decoder qualifier preservation follow-up

The timing prefix is parsed into an explicit `ControlQualifier` record rather than reduced to a timing integer. This retains D0-D7 identity, decoder complement, I/R mode and mode complement. D7 I' T3 and D7 I T3 are distinct instruction classes; D7' I T3 is the indirect pointer-fetch control function. D0-D6 execution fragments are independently recognized only when their exact decoder-specific transfer sequence and SC terminator are present.

Dedicated regression coverage lives in `tests/test_decoder_qualified_microoperations.py`. It exercises all 25 instruction families, direct/indirect fetch cycles, decoder-only fragments, control-group mismatch rejection, timing and parallel-transfer constraints, formatting aliases and reproducible example fixtures.


## Full decoder-qualified Mano engine integration — 2026-11-30

### Merged source checkpoints

| Track | Pull request | Merge commit |
|---|---|---|
| Main | [#145](https://github.com/mohammadrezamie/mano-studio/pull/145) | `61afbb42672cf0fd53fa9d7c48f4926ce7940d1a` |
| Stable | [#146](https://github.com/mohammadrezamie/mano-studio/pull/146) | `17ab5b1b572c018f4f86c08cfaeeb97080538862` |
| Beta | [#147](https://github.com/mohammadrezamie/mano-studio/pull/147) | `705802580ab30792e158b2f50642ff3f8369af0d` |

### Exact-head regression results

| Track | Targeted RTL tests | Full Windows suite | Full Ubuntu suite |
|---|---:|---:|---:|
| Main | 359 | 1,641 | 1,641 |
| Stable | 326 | 2,064 | 2,064 |
| Beta | Included in full verification | 2,636 | 2,636 |

All listed test runs completed with zero failed tests.

- Main tests: [run 46379512697](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512697)
- Main Windows Setup: [run 46379512694](https://github.com/mohammadrezamie/mano-studio/actions/runs/46379512694)
- Stable tests: [run 46381039848](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039848)
- Stable Windows candidate: [run 46381039761](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381039761)
- Beta full verification: [run 46381055470](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055470)
- Beta development installer: [run 46381055418](https://github.com/mohammadrezamie/mano-studio/actions/runs/46381055418)

### Deliverables and classroom support

- The standalone `rtl_translator.py` remains the only RTL-to-Assembly engine and uses only Python's standard library.
- Persian comments were added to the engine's classes and functions.
- `docs/RTL_TRANSLATOR_CLASSROOM_FA.md` provides a Persian explanation of the pipeline, control qualifiers and textbook semantic rules.
- `examples/textbook_decoder_qualified.rtl` and `.asm` are reproducible fixtures covering all 25 instruction families, direct/indirect memory paths and the register/I/O groups.
- CI runs focused RTL tests before the complete repository suite on Main and Stable.

### Release boundary and known limitations

The three tracks now contain the verified engine correction. The Windows x64 Setup/Portable artifacts are CI candidates, not public GitHub Releases. They are unsigned and retained as workflow artifacts; they are not a substitute for independent physical-Windows acceptance, signing, dependency redistribution and source/notice review. No 32-bit Windows, macOS or Linux installer was produced. Unknown operands remain `X` unless literal addresses or a symbol-resolution stage are supplied. Unsupported or ambiguous microcode is rejected rather than guessed.
