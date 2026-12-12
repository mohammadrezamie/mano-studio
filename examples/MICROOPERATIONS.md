# Microoperation examples

The complete reproducible decoder-qualified fixture is `textbook_decoder_qualified.rtl`.
It includes all seven D0-D6 memory-reference patterns, direct and indirect fetch/decode
paths, all twelve D7 I' register-reference instructions, and all six D7 I I/O
instructions, each with its own complete fetch/decode prefix. The expected Assembly is stored in `textbook_decoder_qualified.asm`
and checked automatically.

Run the standalone engine from the repository root:

```bash
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o output.asm
```

## Add, store, and run offline

- Compare [the timed ADD/STA trace](add_store_timed.rtl) with [its untimed counterpart](add_store_untimed.rtl). Both use the complete fetch and decode; the first has explicit clocks and the second uses the sequence-counter reset to mark instruction boundaries. Both produce the same [expected listing](add_store.asm). The Gen 2 example library previews the same files and selects the corresponding conversion mode when loaded. Neither listing can run with unresolved `X` operands.
- Use [the complete compact add program](add.rtl) with [its concrete Assembly listing](add.asm) for execution. Initialize hexadecimal addresses `100` and `101` before running it. The program stores the low 16 bits of the sum at `102`, leaves the carry in `E`, and halts.
- [The non-equivalent microoperations](non_equivalent_microoperations.rtl) are a negative teaching example, not a program that should produce Assembly.

The Rust regression opens the actual repository examples with Linux and Windows line endings and an optional byte-order marker. It retains unresolved operands in both trace formats and executes the compact example through a full-program RTL round trip. The original Python example regression still checks the same two generic listings.

Execution-only D0-D6 fragments are also tested independently. Their decoder
selector proves the opcode; their unknown effective address remains X. A
D7' I T3 pointer fetch is required to mark an instruction indirect. Loading
the I bit alone never adds the Assembly I marker.
