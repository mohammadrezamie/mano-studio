# Mano Basic Computer RTL input specification

This document defines the supported RTL subset for the standalone
**rtl_translator.py** engine. RTL is not a universal programming language:
only instruction-level shorthand and microoperation sequences with a provable
equivalent in Morris Mano's Basic Computer instruction set are converted.
Valid datapath operations that do not form a complete ISA instruction are
reported, not guessed.

## Architecture assumptions

- Main memory: 4096 words × 16 bits.
- AR and PC: 12 bits; AC, DR, IR and TR: 16 bits.
- INPR and OUTR: 8 bits; E, I, S, IEN, FGI and FGO: 1 bit.
- Effective addresses are 12-bit hexadecimal values, 000 through FFF.
- Addresses are case-insensitive and output in uppercase, zero-padded to three
  hexadecimal digits.
- A register name that also looks hexadecimal is not a literal address. Use `0AC` or `00E` for those fixed addresses, including inside memory brackets.
- UTF-8 input is supported, including a single leading UTF-8 BOM. The marker does not count toward the plain-source import limit. The Gen 2 workbench file pickers also open plain UTF-16 text with one explicit little- or big-endian BOM, including Assembly in Computer. The 1 MiB UTF-8 editor limit is measured after newline normalization. Windows CRLF is transport overhead, not extra source text. Before decoding, plain UTF-8 is bounded at 2 MiB plus a possible three-byte BOM; marked UTF-16 is bounded at 4 MiB plus its two-byte BOM. These are transport ceilings, not increases in the editor or engine limit. Unmarked text and Qt JSON projects remain UTF-8 only; invalid encoding, repeated markers, NUL characters, or over-limit data do not replace the current draft. The file pickers distinguish malformed UTF-8 or marked UTF-16 from unsupported UTF-32 and explain how to re-save the original source. File exports remain UTF-8. Gen 2 treats LF, CRLF and legacy standalone CR as physical line endings in RTL and Assembly, including files that mix them. A line comment does not hide the next physical row.

- In Gen 2, converted file suggestions keep valid Unicode letters and numbers from the source filename. The workbench adjusts reserved Windows device names and trims long suggestions without splitting characters or removing the output extension. The source file and its contents are not changed.

## Lexical rules and accepted aliases

| Purpose | Accepted forms | Notes |
|---|---|---|
| Assignment | ←, <-, :=, <=, = | ← is preferred. <= is an assignment alias, not a comparison operator. |
| Logical AND | AND, ∧, & | These forms are equivalent. |
| Complement | AC', AC′, ¬AC, ~AC | A single apostrophe/prime or unary complement. |
| Bit index | AC(15), AC[15], AC[۱۵], AC(₁₅) | Zero-based bit index; supported AC/IR selectors accept Persian, Arabic-Indic and Unicode subscript digits. |
| Bit range | AC(0-7), AC[0:7], AC[7:0], AC[۷:۰], IR[₁₂:₁₄] | Parentheses and brackets are accepted for supported AC/IR slices. |
| Memory | M[AR], M [ AR ], M[100] | Spaces around brackets are insignificant. |
| Explicit address base (Gen 2) | `HEX(AC)`, `DEC(۱۲۳)`, `BIN(١١٠٠١٠٠)`, `OCT(۱۴۴)` | Persian and Arabic-Indic digits are accepted within a single literal in a named radix. Hexadecimal letters remain ASCII. Bare addresses and the 12-bit limit are unchanged. |
| Indirect memory | M[M[100]] | One level of indirection is supported. |
| Time label | T0:, T 3 :, t3:, T10:, T۳: | Labels are optional. Persian and Arabic-Indic digits are supported in timing labels and in the separately documented selectors and decoder vector. |
| Control-time label | R′T₀:, D₁T₄:, D۷ I′ T٣ rB۱۰: | Prime marks and ASCII, subscript, Persian and Arabic-Indic label digits are normalized. Number tokens cannot be split by whitespace. |
| Decoder group | `D0-D7`, `D0...D7`, `D0, ..., D7`, `D₀ … D₇`, `D۰، …، D۷`, `D0, D1, D2, D3, D4, D5, D6, D7` | All denote the complete Mano decoder destination. The explicit list must contain exactly D0 through D7, in order, followed by the assignment operator. Persian, Arabic-Indic and subscript digits are accepted within the vector; the real decode and other fetch transfers are still required. |
| Decoder marker | Decode IR | May be used as a standalone decode marker. |
| Parallel transfer separator | `,` or `،` | Both commas keep transfers in the same step. |
| Sequential group separator | `;` or `؛` | Both semicolons start a new group. A timed group still needs its own label. |

