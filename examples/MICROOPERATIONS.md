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

Execution-only D0-D6 fragments are also tested independently. Their decoder
selector proves the opcode; their unknown effective address remains X. A
D7' I T3 pointer fetch is required to mark an instruction indirect. Loading
the I bit alone never adds the Assembly I marker.
