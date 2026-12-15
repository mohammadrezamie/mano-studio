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

[Download](#download) · [Quick start](docs/CLASSROOM_QUICKSTART.md) · [Workspaces](#workspaces) · [Gallery](#visual-tour) · [Team](CONTRIBUTORS.md) · [Contribute](CONTRIBUTING.md) · [Roadmap](docs/PRODUCT_MILESTONES_AND_FREE_SIGNING.md)

</div>

<div align="center">

<a href="docs/GEN2_DECEMBER_GALLERY.md"><img src="docs/assets/gen2-december/forward/home-dark.png" width="960" alt="Mano Studio Forward Academy workbench development preview"></a>

<strong>Forward Academy · December 2026</strong><br>
<sub>Latest verified browser capture · development preview only, not a public release.</sub>

</div>

<table>
<tr>
<td width="50%" align="center"><a href="docs/assets/gen2-december/forward/home-light.png"><img src="docs/assets/gen2-december/forward/home-light.png" alt="Forward Academy light theme preview"></a><br><strong>Forward · Light theme</strong></td>
<td width="50%" align="center"><a href="docs/assets/gen2-december/beta2/home-dark.png"><img src="docs/assets/gen2-december/beta2/home-dark.png" alt="Beta 2 candidate dark workbench"></a><br><strong>Beta 2 · released source capture</strong></td>
</tr>
</table>

<sub>All screenshots are original browser-test captures. Public downloads below are Stable 1.0.1 and Beta 1.1.0-beta.4; gallery labels retain their original source versions.</sub>

## Download

**Current full offline Setup packages — Windows x64**

| Channel | Windows x64 | Status |
|---|---|---|
| **Stable 1.0.1** | [Setup EXE (305 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/ManoStudio-Setup-v1.0.1-x64.exe) | [Latest](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.1) |
| **Beta 1.1.0-beta.4** | [Setup EXE (305 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.4/ManoStudio-Setup-v1.1.0-beta.4-x64.exe) | [Prerelease](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.4) |

[Stable notes](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.1) · [Beta notes](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.4) · [Checksums and installation](docs/DOWNLOADS.md) · [Code signing policy](docs/WINDOWS_CODE_SIGNING.md) · [Privacy Policy](PRIVACY.md) · [Report a bug](https://github.com/mohammadrezamie/mano-studio/issues)

Both Setup packages contain the actual Microsoft WebView2 Evergreen Standalone Installer and are designed to skip a suitable existing runtime or install the bundled prerequisite locally after user consent. No external runtime download, Python, Qt or Node.js runtime is required. No new runtime-dependent Portable is offered. These are unsigned manual downloads: verify SHA-256, keep Windows protections enabled, and save open work and back up documents/settings before upgrade.

The owner authorized publication without waiting for additional physical/disconnected Windows acceptance. Exact package and embedded bytes were independently audited, and [publication/readback](https://github.com/mohammadrezamie/mano-studio/actions/runs/49176363746) verified all five assets per channel. Actual disconnected installation and launch, runtime-present skip, upgrade, coexistence, rollback and complete settings/data preservation of these exact corrected packages remain unverified. Automatic installation remains disabled. WebView2 has separate Microsoft update/diagnostic behavior; see [runtime privacy and distribution notes](docs/WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md).

**Historical packages (not recommended as current downloads):** Beta 2 Setup requires a preinstalled runtime and was rejected by the owner as a packaging deviation. Older Stable and Beta 1 have the recorded lockfile advisories; avoid untrusted files on those releases. See [security maintenance #659](https://github.com/mohammadrezamie/mano-studio/issues/659). Historical assets are unchanged.

| Channel | Windows x64 | Status |
|---|---|---|
| Stable 1.0.0 (historical) | [Setup EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe) · [Portable ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip) | Historical |
| Beta 1.1.0-beta.3 (historical) | [Setup EXE (305 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.3/ManoStudio-Setup-v1.1.0-beta.3-x64.exe) | [Previous prerelease](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.3) |
| Beta 1.1.0-beta.2 (packaging deviation) | [Setup EXE (5.75 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/ManoStudio-Setup-v1.1.0-beta.2-x64.exe) · [Portable ZIP (8.06 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/ManoStudio-v1.1.0-beta.2-Windows-x64.zip) | [Historical noncompliant Setup](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.2) |
| Beta 1.1.0-beta.1 (historical) | [Setup EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe) · [Portable ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-v1.1.0-beta.1-Windows-x64.zip) | [Previous prerelease](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.1) |

## Start learning in one session

[Classroom quick start](docs/CLASSROOM_QUICKSTART.md) walks through an RTL-to-Assembly translation, a complete CPU program with carry and memory store, and interactive Gray/BCD/parity experiments using the current public Beta 4. [Voluntary feedback guide](docs/CLASSROOM_PILOT.md) · [Contribution guide](CONTRIBUTING.md). No account, telemetry, endorsement or repository engagement is required for these exercises.

## Release roadmap

| Version | Availability | Milestone |
|---|---|---|
| Stable 1.0.0 | Historical | Previous manual download |
| Stable 1.0.1 | Public Latest | Security maintenance, full offline Setup, manual download |
| Beta 1.1.0-beta.1 | Historical prerelease | Previous separate Beta download |
| Beta 1.1.0-beta.2 | Historical packaging deviation | Product/security fixes retained; offline Setup correction shipped in Beta 3 |
| Beta 1.1.0-beta.3 | Historical prerelease | Full offline packaging correction, manual download |
| Beta 1.1.0-beta.4 | Current public prerelease | Expanded academy and translator usability, full offline Setup |
| Forward Academy | Development | Modular architecture, guided curriculum and interactive design |

### Stable 1.0.1

The frozen security-maintenance candidate passed its exact build and hosted upgrade. The separate [real installed Persian Save As acceptance](https://github.com/mohammadrezamie/mano-studio/actions/runs/49046692063) passed literal UTF-8 output, cancel and confirmed overwrite. Sampled preference persistence passed. The [manual recovery and embedded runtime review](https://github.com/mohammadrezamie/mano-studio/actions/runs/49047714987) also passed. The earlier internal localized smoke failure remains recorded. The corrected full offline 1.0.1 Setup is now public under the explicit owner manual-publication instruction; its exact package was independently byte-audited and all published assets were read back. Actual disconnected bootstrap, in-place upgrade of the corrected package and complete data preservation remain unverified. Unsigned, manual-only.

### Beta 2

The **v1.1.0-beta.2** security-remediated candidate passed all eight exact build/regression workflows, independent artifact verification and hosted in-place Beta 1 upgrade/coexistence. The reviewed replacement lock has zero known RustSec vulnerabilities and zero yanked entries at the recorded database revision. One whole-lock maintenance advisory remains tracked; Chrono is absent from the candidate's active Windows dependency graph scopes. A real installed Windows interaction test also passed sampled language, theme, transparency, motion and onboarding persistence across restarts and Beta 1 → Beta 2 upgrade, with sampled Stable/Beta settings isolation. [Native Persian Save As and manual recovery](https://github.com/mohammadrezamie/mano-studio/actions/runs/49047308619) passed on the exact candidate. The system-runtime-required manual package was published as a [prerelease](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.2), but the owner rejected the packaging scope deviation. It is not a compliant replacement for the offline Setup. Final native acceptance and independent exact-byte audit passed; the [publication workflow](https://github.com/mohammadrezamie/mano-studio/actions/runs/49143970463) verified the public asset bytes. Full settings/unsaved-draft preservation and bundled-runtime offline bootstrap remain unqualified. [Exact evidence and limitations](docs/GEN2_SECURITY_AND_UPGRADE_CHECKPOINT.md).

| Development lane | Checkpoint |
|---|---|
| Beta 2 release | [Public release](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.2) · [Frozen candidate #650](https://github.com/mohammadrezamie/mano-studio/pull/650) · [Candidate build](https://github.com/mohammadrezamie/mano-studio/actions/runs/49037999888) |
| Release evidence | [Exact hosted upgrade](https://github.com/mohammadrezamie/mano-studio/actions/runs/49039738679) · [Installed preference acceptance](https://github.com/mohammadrezamie/mano-studio/actions/runs/49043464147) · [Independent verifier #651](https://github.com/mohammadrezamie/mano-studio/pull/651) |
| Stable security maintenance | [Stable 1.0.1 review #483](https://github.com/mohammadrezamie/mano-studio/pull/483) · [Hosted upgrade passed](https://github.com/mohammadrezamie/mano-studio/actions/runs/49043616534) · [Security tracking #659](https://github.com/mohammadrezamie/mano-studio/issues/659) |
| Academy and simulation | [Guided learning and cross-chapter composition #648](https://github.com/mohammadrezamie/mano-studio/pull/648) |
| Future visual identity | [Faceted IC/M orbit design #652](https://github.com/mohammadrezamie/mano-studio/pull/652), integrated in forward development only |

Both channels' three independent native reports were cross-checked in [run 49048160014](https://github.com/mohammadrezamie/mano-studio/actions/runs/49048160014). [Durable audited report](docs/release-evidence/december-2026-native-audit.json) · [Evidence provenance](docs/release-evidence/december-2026-provenance.json). All packages remain unsigned; no automatic installation is authorized. The compact Beta 2 manual release has separate historical evidence. Current Stable 1.0.1 and Beta 4 use the restored full offline Setup. [Beta 4 publication and exact public readback](https://github.com/mohammadrezamie/mano-studio/actions/runs/49416229770) passed.

### Candidate highlights

- Bidirectional RTL/Assembly conversion, improved diagnostics, classroom examples and protection against accidental project replacement.
- Microprogram control, CPU organization, instruction/vector and binary16 pipeline laboratories.
- Thirteen introductory bilingual guided units, 26 prediction exercises and 39 independent assessment questions; full textbook coverage remains in progress.
- Typed reusable ALU/register, counter and RAM composition with shared-clock execution. Saved projects contain the expanded graph, not editable module hierarchy.

These features describe the Beta 2 product milestone, not all capabilities of Stable 1.0.0. [Current product roadmap](docs/PRODUCT_MILESTONES_AND_FREE_SIGNING.md) · [Release policy](docs/RELEASE_POLICY.md).

## Visual tour

These are original Chromium screenshots from successful workbench tests, not generated mockups. Development images are labeled separately from public release captures. Open the linked galleries for full-size screenshots and capture provenance.

### Public Stable 1.0.0

<div align="center"><a href="docs/GEN2_GALLERY.md"><img src="docs/assets/gen2-v1/home-dark.png" width="900" alt="Public Stable 1.0.0 workbench"></a><br><strong>Released workbench · Stable 1.0.0</strong></div>

<table>
<tr><td width="50%"><a href="docs/assets/gen2-v1/refined-rtl-dark.png"><img src="docs/assets/gen2-v1/refined-rtl-dark.png" alt="Stable English RTL editor"></a><br><strong>RTL → Assembly · English</strong></td><td width="50%"><a href="docs/assets/gen2-v1/workbench-reverse-fa.png"><img src="docs/assets/gen2-v1/workbench-reverse-fa.png" alt="Stable Persian Assembly to RTL editor"></a><br><strong>Assembly → RTL · فارسی</strong></td></tr>
<tr><td><a href="docs/assets/gen2-v1/refined-lab-dark.png"><img src="docs/assets/gen2-v1/refined-lab-dark.png" alt="Stable digital circuit laboratory"></a><br><strong>Digital logic</strong></td><td><a href="docs/assets/gen2-v1/refined-cpu-fa.png"><img src="docs/assets/gen2-v1/refined-cpu-fa.png" alt="Stable Basic Computer laboratory"></a><br><strong>Basic Computer · فارسی</strong></td></tr>
</table>

### Public Beta 2 · browser captures of released source

<table>
<tr><td width="50%"><a href="docs/assets/gen2-december/beta2/home-light.png"><img src="docs/assets/gen2-december/beta2/home-light.png" alt="Beta 2 candidate light workbench"></a><br><strong>Beta 2 · Light theme</strong></td><td width="50%"><a href="docs/assets/gen2-december/beta2/refined-rtl-fa.png"><img src="docs/assets/gen2-december/beta2/refined-rtl-fa.png" alt="Beta 2 Persian RTL editor"></a><br><strong>RTL editor · فارسی</strong></td></tr>
<tr><td><a href="docs/assets/gen2-december/beta2/refined-sequential-fa.png"><img src="docs/assets/gen2-december/beta2/refined-sequential-fa.png" alt="Beta 2 sequential logic laboratory"></a><br><strong>Sequential logic · فارسی</strong></td><td><a href="docs/assets/gen2-december/beta2/representation-live.png"><img src="docs/assets/gen2-december/beta2/representation-live.png" alt="Beta 2 number representation lesson"></a><br><strong>Number representation</strong></td></tr>
</table>

### Forward Academy · development preview, not released

<p>The Forward line is the latest design direction. The screenshots below show its editor, native CPU workspace, circuit laboratory and bilingual Academy; none is represented as a public download.</p>

<table>
<tr><td width="50%"><a href="docs/assets/gen2-december/forward/refined-rtl-dark.png"><img src="docs/assets/gen2-december/forward/refined-rtl-dark.png" alt="Forward RTL workbench"></a><br><strong>RTL workspace</strong></td><td width="50%"><a href="docs/assets/gen2-december/forward/refined-cpu-fa.png"><img src="docs/assets/gen2-december/forward/refined-cpu-fa.png" alt="Forward Basic Computer workspace"></a><br><strong>Basic Computer · فارسی</strong></td></tr>
<tr><td><a href="docs/assets/gen2-december/forward/refined-lab-dark.png"><img src="docs/assets/gen2-december/forward/refined-lab-dark.png" alt="Forward circuit design laboratory"></a><br><strong>Circuit design</strong></td><td><a href="docs/assets/gen2-december/forward/refined-learn-fa.png"><img src="docs/assets/gen2-december/forward/refined-learn-fa.png" alt="Forward learning workspace"></a><br><strong>Academy · فارسی</strong></td></tr>
</table>

### Visual module designer · development preview

<table>
<tr><td width="50%"><a href="docs/assets/gen2-module-topology/modules/module-topology-en.png"><img src="docs/assets/gen2-module-topology/modules/module-topology-en.png" alt="English typed module topology and connections"></a><br><strong>Typed module topology · English</strong></td><td width="50%"><a href="docs/assets/gen2-module-topology/modules/module-topology-fa.png"><img src="docs/assets/gen2-module-topology/modules/module-topology-fa.png" alt="Persian typed module topology and connections"></a><br><strong>Typed module topology · فارسی</strong></td></tr>
</table>

[Open the complete December gallery](docs/GEN2_DECEMBER_GALLERY.md) · [Open the 12-image public Stable gallery](docs/GEN2_GALLERY.md). The gallery includes capture source commits and provenance. Browser-test captures are not installed Windows screenshots; native installer qualification is tracked separately.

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
