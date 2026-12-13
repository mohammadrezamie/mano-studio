<div align="center">

<img src="nextgen/workbench/src/brand.svg" width="100" alt="Mano Studio logo">

# Mano Studio

**Build · Translate · Simulate · Learn**

An offline-first engineering laboratory and structured learning environment for computer architecture, inspired by M. Morris Mano's *Computer System Architecture*.

Design circuits, translate register-transfer notation, inspect processor execution, and learn architecture from first principles.

[![Windows x64](https://img.shields.io/badge/Windows-x64-2563EB?style=flat-square)](#download)
[![Rust](https://img.shields.io/badge/Rust-Gen%202%20engine-CE412B?style=flat-square)](#workspaces)
[![Languages](https://img.shields.io/badge/Languages-English%20%2F%20Persian-7664D8?style=flat-square)](#workspaces)
[![License](https://img.shields.io/badge/Source-MIT-287D65?style=flat-square)](LICENSE)

[Download](#download) · [Workspaces](#workspaces) · [Gallery](#visual-tour) · [Team](CONTRIBUTORS.md) · [Roadmap](docs/PRODUCT_MILESTONES_AND_FREE_SIGNING.md)

</div>

<div align="center">

<a href="docs/GEN2_GALLERY.md"><img src="docs/assets/gen2-v1/home-dark.png" width="900" alt="Mano Studio Stable 1.0.0 workbench in dark theme"></a>

<sub>Actual public Stable 1.0.0 browser capture · <a href="docs/GEN2_GALLERY.md">Original gallery and provenance</a></sub>

</div>

## Download

| Channel | Windows x64 | Status |
|---|---|---|
| **Stable 1.0.0** | [Setup EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe) · [Portable ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip) | Public |
| **Beta 1.1.0-beta.1** | [Setup EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe) · [Portable ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-v1.1.0-beta.1-Windows-x64.zip) | [Public prerelease](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.1) |

[Stable notes](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0) · [Beta notes](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.1) · [Checksums and installation](docs/DOWNLOADS.md) · [Report a bug](https://github.com/mohammadrezamie/mano-studio/issues)

Setup includes the offline WebView2 Evergreen installer and reuses an existing runtime. Portable requires an installed WebView2 runtime. Both are unsigned manual downloads; verify the SHA-256 checksums. No separate Python, Qt or Node.js runtime is needed. The application is designed for local core operations; the separate Microsoft WebView2 runtime can perform its own updates and diagnostic reporting. See [runtime privacy and distribution notes](docs/WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md). Keep original files and Gen 1 installations; automatic migration is not qualified. Hosted Windows installation and export checks passed; a separate clean disconnected-machine test was not performed.

**Security maintenance notice:** the published Stable and Beta 1 source locks contain the three `serde_json` advisories and four yanked entries confirmed by an independent audit. Application-specific exploitability has not been established. Corrected locks passed the recorded audit; replacement public packages are not yet available. Follow [security maintenance #659](https://github.com/mohammadrezamie/mano-studio/issues/659). Avoid opening untrusted project/input files while the maintenance releases are being qualified.

Beta installs separately from Stable. Hosted coexistence and independent uninstall passed for the published Beta 1; full settings isolation is not yet verified. Both public channels require manual updates. Existing release artwork and binaries are immutable.

## Release roadmap

| Version | Availability | Milestone |
|---|---|---|
| Stable 1.0.0 | Public | Current manual download |
| Stable 1.0.1 | Internal candidate | Security maintenance, hosted upgrade, native Persian export and manual recovery |
| Beta 1.1.0-beta.1 | Public prerelease | Current separate Beta download |
| Beta 1.1.0-beta.2 | Internal candidate | Eight exact qualification workflows and manual recovery passed; final release gates remain |
| Forward Academy | Development | Modular architecture, guided curriculum and interactive design |

### Stable 1.0.1

The frozen security-maintenance candidate passed its exact build and hosted upgrade. The separate [real installed Persian Save As acceptance](https://github.com/mohammadrezamie/mano-studio/actions/runs/49046692063) passed literal UTF-8 output, cancel and confirmed overwrite. Sampled preference persistence passed. The [manual recovery and embedded runtime review](https://github.com/mohammadrezamie/mano-studio/actions/runs/49047714987) also passed. The earlier internal localized smoke failure remains recorded; clean disconnected bootstrap, full data preservation and final redistribution/authenticity review remain open. No public 1.0.1 download yet.

### Beta 2

The **v1.1.0-beta.2** security-remediated candidate passed all eight exact build/regression workflows, independent artifact verification and hosted in-place Beta 1 upgrade/coexistence. The reviewed replacement lock has zero known RustSec vulnerabilities and zero yanked entries at the recorded database revision. One whole-lock maintenance advisory remains tracked; Chrono is absent from the candidate's active Windows dependency graph scopes. A real installed Windows interaction test also passed sampled language, theme, transparency, motion and onboarding persistence across restarts and Beta 1 → Beta 2 upgrade, with sampled Stable/Beta settings isolation. [Native Persian Save As and manual recovery](https://github.com/mohammadrezamie/mano-studio/actions/runs/49047308619) passed on the exact candidate. Full data preservation, clean disconnected bootstrap and final redistribution/authenticity acceptance remain incomplete. The candidate is not yet a public download. [Exact evidence and limitations](docs/GEN2_SECURITY_AND_UPGRADE_CHECKPOINT.md).

| Development lane | Checkpoint |
|---|---|
| Beta 2 release | [Frozen candidate #650](https://github.com/mohammadrezamie/mano-studio/pull/650) · [Candidate build](https://github.com/mohammadrezamie/mano-studio/actions/runs/49037999888) |
| Release evidence | [Exact hosted upgrade](https://github.com/mohammadrezamie/mano-studio/actions/runs/49039738679) · [Installed preference acceptance](https://github.com/mohammadrezamie/mano-studio/actions/runs/49043464147) · [Independent verifier #651](https://github.com/mohammadrezamie/mano-studio/pull/651) |
| Stable security maintenance | [Stable 1.0.1 review #483](https://github.com/mohammadrezamie/mano-studio/pull/483) · [Hosted upgrade passed](https://github.com/mohammadrezamie/mano-studio/actions/runs/49043616534) · [Security tracking #659](https://github.com/mohammadrezamie/mano-studio/issues/659) |
| Academy and simulation | [Guided learning and cross-chapter composition #648](https://github.com/mohammadrezamie/mano-studio/pull/648) |
| Future visual identity | [Faceted IC/M orbit design #652](https://github.com/mohammadrezamie/mano-studio/pull/652), integrated in forward development only |

Both channels' three independent native reports were cross-checked in [run 49048160014](https://github.com/mohammadrezamie/mano-studio/actions/runs/49048160014). [Durable audited report](docs/release-evidence/december-2026-native-audit.json) · [Evidence provenance](docs/release-evidence/december-2026-provenance.json). The packages remain unsigned and no automatic installation or public promotion is authorized.

### Candidate highlights

- Bidirectional RTL/Assembly conversion, improved diagnostics, classroom examples and protection against accidental project replacement.
- Microprogram control, CPU organization, instruction/vector and binary16 pipeline laboratories.
- Thirteen introductory bilingual guided units, 26 prediction exercises and 39 independent assessment questions; full textbook coverage remains in progress.
- Typed reusable ALU/register, counter and RAM composition with shared-clock execution. Saved projects contain the expanded graph, not editable module hierarchy.

These features describe the internal candidate, not all capabilities of the current public downloads. [Current product roadmap](docs/PRODUCT_MILESTONES_AND_FREE_SIGNING.md) · [Release policy](docs/RELEASE_POLICY.md).

## Visual tour

### Current public Stable

<table>
<tr><td width="50%"><a href="docs/assets/gen2-v1/refined-rtl-dark.png"><img src="docs/assets/gen2-v1/refined-rtl-dark.png" alt="English RTL workbench"></a><br><b>RTL to Assembly</b></td><td width="50%"><a href="docs/assets/gen2-v1/workbench-reverse-fa.png"><img src="docs/assets/gen2-v1/workbench-reverse-fa.png" alt="Persian reverse translator"></a><br><b>Assembly to RTL</b></td></tr>
<tr><td><a href="docs/assets/gen2-v1/refined-lab-dark.png"><img src="docs/assets/gen2-v1/refined-lab-dark.png" alt="Digital circuit lab"></a><br><b>Digital logic</b></td><td><a href="docs/assets/gen2-v1/refined-cpu-fa.png"><img src="docs/assets/gen2-v1/refined-cpu-fa.png" alt="Persian processor lab"></a><br><b>Basic Computer</b></td></tr>
</table>

### Next-generation preview — not released

<div align="center">
<img src="docs/assets/gen2-december/forward-brand.svg" width="100" alt="Future faceted IC/M orbit identity">
<p><b>Forward visual identity</b> · development artwork, not the public Stable icon</p>
</div>

<a href="docs/GEN2_DECEMBER_GALLERY.md"><img src="docs/assets/gen2-december/forward/home-dark.png" width="900" alt="Forward development workbench dark theme"></a>

<table>
<tr><td width="50%"><a href="docs/assets/gen2-december/beta2/refined-rtl-fa.png"><img src="docs/assets/gen2-december/beta2/refined-rtl-fa.png" alt="Beta 2 Persian translator preview"></a><br><b>Beta 2 · Persian translation</b></td><td width="50%"><a href="docs/assets/gen2-december/beta2/refined-sequential-fa.png"><img src="docs/assets/gen2-december/beta2/refined-sequential-fa.png" alt="Beta 2 sequential logic preview"></a><br><b>Beta 2 · Sequential logic</b></td></tr>
<tr><td><a href="docs/assets/gen2-december/forward/refined-learn-fa.png"><img src="docs/assets/gen2-december/forward/refined-learn-fa.png" alt="Forward learning workspace"></a><br><b>Forward · Learning</b></td><td><a href="docs/assets/gen2-december/forward/refined-lab-dark.png"><img src="docs/assets/gen2-december/forward/refined-lab-dark.png" alt="Forward circuit workspace"></a><br><b>Forward · Circuit design</b></td></tr>
</table>

### Visual module designer — development preview

<table>
<tr><td width="50%"><a href="docs/assets/gen2-module-topology/modules/module-topology-en.png"><img src="docs/assets/gen2-module-topology/modules/module-topology-en.png" alt="English module topology and connections"></a><br><b>Typed module topology · English</b></td><td width="50%"><a href="docs/assets/gen2-module-topology/modules/module-topology-fa.png"><img src="docs/assets/gen2-module-topology/modules/module-topology-fa.png" alt="Persian module topology and connections"></a><br><b>Typed module topology · Persian</b></td></tr>
</table>

[20 verified December captures](docs/GEN2_DECEMBER_GALLERY.md) · [12 historical Stable captures](docs/GEN2_GALLERY.md). Actual browser-test captures, not installed Windows screenshots. The new module designer is a forward development feature, not part of a public release. The exact browser test passed; native installer qualification is separate.

## Workspaces

| Area | Gen 2 scope |
|---|---|
| RTL and Assembly | Bidirectional conversion, editor, symbol keypad, guided notation, diagnostics and native export |
| Computer architecture | Basic Computer execution and selected interactive architecture tools |
| Digital logic | Circuit editing, truth tables, Boolean and sequential experiments |
| Learning | Chapter-linked exercises and demonstrations; full curriculum in progress |

The independent RTL corpus reported 73,953 correct Rust outcomes, 16,396 gains over each pinned Python baseline, zero regressions and zero unsafe outcomes in that corpus. Unsupported RTL is diagnosed rather than guessed. This is not a universal HDL compiler.

[View 12 actual Stable v1.0.0 workbench captures](docs/GEN2_GALLERY.md). The gallery is a historical released-source capture, not a screenshot of Beta 2 or the future design.

## Academic converter

The independent Python converter remains available for academic review and reproducible textbook examples. The Gen 2 desktop application uses the Rust engine, not the Python script.

[Open standalone converter](rtl_translator.py) · [Instructor review](docs/INSTRUCTOR_REVIEW.md) · [Supported RTL notation](docs/RTL.md)

```sh
python rtl_translator.py examples/textbook_decoder_qualified.rtl -o result.asm
```

## Source and development

| Path | Purpose |
|---|---|
| [nextgen/core](nextgen/core) | Rust engine and independent semantic tests |
| [nextgen/workbench](nextgen/workbench) | React, TypeScript and Monaco interface |
| [nextgen/desktop](nextgen/desktop) | Tauri desktop, Windows installer, native I/O |
| [nextgen/audit](nextgen/audit) | Independent engine comparison and dependency evidence |
| [docs](docs) | Product, release and learning documentation |
| [examples](examples) | Textbook RTL and assembly examples |

[Build guide](nextgen/desktop/README.md) · [Architecture](docs/NEXTGEN_ARCHITECTURE.md) · [Development and release lanes](docs/GEN2_REPOSITORY_TRANSITION.md)

```sh
cargo test --locked --manifest-path nextgen/core/Cargo.toml
cd nextgen/workbench
npm ci
npm run build
```

The public Stable tag is immutable. The main branch presents Gen 2 as the primary product; Stable maintenance and forward Beta have independent branches and verification. The legacy Python/Qt implementation is retained temporarily for academic review, historical reproducibility and remaining reference checks, not as the active product.

Historical Python/Qt source and review evidence: [archive branch](https://github.com/mohammadrezamie/mano-studio/tree/archive/gen1-python-qt) · [Original academic converter](rtl_translator.py) · [Historical download records](docs/DOWNLOADS.md#historical-pythonqt-review-packages).


## Team and acknowledgments

Student development team: Seyed Mohammadreza Miremadi, Radin Zamiri, Aref Alipour and Hamidreza Sedaghi.

Academic guidance: Dr. Siavash Eshaghi, Assistant Professor and faculty member at Islamic Azad University — Science & Research Branch. This independent student project originated in the Computer Architecture and Microcontroller course. No institutional endorsement is implied. [Contributors](CONTRIBUTORS.md).

Reference: M. Morris Mano, *Computer System Architecture*, third edition (1993). [References](docs/REFERENCES.md).

[MIT source license](LICENSE). Third-party components retain their licenses and notices.
