<div align="center">

<img src="docs/assets/mano-studio.svg" width="100" alt="Mano Studio logo">

# Mano Studio

**Build · Translate · Simulate · Learn**

An offline-first computer architecture workbench inspired by M. Morris Mano's *Computer System Architecture*.

[![Windows x64](https://img.shields.io/badge/Windows-x64-2563EB?style=flat-square)](#download)
[![Python](https://img.shields.io/badge/Python-Standard%20library%20core-3776AB?style=flat-square)](#academic-assignment)
[![Languages](https://img.shields.io/badge/Languages-English%20%2F%20Persian-7664D8?style=flat-square)](#current-capabilities)
[![License](https://img.shields.io/badge/Source-MIT-287D65?style=flat-square)](LICENSE)

[Download](#download) · [Academic assignment](#academic-assignment) · [Instructor review](docs/INSTRUCTOR_REVIEW.md) · [Roadmap](docs/FOUNDATION_RESET.md)

</div>

## Download

**Latest verified classroom builds — 30 November 2026**

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Stable 1.0.1** (classroom review) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408926554/artifacts/15372304224) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408926554/artifacts/15373263861) | [2,177 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408926554) |
| **Beta 1.1.0-beta.2** | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408983401/artifacts/15374028498) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408983401/artifacts/15372824489) | [2,769 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408983401) |

These are **temporary GitHub Actions review artifacts, not public releases**. Sign in to GitHub to download from this public repository. Artifacts are scheduled to expire on 30 December 2026. Extract the downloaded ZIP: Setup contains the installer EXE; Portable contains an application ZIP to extract completely. No separate Python or Qt installation is needed. The packages are unsigned; runtime security, third-party redistribution and independent Windows acceptance remain under review. Use a suitable trusted test system and do not bypass Windows security protections.

[Installation and checksums](docs/DOWNLOADS.md) · [Official releases (when approved)](https://github.com/mohammadrezamie/mano-studio/releases) · [Report a problem](https://github.com/mohammadrezamie/mano-studio/issues)

## Academic assignment

The Computer Architecture and Microcontroller course assignment is **RTL text file → Assembly text file**. The conversion and validation logic is contained in one independent, readable Python file using only the standard library.

- [**Open rtl_translator.py**](rtl_translator.py) — Persian technical comments.
- [Download Python source](https://raw.githubusercontent.com/mohammadrezamie/mano-studio/main/rtl_translator.py).
- [Instructor review](docs/INSTRUCTOR_REVIEW.md) · [Supported notation](docs/RTL.md) · [Technical explanation](docs/TRANSLATOR.md).

```sh
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o result.asm
```

Compare with [expected assembly](examples/textbook_decoder_qualified.asm). The desktop app invokes the same converter. It recognizes the 25 named Basic Computer instructions in the documented dialect, including direct/indirect memory-reference forms. Unsupported or incomplete RTL is diagnosed; this is not a general HDL compiler.

## Current capabilities

| Area | Available functionality in review builds |
|---|---|
| RTL workbench | Text editor, symbol keypad, guided builder, diagnostics, ASM export |
| Basic Computer | Assembler, instruction execution, register/memory inspection, timing, debugger |
| Digital logic | Functional circuits, truth tables, Boolean and sequential tools |
| Architecture | Selected arithmetic, microprogramming, I/O, memory, pipeline and multiprocessor models |
| Learning | Chapter-linked practice and examples; not yet a complete course |

English/Persian interfaces and offline core functions are available. The curriculum is partial; see the [coverage ledger](docs/CURRICULUM_COVERAGE.md).

<details>
<summary>Historical interface preview — before the planned redesign</summary>
<img src="docs/assets/workbench/en-dark.png" width="860" alt="Earlier Stable 1.0.0 RTL workbench capture">

Actual earlier Stable 1.0.0 capture, not a screenshot of today's build or the future redesign. Visual quality remains under review.
</details>

## Product direction

The next-generation workbench will prioritize a conventional menu-first desktop application, independent engineering tools and labs, and a separate complete bilingual course. These are planned changes, not completed features.

| Area | Target |
|---|---|
| Tools | RTL/ASM conversion, assembler, number representation |
| Labs | Circuit design, CPU, microprogramming, arithmetic, I/O, memory, pipeline and parallel architecture |
| Learn | Original chapter lessons, worked examples, experiments, exercises, feedback |
| Shared platform | Projects, simulation controls, diagnostics, waveforms, test results and export |

[Foundation reset](docs/FOUNDATION_RESET.md) · [Research](docs/PRODUCT_RESEARCH.md) · [13-chapter course plan](docs/CURRICULUM_PLAN.md) · [Development backlog #171](https://github.com/mohammadrezamie/mano-studio/issues/171)

## Run from source

Use a compatible Python 3.12 environment for source development. Windows candidate builds have separate pinned dependencies.

```sh
git clone https://github.com/mohammadrezamie/mano-studio.git
cd mano-studio
python -m venv .venv
```
Windows PowerShell:
```powershell
.\.venv\Scripts\Activate.ps1
```
```sh
python -m pip install -r requirements.txt
python main.py
# Optional regression tests
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

## Project structure

| Path | Responsibility |
|---|---|
| [rtl_translator.py](rtl_translator.py) | Standalone academic converter |
| [mano/](mano/) | Pure logic, architecture, arithmetic and memory models |
| [ui/](ui/) | Qt desktop presentation |
| [examples/](examples/) | Runnable examples |
| [tests/](tests/) | Automated verification |
| [installer/](installer/) | Windows packaging |
| [docs/](docs/README.md) | Documentation index |

[Repository layout](docs/REPOSITORY_LAYOUT.md) · [Current status](docs/STATUS.md) · [Developer checkpoint](docs/CONTINUE.md)

## Release status

Stable and forward Beta are maintained independently. The exact latest candidates passed 359 targeted RTL tests plus their respective full suites on each OS, and hosted Windows build/install/launch/uninstall checks. Public release drafts remain unpromoted. Runtime security and Qt redistribution ([#149](https://github.com/mohammadrezamie/mano-studio/issues/149)), signing and independent native Windows acceptance remain open. [Release policy](docs/RELEASE_POLICY.md) · [Actions](https://github.com/mohammadrezamie/mano-studio/actions).

## Acknowledgments

An independent student project for Computer Architecture and Microcontroller. With appreciation to **Prof. Siavash Eshaghi (سیاوش اسحقی)**, Islamic Azad University — Science & Research Branch, for defining the academic project and encouraging practical learning. No official university endorsement is implied.

Reference: M. Morris Mano, *Computer System Architecture*, third edition (1993), the provisional curriculum baseline. [References](docs/REFERENCES.md).

Original source: [MIT License](LICENSE). Third-party components retain their own licenses.