Keywords and register names are case-insensitive ASCII. Unicode letters that case-fold into ASCII are invalid in code; the documented Unicode symbols and comments remain supported. Whitespace may vary around
operators, commas, brackets and parentheses, but whitespace inside an
identifier or numeric address is never deleted.
The Persian editor's symbol keyboard includes both localized separators beside
their ASCII counterparts. In either language, the digit row inserts ASCII
0–9, including where strict RTL needs those digits in numeric operands.
Example search matches either separator spelling without treating parallel
and sequential boundaries as interchangeable.

For standard translated Assembly with resolved operands and no known
round-trip omissions, **Send to Basic Computer** opens the CPU workspace.
Confirm before replacing the current draft. Cancel keeps the old draft and
trace, and only a changed program clears the trace. Transfer never runs the
program; choose **Generate trace** when ready. Guided output, unknown operands,
and known incomplete round-trip listings cannot be sent directly.


### Separators and comments

- A comma separates simultaneous microoperations in one untimed group or at
  the same explicit timing label. In Gen 2 microoperation modes, a leading,
  repeated, or trailing comma points to the comma that leaves a transfer
  empty, even after an inline semicolon. Invalid input produces no Assembly.
- In strict Gen 2 modes, a mismatched or extra closing delimiter points to
  that delimiter; a missing closer points to the unclosed opening delimiter.
  A delimiter pair cannot span simultaneous transfers.
- A semicolon separates sequential untimed statement groups when the text after
  it begins another recognizable RTL statement. Otherwise, it starts a trailing
  comment. An explicit shared T label is authoritative: transfers with the same
  T value remain simultaneous even if separated by semicolons.
- In Gen 2 strict timed input, semicolons on the same physical row are allowed
  only between **explicitly labelled** groups, for example
  `R′T₀: AR ← PC; R′T₁: IR ← M[AR], PC ← PC + 1`. Repeating a label is
  equivalent to splitting that microstep across physical rows. Use `#` or
  `//` for comments; an unlabelled or empty semicolon group is invalid. In all Gen 2 modes, the diagnostic for an empty sequential group selects the offending ASCII or Persian semicolon.
- # starts a comment to the end of the line.
- Blank lines are ignored.
- Several transfers may also be placed on separate lines with the same T label.

Examples:

    IR ← M[AR], PC ← PC + 1
    T3: AC ← 0 ; SC ← 0
    T3: AC ← 0
    T3: SC ← 0
    AC ← 0 ; this is a trailing comment

## Timing labels and instruction boundaries

Mano's sequence counter SC is 4 bits wide, so valid timing labels range from T0 through T15. Labels outside this range are rejected rather than treated as arbitrary software line numbers. Spaces between prefix terms are allowed, but keep the digits of each time or instruction-bit number together: `T 3` and `rB₁₁` are valid; `T0 3` and `rB₁ ₁` are not.

Timing labels are optional. A complete sequence with T0 through T6 and the
same sequence without labels have the same meaning.

- Labels must be nondecreasing inside one microprogram. Untimed transfers on
the same comma-separated group are simultaneous; semicolon-separated groups
and separate untimed lines are sequential and cannot be assumed to share a
microstep.
- Gaps are allowed; T0, T2, T10 is not rejected merely because T1 is absent.
- Repeated labels are allowed for separate transfers in the same microstep.
  Conflicting writes to the same destination at the same T value are errors.
