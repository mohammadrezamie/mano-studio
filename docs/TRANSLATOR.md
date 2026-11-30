# RTL-to-Assembly translator — engineering guide

## Academic core

rtl_translator.py is the standalone academic deliverable. It uses only the
Python standard library, imports no GUI/simulator/project modules, and can be
copied and executed independently:

    python rtl_translator.py input.rtl -o output.asm
    python -m pytest -q tests/test_translator.py tests/test_translator_isolation.py

The desktop workspace calls the public translate(text) function. GUI code
does not contain a second copy of the conversion rules.

## Compiler pipeline

The engine is organized as a conservative compiler, not a static collection of
sample-input lookups:

1. **Input normalization** — normalize Unicode subscripts, prime marks, dashes,
   case, arrow aliases, bit-range notation and insignificant spacing.
2. **Tokenization** — identify optional T/control labels, split top-level
   comma/semicolon statements, preserve source line numbers and keep decoder
   ellipses intact.
3. **Parsing** — build typed intermediate records for transfers,
   conditional skips and decoder markers. Parse assignments and IF/THEN
   conditions separately.
4. **Structural validation** — validate registers, slices, memory addresses,
   delimiters, timing order and conflicting simultaneous writes.
5. **Semantic analysis** — identify instruction boundaries at SC ← 0,
   distinguish fetch/decode plumbing from execution, and validate operation
   order and same-step requirements.
6. **Instruction recognition** — lower only complete, proven Mano patterns.
   Direct/indirect addressing and the architectural side effects are preserved.
7. **Assembly generation** — emit ordered instructions with source-line
   mapping. Any diagnostic prevents successful export.

## Intermediate representation

- **MicroOperation**: source line, optional timing value, destination,
  normalized expression, original statement and source order.
- **ConditionalSkip**: source line, optional timing value, condition subject,
  tested bit value and source order.
- **DecodeMarker**: source line, optional timing value and source order.
- **ParsedBlock**: ordered operations, conditions, decoder markers, diagnostics
  and whether timing labels were present.
- **Instruction**, **Diagnostic** and **TranslationResult** form the stable
  public result API consumed by the GUI and CLI.

The parser does not execute Python expressions, evaluate user code, or use
eval. A syntactically valid operation is not automatically an instruction.

## Important semantic checks

- Fetch/decode transfers are not emitted as opcodes.
- The I bit alone does not imply indirect addressing; the actual pointer fetch
  AR ← M[AR] is required.
- ADD recognizes AC ← AC + DR only after the corresponding memory read and
  requires E ← Cout in the same microstep, independent of source ordering.
  A same-step DR read and consume is rejected because parallel RTL would use
  the previous DR value.
- ISZ tests the incremented DR value, not the original memory value.
- BSA stores the old PC at the old effective address, increments AR in that
  microstep, then branches using the incremented AR.
- CIR/CIL accept the textbook three-slice form
  (CIR: AC[0:14] <- AC[1:15], AC[15] <- E, E <- AC[0];
  CIL: AC[1:15] <- AC[0:14], AC[0] <- E, E <- AC[15]) and compact SHR/SHL
  notation. The shift and both carry-bit transfers must share one microstep;
  the old AC/E values are sampled simultaneously.
- A sequence containing only internal fetch/control or datapath transfers
  returns a diagnostic instead of fabricated Assembly.
- X is used only when the source contains an instruction address field
  (IR(0-11)) but no literal address or symbol table. Distinct X/Y/Z names
  cannot be inferred from identical address-field transfers.

## CLI and file safety

The CLI reads UTF-8/UTF-8-BOM input and writes UTF-8 Assembly only if
TranslationResult.ok is true. It rejects input/output path identity,
including hard-linked paths, and leaves an existing output untouched on
invalid input or file errors.

## Diagnostics

See the [RTL syntax and error reference](RTL.md#diagnostics-and-error-reference) and the [comprehensive engine audit report](RTL_ENGINE_AUDIT.md).
Important codes include MICROOP_SYNTAX, MICROOP_UNKNOWN_REGISTER,
MICROOP_INVALID_SLICE, MICROOP_INCOMPLETE_EXPRESSION,
MICROOP_INVALID_CONDITION, MICRO_TIMING_ORDER,
MICROOP_NO_INSTRUCTION, MICROOP_NO_EQUIVALENT, ADDRESS_RANGE and
UNSUPPORTED_RTL. Every diagnostic includes a source line and column.

## Regression and GUI verification

The regression suite is parameterized and keeps literal expected Assembly
strings independent of the GUI catalog. It covers the 25 named instructions,
direct/indirect addressing, timed/untimed microoperations, formatting aliases,
multi-instruction boundaries, malformed/ambiguous inputs, file CLI isolation
and actual workspace import/translate/export in Persian and English.

Run the full cross-platform suite with:

    python -m pip install -r requirements.txt -r requirements-dev.txt
    python -m pytest -q

The GitHub Tests workflow runs on Ubuntu and Windows, including Qt offscreen
smoke and desktop preview capture. A passing converter unit suite is not by
itself proof that a newly packaged installer was built or installed; package,
installed smoke, offline behavior and owner visual acceptance are reported
separately.

## Scope boundary

The engine recognizes complete, documented Basic Computer instruction
semantics. It is not a universal microcode-to-ISA compiler. Unsupported
operations and incomplete sequences remain diagnostics; they are never
silently ignored or replaced with guessed opcodes. The optional Assembly-to-RTL
path is a separate component and does not broaden the forward RTL grammar.


## Canonical Assembly operand convention

Indirect memory-reference instructions are emitted with the indirect marker immediately after the mnemonic: `LDA I 100`, `ADD I 100`, `BUN I 100`. The assembler and reverse translator also accept the historical trailing form (`LDA 100 I`) for backward compatibility, but newly generated Assembly always uses the prefix form.

The semantic recognizer requires each effective-address stage to finish before the next stage consumes it. Fetch address load, indirect pointer dereference, memory read, ALU operation, write-back and branch must not be collapsed into a single microstep when Mano's simultaneous-transfer semantics would read an old register value. ISZ read/increment/write stages and BSA increment/branch stages are explicitly checked.


## Decoder-qualified control functions

Every timing-prefix match preserves its decoder index, decoder complement, I/R qualifier and qualifier complement, source spelling, timing number, source location and statement order in the parsed intermediate representation. Semantic groups are classified as memory (D0-D6), register-reference (D7 I'), input/output (D7 I), or indirect pointer fetch (D7' I T3). The decoded qualifier is validated against the recognized operation; it is never discarded after parsing.

Decoder-qualified D0-D6 execution fragments are independently recognized using the exact Mano T4/T5/T6 templates. The recognizer requires ADD carry-out in T5, BSA's simultaneous store/increment at T4 followed by the PC transfer at T5, ISZ's read/increment/write ordering and zero skip at T6, and SC termination. Incomplete or decoder-mismatched fragments are rejected.


## Empty CLI input and output preservation

The public `translate()` API intentionally returns an empty successful result for empty or comment-only text so the editor can display an empty state. The standalone CLI refuses to export that result with `EMPTY_OUTPUT` (exit status 1). It does not create a new output file or overwrite an existing one. The isolated CLI regression also translates the complete decoder-qualified textbook fixture from a BOM/CRLF input file and compares every emitted Assembly line against the committed expected fixture.
