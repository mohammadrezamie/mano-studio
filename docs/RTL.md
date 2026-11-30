# Provisional RTL dialect
RTL is register transfer notation, not a universal programming grammar. Confirm instructor examples before freezing. This is instruction-level shorthand, not arbitrary hardware microcode. Mano Basic Computer: 4096 x 16-bit words; 12-bit AR/PC, 16-bit AC/DR/IR/TR, 8-bit INPR/OUTR, E carry, SC timing counter.
One statement per line; blank lines and comments (# or ;) allowed; case insensitive keywords; whitespace between tokens optional where unambiguous; accept ←, <-, = as assignment, never strip spaces inside identifiers or numbers. UTF-8, CRLF/LF. Numeric addresses are hexadecimal 000–FFF; symbolic operands such as X or LOOP are preserved for later assembler resolution. A symbol must be a valid identifier, contain at least one non-hex character or underscore, and not shadow a Mano register/control name (AC, AR, DR, PC, etc.); all-hex tokens longer than three digits are rejected. Document explicit decimal syntax if added. No eval. Use anchored token patterns, report line/column and expected syntax; no silent partial export on errors.
| RTL | ASM | HEX example |
|---|---|---|
| AC ← M[100] | LDA 100 | 2100 |
| AC ← AC + M[101] | ADD 101 | 1101 |
| M[102] ← AC | STA 102 | 3102 |
| AC ← AC ∧ M[100] | AND 100 | 0100 |
| AC ← 0 | CLA | 7800 |
| AC ← AC + 1 | INC | 7020 |
| AC ← ¬AC | CMA | 7200 |
| PC ← 100 | BUN 100 | 4100 |
| S ← 0 | HLT | 7001 |
These are semantic shorthand: ADD also changes E; LDA uses DR internally. Document side effects. Arbitrary transfers such as AR ← PC are not directly expressible as assembly; reject unless a proven equivalent sequence exists. Do not promise universal RTL translation.
The translator now recognizes all 25 named instructions. Symbolic operands are preserved, but label definitions and ORG/END/DEC/HEX directives are not reconstructed by the converter. Two-pass assembler resolves symbols and validates address range. Simulator must model 16-bit wrap, carry, PC, memory, halt and supported instructions; distinguish instruction-level from timing-level simulation.
Example: memory[0x100]=5, memory[0x101]=3; LDA 100, ADD 101, STA 102, HLT yields memory[0x102]=8. Program starts at 000. Tests: spacing variants, case, malformed tokens, bounds, unsupported transfers, carry and source mapping.

## Full canonical templates
| ASM | RTL example |
|---|---|
| AND | `AC ← AC ∧ M[100]` |
| ADD | `AC ← AC + M[100]` |
| LDA | `AC ← M[100]` |
| STA | `M[100] ← AC` |
| BUN | `PC ← 100` |
| BSA | `M[100] ← PC, PC ← 100 + 1` |
| ISZ | `M[100] ← M[100] + 1, IF M[100] = 0 THEN PC ← PC + 1` |
| CLA | `AC ← 0` |
| CLE | `E ← 0` |
| CMA | `AC ← ¬AC` |
| CME | `E ← ¬E` |
| CIR | `E:AC ← CIR(E:AC)` |
| CIL | `E:AC ← CIL(E:AC)` |
| INC | `AC ← AC + 1` |
| SPA | `IF AC[15] = 0 THEN PC ← PC + 1` |
| SNA | `IF AC[15] = 1 THEN PC ← PC + 1` |
| SZA | `IF AC = 0 THEN PC ← PC + 1` |
| SZE | `IF E = 0 THEN PC ← PC + 1` |
| HLT | `S ← 0` |
| INP | `AC[7:0] ← INPR, FGI ← 0` |
| OUT | `OUTR ← AC[7:0], FGO ← 0` |
| SKI | `IF FGI = 1 THEN PC ← PC + 1` |
| SKO | `IF FGO = 1 THEN PC ← PC + 1` |
| ION | `IEN ← 1` |
| IOF | `IEN ← 0` |

For all seven memory instructions, use `M[100]` in place of effective address `100` for indirect mode, e.g. `AC ← M[M[100]]` -> `LDA 100 I`. BSA/ISZ repeated address tokens must match apart from case/spacing. Effective address is latched before execution; ISZ condition is evaluated after 16-bit increment. PC denotes post-fetch PC; PC arithmetic is 12-bit, AC/memory arithmetic 16-bit. SPA includes zero. CIR/CIL rotate combined 17-bit E:AC. These are provisional instruction-level templates, not verbatim book microoperations. Unsupported syntax is rejected.

## Optional reverse import (not the assignment)
The optional ASM → RTL direction in the shared main editor reconstructs canonical RTL for named instructions and direct/indirect hexadecimal or symbolic operands using instruction_catalog; verifies each generated line with the standalone forward translator. Label definitions, ORG/END/DEC/HEX, arbitrary combined bits and empty input are rejected rather than silently losing address/data information. Comments/formatting are not reconstructed. Choose file opens the input file and converts immediately; Export RTL writes a separate output file. Direct text input and the same guided instruction builder work in either direction. Switching direction requires confirmation for modified input and starts a fresh document. The RTL symbol pad is forward-only; reverse-mode builder accepts typed symbolic operands. Original ASM is not modified by conversion or export; explicit Save input can update it. The standalone RTL core remains dependency-free and preserves symbolic operands. Errors preserve existing document; message details currently English. Tests authored, CI pending.


## Timed and untimed microoperation input

The forward translator accepts both instruction-level RTL and Mano Basic Computer
microoperation sequences. A timing label such as `T0:`, `T1:` or `T2:` is optional.
The same sequence can be written without timing labels. `←`, `<-` and `=` are
accepted assignment operators; keywords are case-insensitive; spaces around
registers, brackets, commas and ALU operators are ignored where unambiguous.
Multiple transfers on one timing step may be separated by commas, for example
`IR ← M[AR], PC ← PC + 1`. Comments and blank lines remain supported. Multiple complete microoperation cycles may be placed in one file; each cycle ends at `SC ← 0`, after which a new `T0` sequence may begin. Control-function timing labels such as `R′T₀:`, `D₀T₄:` and `D₁T₅:` are accepted too. Unicode subscript digits and prime marks are normalized. The decoder group may be written in textbook form as `D₀, ..., D₇ ← Decode IR(12–14)`.

The sequence recognizer currently lowers complete, unambiguous patterns:
- Fetch/decode transfers (`AR ← PC`, `IR ← M[AR]`, `PC ← PC + 1`,
  `D0...D7 ← Decode IR(12-14)`, `AR ← IR(0-11)`, `I ← IR(15)`) are treated as control plumbing, not emitted as opcodes.
- `DR ← M[AR]` followed by `AC ← AC + DR` becomes `ADD X`; the accompanying `E ← Cout` and `SC ← 0` control transfers are recognized.
- The same memory read followed by `AC ← AC AND DR` becomes `AND X`.
- The same memory read followed by `AC ← DR` becomes `LDA X`.
- `M[AR] ← AC` becomes `STA X`; combined with the preceding ADD pattern,
  the example sequence emits `ADD X` then `STA X`.
- Recognized complete BSA and ISZ microoperation patterns emit `BSA X` and `ISZ X`.
- `I ← IR(15)` loads the mode bit but does not by itself imply indirect addressing; only the actual pointer fetch `AR ← M[AR]` adds the `I` operand suffix.

`X` is a symbolic effective-address placeholder when the source only provides
`IR(0-11)` / `AR` and contains no literal address. Define `X` in the consuming
assembly program or replace it with a concrete 12-bit hexadecimal address.
The translator never invents an address.
The same sequence lowering also covers the register-reference and I/O microoperations in Mano Tables 5-3 and 5-5: CLA, CLE, CMA, CME, CIR, CIL, INC, SPA, SNA, SZA, SZE, HLT, INP, OUT, SKI, SKO, ION and IOF. It accepts apostrophe complement notation (for example `AC ← AC'`), parenthesized bit selections such as `AC(15)` and `AC(0-7)`, the three-transfer CIR/CIL forms, and the paired INP/OUT flag transfers. `E ← Cout` is accepted as ADD's carry side effect. Decoder outputs `D0...D7 ← Decode IR(12-14)` and `SC ← 0` are treated as control sequencing, not emitted as separate opcodes.

Important semantic boundary: valid datapath transfers are not automatically
Basic Computer instructions. For example, `DR ← AC`, `E ← AC(15)` or an ALU
operation using a DR value that was not fetched from memory may be valid
microoperations but have no standalone Mano ISA opcode. The app now parses
these forms and reports `MICROOP_NO_EQUIVALENT` with the exact transfer rather
than misreporting malformed syntax or generating a guessed assembly program.
A general-purpose compiler from arbitrary microcode to ISA assembly is not
possible for sequences that have no equivalent instruction-level behavior.


## Bidirectional file conversion

Forward: `python rtl_translator.py input.rtl -o output.asm`

Reverse: `python -m mano.translation.asm_to_rtl input.asm -o output.rtl`

Both directions support all 25 canonical Mano Basic Computer mnemonics. The reverse direction accepts hexadecimal addresses (000–FFF), symbolic operands such as X or LOOP, and the optional indirect suffix I. It rejects label definitions and origin/data directives because they cannot be reconstructed from instruction lines alone. Generated RTL is checked by the forward translator before export. Both CLIs reject using the same path for input/output and preserve existing output on invalid input.

Round-trip tests cover all 25 mnemonics, direct and indirect forms of all seven memory-reference instructions, address boundaries, symbolic operands, mixed programs, GUI file import/export, invalid input and output preservation.
