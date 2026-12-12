<div align="center">

<img src="nextgen/workbench/src/brand.svg" width="144" alt="Mano Studio logo">

# Mano Studio

**Build · Translate · Simulate · Learn**

An offline-first engineering laboratory and structured learning environment for computer architecture, inspired by M. Morris Mano's *Computer System Architecture*.

Design circuits, translate register-transfer notation, inspect processor execution, and learn architecture from first principles.

[![Windows x64](https://img.shields.io/badge/Windows-x64-2563EB?style=flat-square)](#download)
[![Rust](https://img.shields.io/badge/Rust-Gen%202%20engine-CE412B?style=flat-square)](#generation-strategy)
[![Languages](https://img.shields.io/badge/Languages-English%20%2F%20Persian-7664D8?style=flat-square)](#current-capabilities)
[![License](https://img.shields.io/badge/Source-MIT-287D65?style=flat-square)](LICENSE)

[Download](#download) · [RTL to Assembly](#rtl-to-assembly) · [Quick review](docs/INSTRUCTOR_REVIEW.md) · [Team](CONTRIBUTORS.md) · [Roadmap](docs/FOUNDATION_RESET.md)

</div>

## Download

This branch is the **Gen 2 development branch**. Its commits and CI artifacts are not public releases.

| Public channel | Windows x64 downloads | Status |
|---|---|---|
| **Stable 1.0.0** | [Setup EXE](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe) · [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip) | Public, no GitHub sign-in |
| **Beta 1.1.0-beta.1** | [Setup EXE](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe) · [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-v1.1.0-beta.1-Windows-x64.zip) | Public prerelease, no GitHub sign-in |

The unsigned Setup bundles the offline WebView2 Evergreen installer; Portable requires WebView2 already installed. No separate Python or Qt installation is needed for either public desktop release. Verify the SHA-256 checksum and keep original files and installations; clean disconnected installation, upgrade and rollback are separate from hosted smoke tests.

[Installation and checksums](docs/DOWNLOADS.md) · [Official releases](https://github.com/mohammadrezamie/mano-studio/releases) · [Report a problem](https://github.com/mohammadrezamie/mano-studio/issues)

## Forward design checkpoint

The faceted IC/M orbit is a development identity for a later version, not a change to any public release or the frozen Beta 2 candidate. The same canonical vector drives the workbench, Windows icon and installer artwork; no network assets are used. [Brand design and qualification](docs/GEN2_FORWARD_BRAND.md).

[Track the frozen Beta 2 candidate (#650)](https://github.com/mohammadrezamie/mano-studio/pull/650) · [Academy composition milestone (#648)](https://github.com/mohammadrezamie/mano-studio/pull/648).

## RTL to Assembly

The Gen 2 desktop converter uses Rust. The independent, standard-library Python converter remains available for academic review and reproducible examples.

- [**Open rtl_translator.py**](rtl_translator.py) — Persian technical comments.
- [Download Python source](https://raw.githubusercontent.com/mohammadrezamie/mano-studio/main/rtl_translator.py).
- [Reproducible quick review](docs/INSTRUCTOR_REVIEW.md) · [Supported notation](docs/RTL.md) · [Technical explanation](docs/TRANSLATOR.md).

```sh
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o result.asm
```

Compare with [expected assembly](examples/textbook_decoder_qualified.asm). This independent example covers the named Basic Computer instructions in the documented dialect, including direct and indirect memory-reference forms. It is not a test of the desktop interface or a general HDL compiler.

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

Mano Studio's target is a professional engineering IDE with a VS Code-inspired workbench, direct-manipulation digital laboratories and a separate complete bilingual course. The Gen 2 workbench is the primary development line. Remaining curriculum and release gates are tracked separately; this branch is not a release.

| Area | Target |
|---|---|
| Tools | RTL/ASM conversion, assembler, number representation |
| Labs | Interactive drag-and-drop circuit design, CPU, microprogramming, arithmetic, I/O, memory, pipeline and parallel architecture |
| Learn | Step-by-step lessons across every textbook topic, worked examples, experiments, exercises and feedback |
| Shared platform | Projects, simulation controls, diagnostics, waveforms, test results and export |

[Foundation reset](docs/FOUNDATION_RESET.md) · [Research](docs/PRODUCT_RESEARCH.md) · [13-chapter course plan](docs/CURRICULUM_PLAN.md) · [Development backlog #171](https://github.com/mohammadrezamie/mano-studio/issues/171)

### Generation strategy

| Line | Implementation and status |
|---|---|
| Public Stable / Beta | Verified Gen 2 Windows x64 releases listed above |
| Gen 2 development | Rust + Tauri 2 + React/TypeScript + Monaco; branch CI qualifies engineering candidates, not a public release |
| Historical Gen 1 | Python/Qt source and review evidence are retained; keep original projects until migration is qualified |

The Python-only restriction is lifted for new development. Existing behavior, plain text interoperability, diagnostic semantics and independently verified fixtures are migration contracts. [Architecture decision and evaluation](docs/NEXTGEN_ARCHITECTURE.md) · [Technology spike #179](https://github.com/mohammadrezamie/mano-studio/issues/179).

## Run from source

For Gen 2, see the [desktop build](nextgen/desktop/README.md), [web workbench](nextgen/workbench/README.md) and [product plan](docs/GEN2_PRODUCT_PLAN.md). The commands below apply to the historical Python/Qt source and independent converter, not to building the Rust/Tauri desktop app.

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
| [rtl_translator.py](rtl_translator.py) | Standalone RTL-to-assembly converter |
| [mano/](mano/) | Pure logic, architecture, arithmetic and memory models |
| [ui/](ui/) | Qt desktop presentation |
| [examples/](examples/) | Runnable examples |
| [tests/](tests/) | Automated verification |
| [installer/](installer/) | Windows packaging |
| [docs/](docs/README.md) | Documentation index |

[Repository layout](docs/REPOSITORY_LAYOUT.md) · [Current status](docs/STATUS.md) · [Developer checkpoint](docs/CONTINUE.md)

## Release status

Stable and forward Beta are maintained independently. Consult the exact candidate pull request and Actions runs for current test evidence; branch builds are not public releases. The public releases are listed above; subsequent candidates remain private until qualified. Runtime security and Qt redistribution ([#149](https://github.com/mohammadrezamie/mano-studio/issues/149)), signing and independent native Windows acceptance remain open. [Release policy](docs/RELEASE_POLICY.md) · [Actions](https://github.com/mohammadrezamie/mano-studio/actions).

## Team and acknowledgments

**Project team**

- Seyed Mohammadreza Miremadi
- Radin Zamiri
- Aref Alipour
- Hamidreza Sedaghi

**Academic guidance:** Dr. Siavash Eshaghi. The project originated in the Computer Architecture and Microcontroller course at Islamic Azad University — Science & Research Branch and is developed as an independent engineering and education project. No institutional endorsement is implied. [Team credits](CONTRIBUTORS.md).

Reference: M. Morris Mano, *Computer System Architecture*, third edition (1993), the provisional curriculum baseline. [References](docs/REFERENCES.md).

Original source: [MIT License](LICENSE). Third-party components retain their own licenses.
