<div align="center">

<img src="docs/assets/mano-studio.svg" width="100" alt="Mano Studio logo">

# Mano Studio

**Build · Translate · Simulate · Learn**

An offline-first engineering laboratory and structured learning environment for computer architecture, inspired by M. Morris Mano's *Computer System Architecture*.

Design circuits, translate register-transfer notation, inspect processor execution, and learn architecture from first principles.

[![Windows x64](https://img.shields.io/badge/Windows-x64-2563EB?style=flat-square)](#download)
[![Rust](https://img.shields.io/badge/Rust-Gen%202%20engine-CE412B?style=flat-square)](#rtl-to-assembly)
[![Languages](https://img.shields.io/badge/Languages-English%20%2F%20Persian-7664D8?style=flat-square)](#current-capabilities)
[![License](https://img.shields.io/badge/Source-MIT-287D65?style=flat-square)](LICENSE)

[Download](#download) · [RTL to Assembly](#rtl-to-assembly) · [Quick review](docs/INSTRUCTOR_REVIEW.md) · [Team](CONTRIBUTORS.md) · [Roadmap](docs/FOUNDATION_RESET.md)

</div>

## Download

**Try RTL to Assembly without a GitHub account or desktop installer:** Follow the [Quick review](docs/INSTRUCTOR_REVIEW.md) with Python 3 to compare the example output.

**Official Stable release — published 5 December 2026**

| Stable release | Platform | Setup | Portable |
|---|---|---|---|
| **[v1.0.0](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0)** | Windows x64 | [Download EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe) | [Download ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip) |

Setup includes the offline Microsoft WebView2 Evergreen installer and reuses an existing runtime. Portable requires an installed WebView2 runtime. Both packages are unsigned; verify their SHA-256 checksums and do not disable Windows protections. Keep existing Gen 1 installations and original documents; automatic migration is not qualified. No GitHub sign-in is required for public Release assets. Hosted installation and launch passed; a separate clean disconnected-machine test was not performed.

[Installation, checksums and source](docs/DOWNLOADS.md) · [Release notes](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0)

### Historical engineering review packages

**Earlier Gen 2 engineering candidate (Windows x64):** [Download matching Setup and Portable ZIPs](docs/DOWNLOADS.md#current-integrated-candidate--5-december-2026) · [exact source](https://github.com/mohammadrezamie/mano-studio/archive/389bcb41a89076433026f904a2e96bd77ffa9514.zip) · [native installed and Portable verification](https://github.com/mohammadrezamie/mano-studio/actions/runs/47553956876). GitHub sign-in is required; both packages expire 8 December 2026. All six candidate workflows, the 73,953-case independent RTL comparison, the 13 normal desktop RTL cases, clear confirmation and real native Save As tests passed. These unsigned review builds are not a public Stable release or verified upgrade. Keep original files and installations.

**Earlier verified Rust/Tauri Setup preview:** [Download earlier Setup ZIP](docs/DOWNLOADS.md#earlier-landed-setup-preview) · [exact source](https://github.com/mohammadrezamie/mano-studio/archive/b5047c14ef2dc32d86c459a6b151c39b424e1906.zip) · [Windows verification run](https://github.com/mohammadrezamie/mano-studio/actions/runs/47498353942). GitHub sign-in is required; this build expires on 8 December 2026 at 08:35 UTC. It passed hosted Windows installation, WebView smoke and uninstall. It is unsigned, not a public release or a verified upgrade. Keep your existing installation and original files.

**Prefer the familiar Python/Qt build for classroom review?** The Stable review package below remains available to signed-in testers. It is not approved for public redistribution; see [runtime and redistribution blocker #149](https://github.com/mohammadrezamie/mano-studio/issues/149).

**Historical Python/Qt review builds — 1 December 2026 (not public Stable or Beta)**

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Gen 1 Stable-track 1.0.1** (review only) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703/artifacts/15389278627) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703/artifacts/15388824904) | [2,180 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703) |
| **Gen 1 Beta-track 1.1.0-beta.2** (review only) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714/artifacts/15389338912) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714/artifacts/15389686830) | [2,772 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714) |

These are **temporary GitHub Actions review artifacts, not public releases**. Sign in to GitHub to download from this public repository. Artifacts are scheduled to expire on 28 February 2027. Extract the downloaded ZIP: Setup contains the installer EXE; Portable contains an application ZIP to extract completely. No separate Python or Qt installation is needed. The packages are unsigned; runtime security, third-party redistribution and independent Windows acceptance remain under review. Use a suitable trusted test system and do not bypass Windows security protections.

[Installation and checksums](docs/DOWNLOADS.md) · [Official releases](https://github.com/mohammadrezamie/mano-studio/releases) · [Report a problem](https://github.com/mohammadrezamie/mano-studio/issues)

## RTL to Assembly

The register-transfer translator converts **RTL text into assembly text**. The public Gen 2 desktop release uses the Rust core. The original standalone standard-library Python converter remains available for academic review and comparison.

- [**Open rtl_translator.py**](rtl_translator.py) — Persian technical comments.
- [Download Python source](https://raw.githubusercontent.com/mohammadrezamie/mano-studio/main/rtl_translator.py).
- [Reproducible quick review](docs/INSTRUCTOR_REVIEW.md) · [Supported notation](docs/RTL.md) · [Technical explanation](docs/TRANSLATOR.md).

```sh
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o result.asm
```

Compare with [expected assembly](examples/textbook_decoder_qualified.asm). The original Gen 1 desktop app invokes that Python converter; Gen 2 uses the independent Rust implementation. It recognizes the 25 named Basic Computer instructions in the documented dialect, including direct/indirect memory-reference forms. Unsupported or incomplete RTL is diagnosed; this is not a general HDL compiler.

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

Mano Studio's target is an offline engineering IDE with a VS Code-inspired workbench, direct-manipulation digital laboratories and a separate complete bilingual course. The Python/Qt review builds remain available. The published Rust/Tauri Gen 2 release passes the current independent RTL comparison with 16,396 gains over both pinned Python baselines, zero regressions and zero unsafe outcomes in that corpus. It is the first public Stable product release; full course coverage, clean offline bootstrap testing, project migration and signed updates remain open.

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
| Stable v1.0.0 | Rust + Tauri 2 + React/TypeScript + Monaco; public Windows x64 release |
| Forward Beta development | Gen 2 development branch; no public Beta release yet |
| Historical review builds | Python + Qt; not official releases |

[Experience and release-first requirements](docs/GEN2_EXPERIENCE.md). The Python-only restriction is lifted for new development. Existing behavior, plain text interoperability, diagnostic semantics and independently verified fixtures are migration contracts. [Architecture decision and evaluation](docs/NEXTGEN_ARCHITECTURE.md) · [Technology spike #179](https://github.com/mohammadrezamie/mano-studio/issues/179).

[Gen 2 experiment (development branch)](https://github.com/mohammadrezamie/mano-studio/tree/develop/nextgen-v2/nextgen/prototype) · [Windows packaging experiment #191](https://github.com/mohammadrezamie/mano-studio/pull/191) · [Native Rust circuit engine #193](https://github.com/mohammadrezamie/mano-studio/pull/193) (verified) · [React workbench #195](https://github.com/mohammadrezamie/mano-studio/pull/195) (verified in browser) · [Native React package #197](https://github.com/mohammadrezamie/mano-studio/pull/197) (verified) · [Initial Rust RTL #198](https://github.com/mohammadrezamie/mano-studio/pull/198) (verified) · [Timed RTL #200](https://github.com/mohammadrezamie/mano-studio/pull/200) (verified) · [Native RTL workbench #203](https://github.com/mohammadrezamie/mano-studio/pull/203) (installed verification passed) · [Monaco editor #205](https://github.com/mohammadrezamie/mano-studio/pull/205) (browser and hosted Windows package verified; merged) · [File import and installed editor #210](https://github.com/mohammadrezamie/mano-studio/pull/210) (verified and merged) · [Automatic RTL detection #211](https://github.com/mohammadrezamie/mano-studio/pull/211) (verified and merged) · [Explicit indirect execution #212](https://github.com/mohammadrezamie/mano-studio/pull/212) (verified and merged) · [Bilingual RTL diagnostics #213](https://github.com/mohammadrezamie/mano-studio/pull/213) (verified and merged) · [Keyboard circuit editing #215](https://github.com/mohammadrezamie/mano-studio/pull/215) (verified and merged) · [Distinctive gate symbols #217](https://github.com/mohammadrezamie/mano-studio/pull/217) (verified and merged) · [Complemented gates #219](https://github.com/mohammadrezamie/mano-studio/pull/219) (verified and merged) · [Live net inspection #220](https://github.com/mohammadrezamie/mano-studio/pull/220) (verified and merged) · [Circuit files #224](https://github.com/mohammadrezamie/mano-studio/pull/224) · [RTL notation and diagnostics #225](https://github.com/mohammadrezamie/mano-studio/pull/225) · [Stress corpus and guided mode #226](https://github.com/mohammadrezamie/mano-studio/pull/226) · [Long programs #227](https://github.com/mohammadrezamie/mano-studio/pull/227) · [Exhaustive addresses #228](https://github.com/mohammadrezamie/mano-studio/pull/228) · [Guided constants #229](https://github.com/mohammadrezamie/mano-studio/pull/229) · [Basic Computer execution core #230](https://github.com/mohammadrezamie/mano-studio/pull/230) (all verified and merged).

**Generation 2 Windows x64 engineering preview:** See the [download ledger](docs/DOWNLOADS.md#generation-2-engineering-previews) for the current development-branch package, its precise expiry and a source fallback. This separate preview includes the Gen 2 workbench and native bidirectional RTL/Assembly conversion. Hosted Windows installation, WebView smoke and uninstall passed on the listed revision; this is not physical Windows acceptance, a public release or a Stable/Beta upgrade. Native Save As, signed updates and complete migration are not qualified.

## Run from source

For the public Gen 2 source use the [v1.0.0 source and desktop build guide](https://github.com/mohammadrezamie/mano-studio/tree/v1.0.0/nextgen/desktop). The commands below run the historical Python/Qt implementation from main using Python 3.12.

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

## Quality and release status

The project is in active development. Reports of RTL conversion failures in installed builds and visual/usability defects remain open even when automated tests pass. Reliability is the first gate, followed by task-based visual and interaction acceptance; see [known limitations and quality gates](docs/QUALITY_GATES.md).

Stable v1.0.0 is public. All five exact candidate workflows passed, including the independent 73,953-case RTL comparison and hosted Windows install/export/launch/uninstall checks. Forward Beta remains in development. Trusted signing, automatic updates, migration and clean offline bootstrap testing remain open. The old Python/Qt drafts are still private; their distinct redistribution blocker is [#149](https://github.com/mohammadrezamie/mano-studio/issues/149). [Release policy](docs/RELEASE_POLICY.md) · [Actions](https://github.com/mohammadrezamie/mano-studio/actions).

## Team and acknowledgments

**Student development team**

- Seyed Mohammadreza Miremadi
- Radin Zamiri
- Aref Alipour
- Hamidreza Sedaghi

**Academic guidance:** Dr. Siavash Eshaghi, Assistant Professor and faculty member. The project originated in the Computer Architecture and Microcontroller course at Islamic Azad University — Science & Research Branch and is developed as an independent engineering and education project. No institutional endorsement is implied. [Team credits](CONTRIBUTORS.md).

Reference: M. Morris Mano, *Computer System Architecture*, third edition (1993), the provisional curriculum baseline. [References](docs/REFERENCES.md).

Original source: [MIT License](LICENSE). Third-party components retain their own licenses.
