# Product specification

> **Current product decision:** [Foundation reset](FOUNDATION_RESET.md) and [Generation 2 ADR](NEXTGEN_ARCHITECTURE.md) govern new development. The existing Python/Qt specification below remains a current-generation maintenance contract, not a restriction on future languages or desktop frameworks. Public identity is a professional engineering/learning product with [team credits](../CONTRIBUTORS.md).

> **Current direction (30 November 2026):** [Foundation reset](FOUNDATION_RESET.md) and the [documentation index](README.md) govern next-generation navigation. This document retains earlier design and implementation records. The Learning Center-first gateway is superseded by menu-first independent tools/labs and a separate course. The new shell is planned, not yet implemented.

Mano Studio — Build. Translate. Simulate. Learn.
Free offline-first open-source desktop IDE for Morris Mano, Computer System Architecture, 3rd ed., all 13 chapters as the long-term curriculum goal (verify instructor edition). Academic origin: RTL text input to assembly file output. Standard assembler additionally converts assembly to machine code; do not confuse the two.
## Requirements
Windows 10/11 x64 standalone Setup.exe, no Python installation required; PySide6 GUI, Python core, PyInstaller and Inno Setup. English default and Persian selectable, mirrored UI but LTR code. Dark/light themes, split editors, line numbers, syntax highlighting, diagnostics with line numbers, visual operation builder (add/edit/delete/reorder), TXT/RTL import, ASM export. Later HEX/BIN export, two-pass assembler, CPU simulator, memory/register inspector, step/run/reset, educational explanations, examples, autosave/recovery, shortcuts and printable report.
## Architecture
rtl_translator.py at root: pure Python, no GUI dependencies; deterministic translate(text) returning instructions, source mapping and diagnostics; CLI optional. mano/architecture/assembler.py and mano/architecture/simulator.py separate. main.py launches ui/; assets/, locales/, tests/, examples/, installer/, docs/. GUI builder emits RTL text and uses same translator, never bypasses it. Clearly identify readable translator source in the repository. No in-app source viewer (owner clarification). QSettings for preferences. pytest. GitHub Actions Windows build and release artifacts; public Releases API for update check with timeout, semantic version comparison, stable releases only, user-initiated download via official release page; no silent install. Offline core, no telemetry. Unsigned installer may trigger SmartScreen; test on clean Windows.
## UI
VS Code-inspired original design: explorer left, RTL and ASM editors center, diagnostics bottom, inspector right; welcome screen, bilingual settings, About, learning center. No copied branding. Accessibility and keyboard navigation.
## Academic acknowledgment
Persian (authoritative spelling):
به درخواست استاد سیاوش اسحقی، عضو هیئت علمی دانشگاه آزاد اسلامی، واحد علوم و تحقیقات؛ با سپاس از تعریف پروژه درس معماری کامپیوتر و میکروکنترلر و تشویق به یادگیری عملی. این پروژه مستقل دانشجویی با هدف پیوند مفاهیم کتاب درسی با تجربه تعاملی توسعه یافته است.

English:
Requested by Prof. Siavash Eshaghi, faculty member at Islamic Azad University — Science & Research Branch. With sincere appreciation for assigning the Computer Architecture and Microcontroller project and encouraging practical learning. This independent student project brings textbook concepts into an interactive learning environment.

The authoritative Persian spelling is «سیاوش اسحقی»; “Siavash Eshaghi” is its English transliteration. This is an independently developed student project and does not imply institutional endorsement, formal supervision, or a partnership.

## Expanded product decisions
All 25 named Basic Computer instructions in the documented provisional dialect, both direct and indirect memory addressing. Three synchronized input modes: expert text, on-screen symbol/hex keypad, guided operation builder. Light, Dark, Night (warm low glare), persistent language and theme, splash with acknowledgment pending verification, bilingual diagnostic help. See [UI design](UI_DESIGN.md) and [maintenance](MAINTAINABILITY.md).

## Permanent academic contract (owner clarification)
Keep rtl_translator.py as a single standalone Python file throughout the entire project, with complete actual RTL-to-ASM rules, validation, diagnostics and CLI; no imports from any project module or third-party library. Professor reviews this source; the student must be able to understand and explain it independently. Keep readable bilingual explanatory comments, standalone examples and defense guide synchronized. The UI calls translate() directly; no decoy or duplicated implementation. The remaining optional software may use justified technologies and licensed resources. Documentation is continuously maintained before/during/after changes. No release or installer activity until requested.

Quality-first owner override: no arbitrary app size cap; prioritize scientific correctness, modern visual polish, purposeful motion, complete book coverage and maintainable integrated features. See DESIGN_SYSTEM.md, TECH_STACK.md, CURRICULUM_COVERAGE.md and RELEASE_POLICY.md.
