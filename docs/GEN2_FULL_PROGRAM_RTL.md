# Full-program RTL interchange and executable round trip

10 December 2026. Refs #246. Substantial engine/workbench milestone, independent of the existing instruction-only addressed mode and report formats.

The existing compact and addressed reverse modes preserve instruction operands but intentionally omit data and program layout. Full program mode preserves the complete allocated machine image and entry, including data that resembles an instruction word. It resolves symbolic operands using the existing two-pass assembler, preserves source allocation order and normalizes label spelling, comments and data directives to numeric Assembly. It does not claim textual identity or recover omissions already present in an input.

## Version 1 format

```text
MANO-PROGRAM 1
ENTRY 100
WORD 100 7001
# HLT
T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)
D7 I' T3: S ← 0, SC ← 0
DATA 300 FFFF
END-PROGRAM
```

- The header requires exactly the tokens `MANO-PROGRAM` and ASCII version `1`. As with the other declarations, whitespace within the physical line separates tokens. The exporter still emits the canonical single-space header.
- ENTRY is the first executable WORD in allocation order. Addresses use exactly three ASCII hexadecimal digits; words use four. WORD requires exactly one complete canonical/accepted timed instruction body. DATA declares a raw memory value and does not execute.
- Export renders each allocated word directly from the assembled image. Optional instruction comments show the mnemonic and indirect flag without repeating addresses or operands already in the WORD declaration. An instruction-only listing is not generated as an intermediate step, so its independent size limit does not reject a valid full program.
- A full-line or inline note starts at the first `#` or `//`, as in timed RTL. Notes do not affect the program image, even if they contain pasted invisible text markers. A misplaced byte-order marker in code still reports its original row and column; nested `#@mano-word` declarations remain invalid.
- Malformed hexadecimal fields in `ENTRY`, `WORD`, and `DATA` point to the first invalid character or excess digit. Short or missing fields point to the end of the last available field; extra tokens on these directives or `END-PROGRAM` point to the first unexpected token. Columns remain on the physical row after indentation, including Unicode whitespace and pasted Windows line endings.
- Structural diagnostics select the version or unexpected header token, the duplicate allocation address, the declared entry that disagrees with the first executable word, or the declared machine word whose RTL body is absent or contradictory. Actual microoperation errors keep their own physical source location. These selections do not change document syntax or which programs are accepted.
- Word operands are explicitly declared, not inferred from generic fetch/execution RTL. Existing addressed translator independently matches the actual opcode and indirect mode. Contradictions, nested metadata, malformed/duplicate directives, overlapping addresses and absent entry/end fail closed with physical source diagnostics.
- The forward compiler emits ORG as required, preserves source allocation order, emits HEX for data and reassembles the result with the actual symbolic assembler to confirm image and entry equality. Labels and original textual spelling are not preserved. One MiB source/RTL bound and the 4096-address domain remain.
- The versioned non-comment header cannot be silently handled by instruction-only core modes; desktop automatic mode uses the dedicated full-program compiler. Other modes point to the actual header after introductory notes and indentation, not the top of the editor. Modes that cannot preserve addressed RTL likewise point to the actual word annotation. Existing reverse and forward output contracts remain unchanged when not using program mode.
- Exact inherited omission/guidance warnings remain visible and block automatic CPU handoff as before; no fabricated data recovery.
- Bilingual reverse mode selector, program image summary, forward transfer/confirmation, normal export and explicit CPU handoff. No execution before user consent.

## Qualification

Five core tests: sparse reordered allocation/data including unsupported control words as raw data; all 4096 entry addresses; all named instructions and indirect variants; invalid directives/contradictions/legacy mode refusal; inherited warning and physical diagnostic location. The literal original/rebuilt full-program execution is compared in both native CPU smoke and core. Bilingual browser transport test covers mode selection, replacement consent, image summary and CPU handoff without execution. Installed acceptance compares exact real native traces ignoring source-line identity, checks actual memory write and accumulator, rejects a contradictory word, and uses the real UI conversion chain. Fresh exact integrated CI required; no local pass claim.

Graphify main 1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77; rank, assembly_to_rtl impact/tests-for inspected, direct exact reverse/timed/guided/assembler/native/Workbench code reviewed. This candidate incorporates #581 report scope if that parent remains unmerged, retaining its exact code except additive installed smoke. No new dependencies, workflows, signing, public release, or Stable changes.

## Full-size memory regression

The full-program test fills all 4,096 addresses with the longest named indirect microoperation sequence in the current canonical table. The image previously failed in the intermediate addressed renderer at instruction 3,732. The full-program exporter now keeps the existing one MiB bound, and the forward compiler independently reconstructs all 4,096 address/word pairs and the entry point. The separate addressed listing still enforces its own existing bound. This changes rendering and avoids reassembling the same input; it does not change the file format, accepted instruction semantics, or any release.

## Independent sparse-image corpus

Build each expected 16-bit word from literal Basic Computer opcodes or data
values, independently of the assembler and reverse conversion. Across 384
sparse programs and 18,306 allocated words, check the literal ordered
address/word pairs and first executable address both before and after the
Assembly to program RTL to Assembly round trip. Vary data-first allocation,
source-order jumps, direct and indirect operands, negative data, BOM,
Persian comments, and LF/CRLF/CR transport. Reject 768 altered programs
with a different declared entry or an unexpected token after the end
directive. This is a deterministic interchange check; it does not simulate
the execution of these generated programs or change product behavior.

## Clock-by-clock executable round-trip corpus

Run both the original and the rebuilt Assembly through the actual clocked
Basic Computer. Compare each clock's registers, memory read and write events,
and complete RAM. Separately check literal execution expectations so matching
traces alone cannot hide a shared error. The corpus covers 108 combinations
of 16-bit arithmetic, an indirect subroutine with a saved return address, and
the taken and untaken increment-and-skip paths. It also checks all 256 input
bytes through a real three-clock interrupt and indirect return, plus a sparse
program that crosses the 12-bit program-counter boundary. Code-shaped data
stays data. Changing only a declared data pointer in a legal RTL document
changes the measured effect, rather than reusing the original output. These
are core simulation tests, not Windows installer or real hardware acceptance.

## Recover a complete result from the current Assembly

A generic timed or untimed rendering may record exact operands only in
comments. The output now identifies this as a loss in the new result, links
the explanation to the output, and labels a copy of that listing as including
notes. A fixed-instruction-only trace does not show a new operand warning.
An inherited warning from an already lossy input is shown separately; changing
the rendering cannot recover information missing from that input.

Use **Convert with exact operands** to rebuild the current source in Addressed
mode. If the current rendering omits data or allocated locations, **Convert the
full program** instead retains data, the entry point, and the complete sparse
memory image. Neither action reconstructs discarded labels or source comments.
Actions use the same Rust conversion entry point and the exact current Assembly
draft. During a retry, copy, export, and forward handoff cannot use an unsettled
result. A failed retry leaves the old output in its original format; a later
edit invalidates the old output and ignores a late reply. The format selector
receives keyboard focus before the retry starts. A pending native export
owns its older snapshot. It blocks recovery shortcuts for that result,
not ordinary translation of an edited draft, and it cannot label a newer
output as saved.

The browser regression uses checked fixtures generated by the Rust core from
a direct memory instruction, a sparse program with a separate data word, a
fixed-only listing, and an inherited-warning input. It exercises both English
and Persian, exact copy/export bytes, explicit mode changes, and failure and
late-reply behavior. This is separate from native Windows installer and offline
release qualification.
