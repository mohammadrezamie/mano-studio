# Provisional RTL dialect
RTL is register transfer notation, not a universal programming grammar. Confirm instructor examples before freezing. This is instruction-level shorthand, not arbitrary hardware microcode. Mano Basic Computer: 4096 x 16-bit words; 12-bit AR/PC, 16-bit AC/DR/IR/TR, 8-bit INPR/OUTR, E carry, SC timing counter.
One statement per line; blank lines and comments (# or ;) allowed; case insensitive keywords; whitespace between tokens optional where unambiguous; accept ←, <-, = as assignment, never strip spaces inside identifiers or numbers. UTF-8, CRLF/LF. Numeric addresses are hexadecimal 000–FFF; symbolic operands such as X or LOOP are preserved for later assembler resolution. A symbol must be a valid identifier containing at least one non-hex character (or underscore); short all-hex tokens are addresses, and over-width all-hex tokens are rejected as out of range. Document explicit decimal syntax if added. No eval. Use anchored token patterns, report line/column and expected syntax; no silent partial export on errors.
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
The translator now recognizes all 25 named instructions. Symbolic operands are preserved, but label definitions and ORG/END/DEC/HEX directives are not reconstructed by this converter. Two-pass assembler resolves symbols and validates address range. Simulator must model 16-bit wrap, carry, PC, memory, halt and supported instructions; distinguish instruction-level from timing-level simulation.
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
The optional ASM → RTL direction in the shared main editor reconstructs canonical RTL for named instructions and direct/indirect hexadecimal or symbolic operands using instruction_catalog; verifies each generated line with the standalone forward translator. Label definitions, ORG/END/DEC/HEX, arbitrary combined bits and empty input are rejected rather than silently losing address/data information. Comments/formatting are not reconstructed. Choose file opens the input file and converts immediately; Export RTL writes a separate output file. Direct text input and the same guided instruction builder work in either direction. Switching direction requires confirmation for modified input and starts a fresh document. The RTL symbol pad is forward-only. Original ASM is not modified by conversion or export; explicit Save input can update it. The standalone rtl_translator.py remains dependency-free. Errors preserve existing document; message details currently English. Tests authored, CI pending.


## Timing-labelled microoperation input (classroom compatibility)

An optional timing label is accepted at the beginning of a line: `T0: `, `T1: `, ...; whitespace and letter case do not matter. The same source is accepted without labels. Labels are metadata and are not emitted into assembly.

The translator recognizes the exact seven-line Mano fetch + ADD + STA microprogram below, with or without timing labels, and emits the symbolic assembly `ADD X` / `STA X`:

```text
T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: DR ← M[AR]
T4: AC ← AC + DR
T5: M[AR] ← AC
T6: SC ← 0
```

This is a named, verified pattern—not a claim that arbitrary hardware microcode can be converted to the Mano Basic Computer ISA. In particular, standalone internal-register transfers such as `DR ← AC`, `AC ← AC + DR`, `AR ← IR(0-11)` or `E ← AC(15)` do not each have a one-to-one Basic Computer assembly instruction. Such sequences must be recognized as a complete known instruction/microprogram or reported as unsupported; the translator must never invent an approximate assembly result. The seven-line sequence in the classroom report (`AC ← 0`, `DR ← AC`, ...) is therefore not equivalent to the ADD/STA pattern and cannot honestly be assigned an assembly output without its intended semantics and operand/address source.


## Bidirectional conversion and verification scope

The application supports both directions for Mano Basic Computer's 25 named instructions:

- RTL → Assembly: `python rtl_translator.py input.rtl -o output.asm`
- Assembly → RTL: `python -m mano.translation.asm_to_rtl input.asm -o output.rtl`

Reverse conversion is canonical: it accepts named instructions, hexadecimal addresses (000–FFF) or symbolic operands such as X and LOOP, and optional indirect suffix `I`. It rejects label definitions, ORG/END, data directives, malformed operands and unsupported syntax rather than silently dropping information. The reverse output is checked by running it through the forward translator before it is returned. Both CLI directions preserve an existing output file on invalid input and reject using the same path for input and output.

The test suite checks all 25 mnemonics, direct and indirect forms for all seven memory-reference instructions, address boundaries 000/001/ABC/FFF, mixed multi-instruction programs, comments, malformed input, and forward → reverse → forward equivalence. This proves round-trip correctness for the documented canonical subset, not arbitrary assembly dialects or arbitrary hardware microcode.

Timing labels `T0:`, `T1:` ... are optional metadata. The recognized seven-step fetch + ADD + store microprogram is converted as a complete known pattern. Arbitrary internal transfers such as `DR ← AC`, `PC ← PC + 1`, `AR ← IR(0-11)` and `E ← AC(15)` are not independent Mano Basic Computer instructions. If no complete instruction pattern matches, they must be reported as unsupported; never guess a mnemonic.


### Internal microoperation diagnostics

A standalone register-transfer statement such as `DR ← AC`, `AC ← AC + DR`, `AC ← AC AND DR`, `PC ← PC + 1`, `AR ← IR(0-11)` or `E ← AC(15)` is classified as `UNSUPPORTED_MICROOP`, not as malformed syntax. These are datapath/control steps, not independent Basic Computer ISA instructions. The translator must see a complete known sequence or a canonical instruction-level expression before it can emit assembly.
