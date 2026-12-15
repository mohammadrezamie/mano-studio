# Mano Studio classroom quick start

A practical first session for students learning Morris Mano's Basic Computer. These exercises target the **public Beta 1.1.0-beta.4**, not the forward development branch. They are original examples and are not an official textbook solution or a university endorsement.

## 1. Install and start safely

- Choose the current Windows x64 Setup from the [official download table](DOWNLOADS.md). For this session use [Beta 4](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.4). Stable is an independent channel; its feature set differs.
- Compare the downloaded Setup SHA-256 with its published checksum. On Windows PowerShell, run `Get-FileHash -Algorithm SHA256 -LiteralPath 'ManoStudio-Setup-v1.1.0-beta.4-x64.exe'` in the download directory. Beta 4 Setup is 305203816 bytes; the expected hash is `adb922572892be338f861db2e9078d94e72d7f59ae3732eda787c05c6e08a50e`.
- Mano Studio is unsigned, manual-only. If your institution or Windows policy prohibits it, stop and ask the responsible administrator. Never disable security protections or install a self-signed trust certificate. A matching checksum confirms bytes, not publisher identity.
- Setup contains the original Microsoft WebView2 standalone prerequisite. It is designed to reuse a suitable installed runtime or install the bundled component after required consent. Actual disconnected installation and runtime-present skip for this exact public package remain unverified. Read [runtime privacy and distribution](WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md).
- Back up existing files/settings before upgrading. Keep source examples in a separate folder. Select English or Persian in the application and choose the appearance that is easiest to read. The core workspaces operate locally; the operating system and runtime have separate network behavior.

## 2. First translation — memory-reference instructions

Open the RTL workspace, select Automatic detection, and enter the following shorthand as a single document. Save any existing draft before replacing it.

```text
AC ← M[100]
AC ← AC + M[101]
M[102] ← AC
S ← 0
```

Select Convert. Predict the instruction mnemonics first: `LDA 100`, `ADD 101`, `STA 102`, `HLT` (hexadecimal addresses). Compare the actual output, ignoring any formatting or explanatory metadata. The RTL snippet expresses complete instruction effects in shorthand, not a literal fetch/decode clock trace. In particular ADD can affect E; use the timed or CPU views to inspect that effect.

Switch to the Assembly-to-RTL workspace and enter those four instructions. Inspect the returned effects; do not require text equality with the shorthand. Reverse output can be more explicit. Open an intentionally unsupported line such as `AC ← UNKNOWN` only in a disposable copy and observe the diagnostic. Do not treat a failed conversion as valid machine code.

## 3. Run a small complete program

Open the Computer workspace. Use its built-in addition example or enter this original program, preserving any prior project first:

```asm
ORG 100
LDA A
ADD B
STA SUM
HLT
ORG 300
A, HEX FFFF
B, DEC 2
SUM, DEC 0
END
```

Predict the final AC, E and memory value at hexadecimal address 302. Generate the execution trace, step through the ADD and STA operations and inspect register/memory changes.

Expected: FFFF + 0002 = 10001 in hexadecimal; AC retains 0001 and E receives 1 after ADD. STA stores 0001 at address 302. Before STA that location contains 0000. The final HLT stops the computer. These are mathematical/instruction-level expectations, not a new installed acceptance test.

## 4. Investigate representation and error detection

In the Academy, open Data representation (Chapter 3), then Gray, BCD and parity.

- Gray: compare decimal 7 and 8. Expected 8-bit codes 00000100 and 00001100; only one bit differs.
- BCD: packed 42 represents decimal 42, not hexadecimal 42 interpreted as an integer (66). Toggle a nibble to A–F; it is not valid packed decimal.
- Parity: flip one transmitted bit and reveal the prediction; a parity mismatch is detected. Reset, flip two distinct bits and reveal; a single parity check cannot detect that even-bit error.

Write down one explanation per exercise. If you have time, try the Hamming/SECDED examples in the same section. This is a sample introductory learning session, not full coverage of Chapter 3 or the textbook.

## 5. Share reproducible feedback voluntarily

Use [the feedback guide](CLASSROOM_PILOT.md). Report the exact public version, task, input, expected and actual output, and whether the issue is reproducible. Remove personal data and private file paths from screenshots. Students do not need to register, submit telemetry, star the repository or provide personal information to use these exercises.

Source review: the RTL compact sample, CPU default program and Academy experiments were checked against the public Beta 4 tag. This document has not been executed as a new independent Windows classroom session. The published installer limitations remain unchanged.
