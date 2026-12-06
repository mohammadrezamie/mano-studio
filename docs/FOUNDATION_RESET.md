# Mano Studio — product foundation reset

**Implementation status (6 December 2026):** the product foundation is now embodied in the public Gen 2 Stable v1.0.0 release. The active desktop stack is Rust + Tauri 2 + React/TypeScript. The former Python/Qt desktop is historical; the standalone Python converter remains a separate academic/reference tool, not the Gen 2 runtime. See [adopted architecture](NEXTGEN_ARCHITECTURE.md), [public downloads](DOWNLOADS.md), and [current status](STATUS.md).

**Owner-directed product specification (30 November–1 December 2026).** This document records the intended professional engineering and education product, not a claim that every requirement is complete. The public Stable release is the starting point for the next roadmap stages. Preserve correctness, user data, interoperability and exact release evidence. [Epic #171](https://github.com/mohammadrezamie/mano-studio/issues/171).

## Identity and scope

A specialized offline, bilingual computer architecture engineering application, accompanied by a separate complete Mano course. Not a general Proteus replacement, analog SPICE simulator, PCB editor, general HDL compiler or textbook reproduction. The original RTL-to-ASM functionality remains independently accessible; future languages are unrestricted.

## Desktop navigation

[Experience and release-first requirements](GEN2_EXPERIENCE.md) govern first-run setup, Liquid Glass design, actual code adoption and early installer proof. The tour is offered on first launch, fully skippable and replayable.

Use a VS Code-inspired workbench: native-style menu, compact activity bar, context-sensitive explorer, tabbed documents, flexible central work area, optional inspector, bottom results/problems/waveforms panel and status bar. The Rust/Tauri desktop shell is the active implementation; Qt is retained only as historical reference material. Avoid compulsory learning cards, duplicated controls, giant nested tabs and crowded dashboards. Provide independent Tools, Labs and Learn routes.

| Menu | Content |
|---|---|
| File | New/open/save project, recent, RTL/ASM import, export, exit |
| Edit | Undo/redo, clipboard, selection, context commands |
| View | Docks, zoom, reset layout, themes, reduced motion |
| Tools | RTL → ASM, verified ASM → RTL, assembler, number/data converters |
| Labs | Digital Logic, Digital Components, RTL/Bus, Basic Computer, Microprogrammed Control, CPU, Pipeline/Vector, Arithmetic, I/O, Memory, Multiprocessors |
| Learn | Separate syllabus, original lessons, worked examples, practice, quizzes, local progress |
| Help | Context help, error guide, onboarding replay, About, explicit update check |

Settings accessible consistently. Stable route IDs and bilingual actions; global search optional, not a gateway. Learn links to existing tools without duplicating engines or altering unsaved work.

## Engineering workspace contract

- Logic: drag components from a library into a zoomable schematic, move/rotate/snap/align them, connect typed pins with routed wires and junctions, toggle inputs, observe computed signal values, inspect probes and waveform/test-vector results. A form or table alone is not an acceptable substitute for interactive simulation. CPU: program editor, datapath, registers/memory, execution trace. Numeric tools: focused input/results, no unrelated controls.
- Standard functional symbols and correct pin counts/directions, explicit X/Z and timing semantics. Simulations use actual state; no decorative or fake hardware behavior.
- Shared new/open/save, dirty state, undo where supported, validation, run/pause/step/reset, results and export. Versioned .mano document schema with migration and invalid-input tests; preserve plain RTL/TXT/ASM.
- Shell owns routes, actions, document lifecycle, localization, preferences and accessibility. The Rust core is the active Gen 2 engine. The root standalone Python converter remains independently runnable for academic review and compatibility, not as the desktop runtime. Preserve plain RTL/ASM files and original Gen 1 user data; automatic Gen 1 migration is not qualified.
- Foundation first: readable typography, spacing, contrast, optional restrained glass, no forced motion, consistent icons, keyboard navigation and focus, English/Persian parity, technical notation LTR. Validate Light/Dark/Night and native Windows 100/125/150/200% scaling, 1366x768 and minimum 1024x768 logical viewport as proposed QA targets. Record real captures and owner visual feedback before feature expansion.

## Independent course

Separate Learn module for a beginner through all 13 original third-edition chapters. Each topic needs prerequisites, an original bilingual lesson, diagram/trace, worked example, practical activity where applicable, exercise, feedback and assessment. Existing Learning Center catalog is a migration input, not primary navigation. See [course plan](CURRICULUM_PLAN.md).

## Execution sequence

| Phase | Exit gate | Issue |
|---|---|---|
| F0 | Public product README, exact downloads and current docs | [#176](https://github.com/mohammadrezamie/mano-studio/issues/176) |
| F1 | Stack evaluation [#179](https://github.com/mohammadrezamie/mano-studio/issues/179), route/model inventory, menu-first shell, first RTL vertical slice, document/state tests | [#172](https://github.com/mohammadrezamie/mano-studio/issues/172) |
| F2 | Visual bug inventory and acceptance, DPI/locale/keyboard review before adding features | [#173](https://github.com/mohammadrezamie/mano-studio/issues/173) |
| F3 | Independent labs; logic vertical slice first, then existing engine migration and repeatable results | [#174](https://github.com/mohammadrezamie/mano-studio/issues/174) |
| F4 | Full topic-level course and assessment coverage | [#175](https://github.com/mohammadrezamie/mano-studio/issues/175) |
| F5 | Consolidate regression, native acceptance and release gates | [#149](https://github.com/mohammadrezamie/mano-studio/issues/149) |

Maintain the public Gen 2 Stable line and a separately qualified forward Beta line. Do not replace frozen release assets. The Rust/Tauri/React/TypeScript architecture is adopted; new changes still require independent engine, native Windows, security, licensing, accessibility and data-preservation gates. A green CI suite does not prove complete textbook coverage or physical-machine acceptance. No deadline or percent guarantee. A green CI suite does not prove native visual acceptance. [Comparative research](PRODUCT_RESEARCH.md).
