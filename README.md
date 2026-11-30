<div align="center">

<img src="docs/assets/mano-studio.svg" width="112" alt="Mano Studio M-chip logo">

# Mano Studio

**Computer architecture, from notation to execution.**

An offline-first desktop environment for Morris Mano's *Computer System Architecture*.<br>
Write register-transfer language, translate it into assembly, inspect a computer in motion,<br>
and explore digital logic through interactive educational tools.

[![Windows x64](https://img.shields.io/badge/Windows-x64-2563EB?style=flat-square&logo=windows&logoColor=white)](#download)
[![Python](https://img.shields.io/badge/Python-3.12%20%2F%203.14-3776AB?style=flat-square&logo=python&logoColor=white)](#quick-start)
[![Qt](https://img.shields.io/badge/Qt-PySide6-41CD52?style=flat-square&logo=qt&logoColor=white)](#architecture)
[![Languages](https://img.shields.io/badge/Languages-English%20%2F%20Persian-7664D8?style=flat-square)](#a-workspace-that-adapts)
[![License](https://img.shields.io/badge/License-MIT-287D65?style=flat-square)](LICENSE)
[![Release status](https://img.shields.io/badge/Releases-In%20review-E5A344?style=flat-square)](#release-status)

[**Download**](#download) · [Explore the workspace](#explore-the-workspace) · [Academic core](#academic-core) · [Quick start](#quick-start) · [Documentation](#documentation)

<a href="docs/assets/workbench/en-dark.png"><img src="docs/assets/workbench/en-dark.png" width="940" alt="Mano Studio Stable candidate: dark RTL editor and translated assembly"></a>

<sub>Stable 1.0.0 RTL Workbench · actual desktop capture, dark theme</sub>

</div>

---

## Download

**Windows desktop & laptop · Intel / AMD 64-bit (x64) · Windows 10/11 target**

Choose **Setup** for a normal installation or **Portable** to run without installing. Both contain the same application for their respective version, with Python and Qt application components bundled. The Microsoft Visual C++ x64 Runtime is a system prerequisite; Setup checks for it and opens Microsoft's official download if it is missing.

> **Classroom and release review, 29 November 2026.** Both native-TLS Windows x64 review installers passed fresh installation, launch, uninstall and same-version replacement from their earlier OpenSSL packages in Windows CI. Both releases remain private drafts. Independent Windows acceptance, exact-runtime security review and Qt redistribution review remain open. [Release evidence](docs/WORKBENCH_RELEASE_EVIDENCE.md) · [Delivery plan and open issues](docs/PROJECT_DELIVERY_PLAN_FA.md)

### Download table

| Version | Architecture | Setup — recommended | Portable | Release status |
| :--- | :---: | :---: | :---: | :--- |
| **1.0.0 Stable** | Windows x64 | Not publicly available | Not publicly available | Private draft · [classroom Workbench verification](https://github.com/mohammadrezamie/mano-studio/actions/runs/46224121343) |
| **1.1.0-beta.1 Beta** | Windows x64 | Not publicly available | Not publicly available | Private prerelease draft · [candidate evidence](https://github.com/mohammadrezamie/mano-studio/actions/runs/46222593761) |

<sub>These are release targets, not download links. Permanent installers and Portable ZIPs will be listed only after the exact replacement artifacts pass full regression, packaging, installation, provenance, security and redistribution review.</sub>

[![Official GitHub Releases](https://img.shields.io/badge/GitHub-Official%20Releases-24292F?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mohammadrezamie/mano-studio/releases)

### Setup or Portable?

| **Setup (.exe)** | **Portable (.zip)** |
| --- | --- |
| Recommended for everyday use and classroom demonstrations. | Useful for temporary use or carrying the program to another compatible PC. |
| Run the installer; optionally create a desktop shortcut. Launch from Start Menu. | Extract the complete ZIP and run `ManoStudio.exe` from the extracted folder. |
| Uninstall through Windows settings. | Remove the extracted program folder; preferences may remain in the Windows user profile. |

<details>
<summary>System compatibility, verification and other platforms</summary>

Check **Settings → System → About → System type** before downloading.

| Platform | Availability |
| --- | --- |
| Windows 11 x64 / Windows 10 x64 | Target platforms. Earlier candidates passed hosted Windows installer profiles; the current notice-corrected replacements are under fresh verification. Independent clean physical/VM Windows 10/11 compatibility and interactive acceptance remain unverified. Use a security-supported Windows edition. |
| Windows x86 (32-bit) | Not available; current Qt/PySide6 dependencies lack official x86 Windows wheels. |
| Windows ARM64 | No verified native package or emulation support yet. |
| Linux / macOS | Source development only with compatible dependencies; no official installer. |
| Android / iOS | Not supported by this desktop application. |

Additional architecture feasibility is tracked in [#54](https://github.com/mohammadrezamie/mano-studio/issues/54). The standalone Python translator remains independent of desktop GUI dependencies.

Verify the matching SHA-256 checksum when a package becomes available on the official Releases page. Neither candidate is Authenticode-signed. Applicable security, redistribution and independent native acceptance reviews remain open. The private drafts still require refresh with the new exact-byte replacement packages; historical assets must remain excluded from public promotion. GitHub/Sigstore post-build verification of the earlier frozen candidates passed; it is not Authenticode.

</details>

---

## Built for learning by doing

Mano Studio brings the textbook's concepts into one cohesive desktop application. Its primary purpose is to convert supported Mano RTL notation to assembly. The additional workspaces let students explore the relationships between instructions, registers, memory, digital circuits and the underlying computer architecture.

| Workspace | Highlights |
| --- | --- |
| **RTL Studio** | Text editor, guided instruction builder, symbol pad, diagnostics and plain-text assembly export |
| **Basic Computer** | Assembly, instruction execution, register and memory inspection, debugger and execution traces |
| **Digital Logic Lab** | Interactive gates, truth tables, Boolean equations, sequential circuits, Karnaugh maps and state design |
| **Learning Center** | Searchable exercises and links to interactive models across 13 indexed textbook chapters |

The curriculum coverage is partial and explicitly tracked; indexing every chapter does not mean implementing every topic in the book.

## Explore the workspace

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/assets/screenshots/builder.png"><img src="docs/assets/screenshots/builder.png" width="100%" alt="Guided RTL instruction builder in light theme"></a>
<br><strong>01 · Guided RTL authoring</strong><br>
<sub>Build supported instructions using visual controls and hexadecimal entry.</sub>
</td>
<td width="50%" valign="top">
<a href="docs/assets/screenshots/computer.png"><img src="docs/assets/screenshots/computer.png" width="100%" alt="Basic Computer simulation with register and common bus view"></a>
<br><strong>02 · Basic Computer</strong><br>
<sub>Assemble and execute programs while inspecting the machine state.</sub>
</td>
</tr>
<tr>
<td valign="top">
<a href="docs/assets/screenshots/logic.png"><img src="docs/assets/screenshots/logic.png" width="100%" alt="Digital logic lab with full-adder circuit and truth table"></a>
<br><strong>03 · Digital Logic Lab</strong><br>
<sub>Explore circuit connections, truth tables and Boolean expressions.</sub>
</td>
<td valign="top">
<a href="docs/assets/screenshots/debugger.png"><img src="docs/assets/screenshots/debugger.png" width="100%" alt="Instruction debugger in night theme"></a>
<br><strong>04 · Debugger</strong><br>
<sub>Review instruction execution and trace the effects of a program.</sub>
</td>
</tr>
<tr>
<td valign="top">
<a href="docs/assets/screenshots/learning.png"><img src="docs/assets/screenshots/learning.png" width="100%" alt="Learning Center with textbook chapter index"></a>
<br><strong>05 · Learning Center</strong><br>
<sub>Find hands-on activities and record practice progress locally.</sub>
</td>
<td valign="top">
<a href="docs/assets/screenshots/live.png"><img src="docs/assets/screenshots/live.png" width="100%" alt="Live instruction fetch with highlighted registers"></a>
<br><strong>06 · Live computer view</strong><br>
<sub>Follow register transfers and the machine's control state.</sub>
</td>
</tr>
</table>

All six workspace images are actual captures from the tested **Stable 1.0.0 candidate**, not concept art.

## A workspace that adapts

The Mano Glass interface combines a restrained glass-inspired visual identity with readable editors, dedicated workspaces and locally stored preferences. Choose Light, Dark or Night, disable decorative effects, or reduce motion.

English and Persian are built into the interface, including right-to-left layout. Core application functions work offline; an explicit update check is the only planned network-facing product interaction in the current candidate.

<div align="center">
<a href="docs/assets/workbench/fa-dark.png"><img src="docs/assets/workbench/fa-dark.png" width="820" alt="Actual Persian right-to-left RTL editor in dark theme"></a>
<br><sub>Persian RTL Workbench · Stable 1.0.0 candidate</sub>
</div>

## Looking ahead — Beta

The forward Beta line is developed independently so new teaching tools do not delay Stable acceptance.

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/assets/screenshots/timing.png"><img src="docs/assets/screenshots/timing.png" width="100%" alt="Beta instruction timing inspector"></a>
<br><strong>Instruction timing inspector</strong><br>
<sub>Inspect timing groups and register changes across a CPU instruction.</sub>
</td>
<td width="50%" valign="top">
<a href="docs/assets/screenshots/omega.png"><img src="docs/assets/screenshots/omega.png" width="100%" alt="Beta Omega interconnection network with active paths"></a>
<br><strong>Interconnection networks</strong><br>
<sub>Explore switching paths through an Omega network model.</sub>
</td>
</tr>
</table>

These images come from the tested **1.1.0-beta.1 candidate**. Beta is not a guarantee of complete textbook coverage.

<details>
<summary>Screenshot provenance and additional previews</summary>

The two Workbench previews are actual local Linux Qt captures. Their source revision and SHA-256 hashes are recorded with [the Workbench evidence](docs/WORKBENCH_RELEASE_EVIDENCE.md#workbench-preview-captures). The teaching-view gallery uses Windows offscreen captures with separate [artifact provenance](docs/assets/screenshots/provenance.json).

- [Stable regression and desktop capture run](https://github.com/mohammadrezamie/mano-studio/actions/runs/45961164536)
- [Beta parallel regression and visual run](https://github.com/mohammadrezamie/mano-studio/actions/runs/46000977462)
- [Screenshot import verification](https://github.com/mohammadrezamie/mano-studio/actions/runs/46003825766)

Offscreen CI screenshots demonstrate the captured interface, not independent native Windows usability acceptance.

</details>

## Academic core

**One standalone file. No GUI dependencies.**

The assignment's RTL-to-assembly converter is implemented in [`rtl_translator.py`](rtl_translator.py). It uses only the Python standard library, supports the 25 named Basic Computer instructions in the documented provisional dialect, and can be run independently of the desktop application.

```sh
python rtl_translator.py examples/add.rtl -o result.asm
```

The desktop editor invokes the same translator; the optional simulation and learning tools remain separate.

[Download the Python source](https://raw.githubusercontent.com/mohammadrezamie/mano-studio/main/rtl_translator.py) · [RTL dialect](docs/RTL.md) · [Translator guide](docs/TRANSLATOR.md) · [Example input](examples/add.rtl)

## Quick start

For a source development preview, use a compatible Python 3.12 environment:

```sh
git clone https://github.com/mohammadrezamie/mano-studio.git
cd mano-studio
python -m venv .venv
```

Activate the environment on Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install the dependencies and start the application:

```sh
python -m pip install -r requirements.txt
python main.py
```

Choose your language, enter supported RTL, translate, and export the result. Press **Ctrl+K** to open the Learning Center.

For local regression checks:

```sh
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

For a packaged Windows installation, see the [download table](#download-table). Setup includes the application-private runtime; installing Python or Qt separately is not required.

## Architecture

```mermaid
flowchart LR
    A["RTL text / guided builder"] --> B["rtl_translator.py"]
    B --> C["Assembly text"]
    D["PySide6 desktop UI"] --> B
    D --> E["Basic Computer"]
    D --> F["Digital Logic Lab"]
    D --> G["Learning Center"]
```

The dependency-free academic core is kept separate from the desktop shell and educational models. User preferences and core learning workflows remain local.

[Technology decisions](docs/TECH_STACK.md) · [Maintainability](docs/MAINTAINABILITY.md)

## Release status

Two independent release tracks, one application. Stable focuses on reliability and Beta advances the educational features.

| Track | Verified checkpoint | Current decision |
| --- | --- | --- |
| Stable `1.0.0` | [RTL Workbench Windows CI](https://github.com/mohammadrezamie/mano-studio/actions/runs/46224121343) · [Compact layout](https://github.com/mohammadrezamie/mano-studio/pull/120) | Classroom review package. Public draft still targets an earlier source revision. |
| Beta `1.1.0-beta.1` | [Native TLS Windows CI](https://github.com/mohammadrezamie/mano-studio/actions/runs/46222593761) · [Setup replacement fix](https://github.com/mohammadrezamie/mano-studio/pull/114) | Private draft. Select and review a supported runtime before public promotion. |
| Stable `1.0.1` maintenance | [Windows and Ubuntu regression and Windows candidate](https://github.com/mohammadrezamie/mano-studio/actions/runs/46188706528) | Independent maintenance line. |
| Beta `1.1.0-beta.2` development | [Onboarding integration](https://github.com/mohammadrezamie/mano-studio/pull/91) · [full regression and Windows build](https://github.com/mohammadrezamie/mano-studio/actions/runs/46223447121) | 2,238 tests per OS passed. [PR #113](https://github.com/mohammadrezamie/mano-studio/pull/113) added thirteen runnable CPU lessons and repaired Windows packaging. |

Hosted Windows checks cover the classroom package but independent Windows acceptance, exact runtime security and Qt/PySide corresponding-source and relink review remain open. The classroom Setup is unsigned. Automated in-app installation requires a trusted publisher identity and verified upgrade recovery. [Release policy](docs/RELEASE_POLICY.md) · [Delivery plan](docs/PROJECT_DELIVERY_PLAN_FA.md)

Follow [Stable #4](https://github.com/mohammadrezamie/mano-studio/issues/4), [Beta #23](https://github.com/mohammadrezamie/mano-studio/issues/23), [Actions](https://github.com/mohammadrezamie/mano-studio/actions) and [Releases](https://github.com/mohammadrezamie/mano-studio/releases) for live evidence. Next-generation development continues independently on [maintenance/stable-next (1.0.1)](https://github.com/mohammadrezamie/mano-studio/tree/maintenance/stable-next) and [develop/next-beta (1.1.0-beta.2)](https://github.com/mohammadrezamie/mano-studio/tree/develop/next-beta).

## Documentation

| Getting started | Technical reference |
| --- | --- |
| [Project specification](docs/PROJECT.md) | [RTL dialect](docs/RTL.md) |
| [Status](docs/STATUS.md) | [Computer simulator](docs/SIMULATOR.md) |
| [Delivery plan and issue review (Persian)](docs/PROJECT_DELIVERY_PLAN_FA.md) | [Logic Lab](docs/LOGIC_LAB.md) |
| [Historical roadmap](docs/ROADMAP.md) | [Standalone translator and defense guide](docs/TRANSLATOR.md) |
| [Workbench release evidence](docs/WORKBENCH_RELEASE_EVIDENCE.md) | [Windows readiness](docs/WINDOWS_READINESS.md) |
| [Qt/PySide source and relinking guide](docs/RELINKING.md) | [Third-party notices](docs/REFERENCES.md) |
| [Learning Center](docs/LEARNING_CENTER.md) | [Curriculum coverage](docs/CURRICULUM_COVERAGE.md) |
| [Exercises](docs/EXERCISES.md) | [Release policy](docs/RELEASE_POLICY.md) |
| [Design system](docs/DESIGN_SYSTEM.md) | [Brand system](docs/BRAND_SYSTEM.md) |
| [Continuation checkpoint](docs/CONTINUE.md) | [Documentation policy](docs/DOCUMENTATION_POLICY.md) |

Contributors: read [AGENTS.md](AGENTS.md) and [CONTINUE.md](docs/CONTINUE.md). Keep source, documentation and verified release evidence aligned. Do not introduce optional features into a frozen release candidate.

## Acknowledgments and license

An independent educational project for the computer architecture course, inspired by M. Morris Mano's *Computer System Architecture*. Academic acknowledgment and institutional details remain subject to verification; no official endorsement is implied.

Mano Studio source is available under the [MIT License](LICENSE). Third-party components retain their own licenses. See [technical references](docs/REFERENCES.md).


## Repository layout

See the [repository layout guide](docs/REPOSITORY_LAYOUT.md). Application engines are under mano/, presentation under ui/, and developer tools under scripts/. The [standalone academic converter](rtl_translator.py) remains at the root.
