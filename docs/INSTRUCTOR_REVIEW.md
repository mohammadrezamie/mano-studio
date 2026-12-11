# Quick review and reproducible examples

Use this guide to understand the software, inspect its conversion engine, and reproduce a result without installing the full desktop application.

1. [Inspect rtl_translator.py](../rtl_translator.py). All RTL-to-Assembly rules, validation, diagnostics and file I/O are inside this readable, standard-library-only file with Persian technical comments.
2. For the separate desktop experience, choose [the public Stable Windows download](DOWNLOADS.md). The public release does not require GitHub sign-in. This Python exercise neither installs nor verifies the Rust/Tauri desktop app.
3. Reproduce the example below or run the complete textbook-style fixture.

```text
AC ← M[100]
AC ← AC + M[101]
M[102] ← AC
S ← 0
```
Expected:
```asm
LDA 100
ADD 101
STA 102
HLT
```

Full [RTL fixture](../examples/textbook_decoder_qualified.rtl) and [expected ASM](../examples/textbook_decoder_qualified.asm):
```sh
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o result.asm
```

The fixture covers all 25 named Basic Computer instructions with direct/indirect memory-reference forms. When an actual address cannot be recovered, the documented dialect may use a symbolic X operand. Canonical indirect output is OP I ADDRESS. Unsupported inputs are diagnosed. This is the standalone RTL-to-assembly converter, distinct from the optional assembly-to-machine-code assembler.

[Notation](RTL.md) · [Technical converter reference](TRANSLATOR.md) · [Verified results](DOWNLOADS.md) · [Product roadmap](FOUNDATION_RESET.md). The full course and native visual acceptance are not complete.
