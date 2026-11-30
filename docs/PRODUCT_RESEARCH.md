# Comparative product research — 30 November 2026

Latest direction: [Generation 2 architecture](NEXTGEN_ARCHITECTURE.md) compares Qt, C++/Qt Quick, Electron, and Rust/Tauri/React/TypeScript using official framework documentation. VS Code-inspired workbench conventions and Proteus-style direct manipulation are design references, not copied interfaces. The new stack remains an evaluation candidate.

Selective review of official documentation and public repositories. No third-party code or assets copied; no claim of exhaustive Internet coverage.

| Reference | Relevant workflow | Decision |
|---|---|---|
| [Proteus schematic capture](https://www.labcenter.com/documentation/mergedProjects/Schematic%20Capture%20Manual/INTRODUCTION/Introduction.htm) / [instruments](https://www.labcenter.com/instruments/) | Interactive schematic and measurement | Contextual component palette, inspector, digital probes, waveform results; exclude PCB and analog SPICE |
| [Logisim Evolution](https://github.com/logisim-evolution/logisim-evolution) | Digital components and chronograms | Digital circuit canvas, reusable components, signal timing |
| [Digital](https://github.com/hneemann/Digital) | Circuit test cases | Repeatable input vectors and expected-output reports |
| [Ripes](https://github.com/mortbopet/Ripes) | Processor visualization, code and cache | Focused program/datapath/memory views using real Mano state; no RISC-V substitution |
| [Nand2Tetris](https://www.nand2tetris.org/course) / [software](https://www.nand2tetris.org/software) | Structured learning projects and separate tools | Independent bilingual course linked to labs |
| [Mano educational simulator](https://github.com/Prk10/COE341_Simulator_Assembler/) | Basic Computer assembler and microoperations | Independent comparison lead; not evidence of identical semantics |
| [Qt main window](https://doc.qt.io/qtforpython-6/overviews/qtwidgets-mainwindow.html) | Menu, toolbar, dock, status bar | Retain Qt Widgets and pure Python engines |
| [Original 1993 third edition](https://openlibrary.org/books/OL1710230M/Computer_system_architecture) | 13 chapter sequence | Provisional curriculum; confirm instructor edition |
| [GitHub artifact access](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts) | Sign-in and retained artifacts | Current review links, expiry and release status in README |

Adopt workflows, not product branding, copied UI or code. Any future reuse needs explicit license/provenance review. [Foundation decision](FOUNDATION_RESET.md).