- SC ← 0 terminates the current microprogram block. The next block is a new
  instruction and may restart at T0. If the reset carries an explicit T label,
  additional physical lines with that same T label remain in the same block and
  microstep; the next different T label starts the following block. For untimed
  RTL, the reset closes the block at the end of its source line.
- A timing label with no following transfer is incomplete.
- T labels are timing metadata, not Assembly symbols or instruction labels.

A timing prefix has one clock label and at most one instruction-bit selector. If a second clock or selector appears in the same prefix, the diagnostic points to the unexpected part in the original source instead of relocating the first clock or selector.

## Instruction-level shorthand

A plain T label can annotate shorthand. A decoder or control prefix otherwise
requires a matching control sequence. The legacy Python converter's standalone
`R′T₀: AC ← AC + M[address]` shorthand does not represent a Gen 2 fetch block.

The following forms represent the architectural behavior of all 25 named
instructions. These are compact instruction templates, not a claim that every
possible RTL program is convertible.

| Instruction | Canonical RTL shorthand |
|---|---|
| AND | AC ← AC AND M[100] |
| ADD | AC ← AC + M[100] |
| LDA | AC ← M[100] |
| STA | M[100] ← AC |
| BUN | PC ← 100 |
| BSA | M[100] ← PC, PC ← 100 + 1 |
| ISZ | M[100] ← M[100] + 1, IF M[100] = 0 THEN PC ← PC + 1 |
| CLA | AC ← 0 |
| CLE | E ← 0 |
| CMA | AC ← AC' |
| CME | E ← E' |
| CIR | E:AC ← CIR(E:AC) |
| CIL | E:AC ← CIL(E:AC) |
| INC | AC ← AC + 1 |
| SPA | IF AC(15) = 0 THEN PC ← PC + 1 |
| SNA | IF AC(15) = 1 THEN PC ← PC + 1 |
| SZA | IF AC = 0 THEN PC ← PC + 1 |
| SZE | IF E = 0 THEN PC ← PC + 1 |
| HLT | S ← 0 |
| INP | AC(0-7) ← INPR, FGI ← 0 |
| OUT | OUTR ← AC(0-7), FGO ← 0 |
| SKI | IF FGI = 1 THEN PC ← PC + 1 |
| SKO | IF FGO = 1 THEN PC ← PC + 1 |
| ION | IEN ← 1 |
| IOF | IEN ← 0 |

BSA, INP and OUT also accept the two transfers in reverse textual order
within the same comma-separated group. BSA still requires matching effective
addresses. A semicolon is sequential, not a way to split these compact
instructions. Assembly-to-RTL continues to generate the canonical forms above.

Compact BSA and ISZ also accept the unit increment with `1` first. The same
checks still apply to direct and indirect addresses, and ISZ requires its
zero test on the incremented memory value, in that order.

For the complete conditional skip action, `THEN (PC ← 1 + PC)`,
`THEN PC ← 1 + PC`, and `THEN PC ← PC + 1` describe the same increment
in compact, timed and untimed Gen 2 RTL. Grouping and operand order do not
relax the condition, decoder, clock, matching address or parallel-transfer
requirements. Reverse conversion retains the canonical register-first form.

### Direct and indirect addressing

For instruction-level memory templates, one nested memory reference denotes
indirect addressing for all seven memory-reference instructions:

    AC ← M[100]             -> LDA 100
    AC ← M[M[100]]          -> LDA I 100
    AC ← AC + M[M[100]]     -> ADD I 100
    AC ← AC AND M[M[100]]   -> AND I 100
    M[M[100]] ← AC          -> STA I 100
    PC ← 100                -> BUN 100
    PC ← M[100]             -> BUN I 100

For textbook-faithful microoperation sequences, the I bit is loaded from
IR(15) during T2 and the pointer fetch is conditional during T3:

    T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)
    T3: IF I = 1 THEN AR ← M[AR]

One pair around the complete pointer action is equivalent: `IF (I = 1) THEN
(AR ← M[AR])`. The timing, guard, pointer register and completeness requirements
remain unchanged; the trace still does not establish a numeric operand.

