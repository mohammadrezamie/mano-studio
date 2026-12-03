# Classroom guide: the standalone RTL-to-Assembly translator

This page retains its original path so existing classroom links keep working.

## What this file does

[`rtl_translator.py`](../rtl_translator.py) translates supported RTL for Morris Mano's Basic Computer into Assembly. It uses only Python's standard library. It does not import Qt, the GUI, or any other Mano Studio module.

## How to explain the pipeline

1. **Result records.** `Instruction`, `Diagnostic`, and `TranslationResult` record recognized instructions and errors. If any diagnostic is present, reading the `assembly` property raises an error rather than returning a partial listing.
2. **Normalization.** `_statement_line` and `_normalize_expression` handle supported variations in spacing, case, arrows, primes, subscripts, and bit ranges.
3. **Control prefixes.** `_TIMING_PREFIX` reads the T step and optional D/I/R controls. `ControlQualifier` records the decoder index, complement, mode bit, and control group.
4. **Parsing.** `_parse_block` records transfers as `MicroOperation`, conditional skips as `ConditionalSkip`, and decode steps as `DecodeMarker`.
5. **Validation.** The translator checks register names and widths, 12-bit memory addresses, operators, timing order, and conflicting writes.
6. **Instruction recognition.** `_recognize_micro_block` matches complete transfer patterns against Mano instructions. `_qualified_memory_fragment` can recognize D0 through D6 without a repeated fetch cycle, but it still requires all execution transfers, including the correct SC reset.
7. **Indirect addressing.** The full sequence fetches the effective address with `D7' I T3: AR ← M[AR]`. Loading I alone does not establish that the address was fetched indirectly.
8. **Output.** `translate()` returns the recognized instructions and diagnostics. The command-line entry point, `main()`, reads and writes files and refuses to export an invalid result.

## Mano control groups

| Notation | Role |
|---|---|
| `D0T4` through `D6T6` | Execution steps for the AND through ISZ memory-reference instructions; the exact T steps depend on the opcode. |
| `D7 I' T3` | Register-reference instructions. |
| `D7 I T3` | Input/output instructions. |
| `D7' I T3` | Indirect address fetch. |
| `D0-D7 ← Decode IR(12-14)` | Decodes the opcode bits; it does not assert a particular D output in the source text. |

## Why an operand can be X

The transfer `AR ← IR(0-11)` describes where the address comes from, but it does not give the contents of those bits. The translator emits `X` for the unknown operand instead of inventing an address or assigning placeholders based on instruction order. Resolve `X` before using the output as an executable Assembly program.

## Run the standalone file

From the repository root:

```bash
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o output.asm
```

Compare the listing with [the expected Assembly fixture](../examples/textbook_decoder_qualified.asm). On failure, the CLI prints the line, column, diagnostic code, and explanation rather than writing a partial listing.

## Details worth explaining

- Transfers separated by commas in one timed group occur simultaneously. For ADD, the AC sum and carry update are both computed from the old values.
- The timed ADD template is incomplete without `E ← Cout` at T5.
- BSA writes PC to memory and increments AR at T4. At T5 it copies the incremented AR into PC.
- ISZ reads memory into DR at T4, increments DR at T5, and writes it back at T6. Its zero test uses the incremented DR.
- CIR and CIL rotate the combined 17-bit E:AC value. Serial assignments that read already-updated bits would change the operation.
- Invalid syntax or unsupported behavior produces diagnostics, not guessed Assembly.
