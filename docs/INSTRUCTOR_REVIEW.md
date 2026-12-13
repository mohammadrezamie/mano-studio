# Quick review and reproducible examples

Use the current Rust desktop app to reproduce the conversion below, or inspect the original academic Python converter separately.

1. [Download current public Stable for Windows x64](DOWNLOADS.md#current-full-offline-releases--stable-101-and-beta-3). The full offline Setup EXE is the current manual download; no new Portable package is offered. Follow the download guide for prerequisites, checksums and installation limits. Beta is a separate prerelease.
2. Open **RTL to Assembly**. Keep **Automatic detection**, paste the example, and choose **Translate**.
3. Compare the output with the expected listing. To inspect the current implementation, start with the [Rust recognizer](../nextgen/core/src/rtl.rs) and [desktop translation commands](../nextgen/desktop/src-tauri/src/main.rs).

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

The complete [RTL fixture](../examples/textbook_decoder_qualified.rtl) and [expected Assembly](../examples/textbook_decoder_qualified.asm) cover all 25 named Basic Computer instructions, including direct and indirect memory forms. A missing numeric operand may appear as `X`; it is not guessed. Canonical indirect output is `OP I ADDRESS`.

## Original standalone Python review

[rtl_translator.py](../rtl_translator.py) is the original standard-library converter, not the engine in the current Windows app. Run it independently to review the course submission without installing Mano Studio:

```sh
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o result.asm
```

[Notation](RTL.md) · [Technical converter reference](TRANSLATOR.md) · [Verified results](DOWNLOADS.md) · [Product roadmap](FOUNDATION_RESET.md). The full course and native visual acceptance are not complete.