The conditional pointer fetch must follow both the address-field and I-bit
loads. When it is present, the emitted memory-reference instruction uses the
indirect marker. A direct path omits the pointer fetch and emits direct
addressing. The historical unconditional AR ← M[AR] form remains accepted as
an explicit indirect-path trace for backward compatibility; it does not model
the direct/indirect decision by itself. The I bit alone never proves indirect
addressing. Canonical output places I immediately after the mnemonic (for
example, LDA I 100). Legacy input with I after the address (LDA 100 I) remains
accepted for compatibility.

## Microoperation sequence recognition

If a timed document ends during a recognized fetch, the diagnostic identifies
the missing instruction read, decode, or execution after the last present
fetch step. A complete fetch by itself is not an Assembly instruction, and
adding an SC reset to fetch is not a substitute for execution.

A typical fetch/decode prefix is:

    T0: AR ← PC
    T1: IR ← M[AR], PC ← PC + 1
    T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)

Decode IR may be used instead of the decoder-output assignment. Fetch/decode
transfers are control plumbing and are never emitted as separate Assembly
instructions.
The same complete prefix can use `R′T₀`, `R′T₁`, and `R′T₂` throughout,
as in [Mano, Table 5-6](https://www.gniotips.in/pdf/ebook/2026/sem-1/computer-system-architecture-by-morris-mano.pdf#page=170).
This guard marks the normal instruction cycle. The uncomplemented interrupt
cycle (`RT₀` through `RT₂`) is not translated. A partial fetch or mixed
qualified and bare fetch steps do not produce Assembly.

### Memory-reference execution patterns

| Instruction | Required execution pattern after address decode |
|---|---|
| AND | DR ← M[AR]; in a later microstep AC ← AC AND DR |
| ADD | DR ← M[AR]; in a later microstep AC ← AC + DR and E ← Cout in that same ALU microstep are both required |
| LDA | DR ← M[AR]; then AC ← DR |
| STA | M[AR] ← AC |
| BUN | PC ← AR |
| BSA | M[AR] ← PC and AR ← AR + 1 in the same microstep; then PC ← AR in a later step |
| ISZ | DR ← M[AR]; DR ← DR + 1; M[AR] ← DR; then test the incremented DR for zero and conditionally increment PC |

For ISZ, the zero test must refer to the incremented DR value. For BSA, the
store uses the old effective address and the later branch uses the incremented
AR value. The recognizer checks the required order and same-step relationships. In
particular, DR read, DR increment and memory write must occur in three distinct
microsteps; the write and zero-test may be simultaneous in either textual order.
BSA's PC branch must occur in a later microstep than the AR increment.

### Register-reference and I/O execution patterns

At the register-reference/I/O execution step (normally T3), the engine recognizes:

- CLA: AC ← 0
- CLE: E ← 0
- CMA/CME: complement of AC/E
- CIR: E ← AC(0), AC ← SHR AC, AC(15) ← E
- CIL: E ← AC(15), AC ← SHL AC, AC(0) ← E
- INC: AC ← AC + 1
- SPA/SNA/SZA/SZE: the corresponding condition and PC ← PC + 1
- HLT: S ← 0
- INP/OUT: data transfer plus the corresponding FGI/FGO clear
- SKI/SKO: FGI/FGO condition and PC ← PC + 1
- ION/IOF: IEN ← 1 / IEN ← 0

Strict RTL accepts one pair of parentheses around the complete right-hand side
of a whole-AC assignment, for example `AC ← (1 + AC)`, `AC ← (M[100])`,
or a timed `AC ← (DR + AC), E ← Cout, SC ← 0`. The unwrapped transfer must
still belong to an existing supported instruction. Address, carry, clock and
sequence-counter requirements are unchanged. This does not allow grouping a
transfer list or introduce general expression evaluation into strict mode.

CIR and CIL are simultaneous 17-bit rotations of E:AC. The canonical
textbook slice forms are:

    CIR: AC(0-14) ← AC(1-15), AC(15) ← E, E ← AC(0)
    CIL: AC(1-15) ← AC(0-14), AC(0) ← E, E ← AC(15)

Gen 2 also accepts `AC ← SHR(AC)` and `AC ← SHL(AC)` in place of the shift
transfer above. Neither spelling is a complete rotate on its own. The shift and
both carry-bit transfers must belong to the same microstep (or the same untimed
comma-separated group), because all assignments sample the old AC/E values.

A complete fetch/decode context may be supplied with or without T labels. A
single T3 register-reference shorthand is also accepted. An isolated internal
transfer such as AR ← PC, PC ← PC + 1, DR ← M[AR] or M[AR] ← AC is not
promoted to an Assembly instruction.

## Operand placeholders and symbols

When a microoperation sequence loads AR ← IR(0-11) but provides no literal
address or symbol table, the output uses X as a placeholder, for example
ADD X. The converter cannot infer distinct symbols from the order of
instructions. If three blocks all contain only IR(0-11), the justified output
is LDA X, ADD X, STA X — not invented X, Y, Z operands.

To produce distinct operands, include explicit 12-bit addresses or supply a
separate symbol-resolution stage. The forward translator does not infer labels
from comments or instruction position.

## Diagnostics and error reference

| Code | Meaning |
|---|---|
| MICROOP_SYNTAX | Malformed transfer, invalid expression, unknown RHS token, or unsupported quotation syntax |
| MICROOP_UNKNOWN_REGISTER | Unknown destination register |
| MICROOP_INVALID_SLICE | Bit index/range exceeds the width of its register |
| MICROOP_INCOMPLETE_EXPRESSION | Missing RHS or expression ending in an operator |
| MICROOP_UNSUPPORTED_OPERATOR | OR, XOR or another unsupported logical operator |
| MICROOP_INVALID_CONDITION | Unsupported IF condition or branch action |
| MICROOP_CONFLICTING_ASSIGNMENT | Different values assigned to one destination at the same T step |
| MICRO_TIMING_ORDER | Timing labels move backwards within one instruction |
| RTL_TIMING_MISSING_CLOCK | A timed label has a T but no clock number; add 0 through 15 after T |
| RTL_FETCH_MISSING_READ / RTL_UNTIMED_FETCH_MISSING_READ | A recognized fetch is missing the instruction read; only the timed dialect requires the T1 label |
| RTL_FETCH_MISSING_DECODE / RTL_UNTIMED_FETCH_MISSING_DECODE | A recognized fetch is missing the decode step; only the timed dialect requires the T2 label |
| RTL_FETCH_NO_EXECUTION | Fetch and decode were supplied, but the instruction execution is missing |
| RTL_INDIRECT_NO_EXECUTION | The recognized indirect-address step is not followed by a memory instruction’s execution |
| RTL_TIMED_MISSING_EXECUTION | A recognized timed memory execution stops before its remaining steps; complete them before applying the final SC reset |
| RTL_TIMING_SIGN | A timed label starts its clock number with a sign; replace it with an unsigned T0 through T15 clock |
| MICROOP_INCOMPLETE_STEP | Timing label has no following microoperation |
| MICROOP_NO_INSTRUCTION | Valid control/fetch transfers do not form an executable instruction |
| MICROOP_NO_EQUIVALENT | Valid microoperation has no proven standalone Mano ISA equivalent |
| MICROOP_AMBIGUOUS_SEQUENCE | One microprogram block appears to combine multiple independent instructions |
| MICROOP_PARTIAL_SEQUENCE | A memory read is not consumed by a complete recognized instruction |
| ADDRESS_RANGE | Effective address is outside the 12-bit hexadecimal range |
| UNSUPPORTED_RTL | No complete instruction-level template was recognized |
| INPUT_TYPE | API input was not a text string |
| INTERNAL_TRANSLATION_ERROR | The GUI caught an unexpected internal engine exception and withheld output |

Importing identical source or declining a replacement preserves the active conversion diagnosis. A file read failure is reported separately and does not erase the existing source diagnosis.

A failed translation never exposes a successful Assembly result. The CLI and GUI
must not export a partial or guessed program.

## Explicit limitations

- Arbitrary microcode cannot always be reduced to a Basic Computer instruction.
  Valid operations such as DR ← AC or E ← AC(15) may have no ISA equivalent.
- OR/XOR datapath operations are not supported by Mano's Basic Computer ISA.
- Labels, symbol definitions, assembler directives and symbol resolution are
  outside the forward translator's scope.
- The optional reverse converter is separate and has its own restrictions;
  reverse conversion does not make arbitrary RTL reversible.


## Decoder-qualified Mano control functions

The parser retains the complete control prefix on each parsed microoperation. It recognizes D0T4 through D6T6 memory-reference execution, D7 I' T3 register-reference execution, D7 I T3 input/output execution, and D7' I T3 indirect pointer fetch. A D0-D7 decode assignment is a separate decode marker and is never mistaken for an active decoder output.

In the Gen 2 timed parser, the two control terms may also be written in the opposite order: I' D7 T3 (register reference), I D7 T3 (I/O), or I D7' T3 (indirect pointer fetch). The complement must stay on the original term. Explicit rB/pB selectors and timing validation are unchanged.

D0-D6 execution fragments can be translated without repeating the fetch cycle because the decoder output proves the opcode. The required T-step transfers, same-step parallel effects, and final SC ← 0 are still checked. Incomplete or mismatched decoder-qualified fragments produce diagnostics and cannot export partial Assembly.

See `examples/textbook_decoder_qualified.rtl` and its expected Assembly fixture for the full 25-instruction matrix, including complete fetch/decode paths, both direct and indirect memory paths, register-reference and I/O groups.


## Persian technical source comments

The standalone [rtl_translator.py](../rtl_translator.py) contains Persian technical docstrings and algorithm comments. The separate classroom guide has been removed; the actual source is the canonical explanation of the converter.


### Standalone CLI file safety

The CLI refuses identical or hard-linked input/output paths. Blank or comment-only input is not an exportable program and must not overwrite an existing Assembly file. The public `translate()` API may still represent empty editor input without a diagnostic; the export boundary is stricter. The isolated CLI tests run the real textbook fixture as a UTF-8 BOM/CRLF file and verify that invalid input preserves prior output.

Successful CLI exports are staged in a temporary file beside the destination, flushed, and atomically replaced. If staging or replacement fails, an older Assembly output stays intact; the CLI reports the error and removes the temporary file. An existing output symlink still writes to its resolved target. This protects CLI exports, not the separate desktop Save As workflow.

### Guided numeric expressions in the Gen 2 workbench

The optional Guided mode accepts ASCII, Persian and Arabic-Indic digits in integer expressions, including digits after the existing `0x`, `0o` and `0b` prefixes. For example, `AC ← ۱۲ + ٣` evaluates to decimal 15. The engine retains the existing size and radix checks, division-by-zero diagnostics and annotated output rules. The same Persian and Arabic-Indic digits are accepted in the counters and selector numbers of explicit RTL timing labels, including in Auto. Supported bracketed or parenthesized AC and IR bit selectors also accept Persian, Arabic-Indic and Unicode subscript digits (for example, `AC(۱۵)`, `IR[۱۲:۱۴]`, `AC(₁₅)` or `IR[₁₂:₁₄]`). These exceptions do not normalize memory addresses, Assembly text, unsupported register selectors, or other strict RTL operands.

### Unit-increment operand order

The Rust engine treats `R ← 1 + R` as `R ← R + 1` for the whole-register AC, AR, DR, and PC increments in supported timed and untimed traces. A conditional PC increment still needs its exact skip condition. Compact standalone `AC ← 1 + AC` is also `INC`. This does not infer a missing transfer, carry, flag, or sequence-counter reset. Reverse output retains the canonical register-first form.

When a complete timed or untimed instruction cannot be recognized, the generic diagnostic points to the first mismatching execution group after the longest verified memory-instruction prefix, if that group exists. A prefix is not an instruction and never produces partial assembly. Specific timing, decoder, and carry diagnostics still take precedence. If a valid untimed memory prefix reaches the end of the document, add the remaining execution steps; the untimed format does not require a final SC reset. For a valid timed ADD pattern missing both carry and reset, add the carry transfer in the sum step first. A complete timed execution still requires the final reset.
