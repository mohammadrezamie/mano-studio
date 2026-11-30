# Mano Studio — product foundation reset

**Owner-directed specification, 30 November 2026; implementation pending.** Supersedes earlier Learning Center-first navigation and conflicting UX plans. Preserve current classroom builds and Stable maintenance. [Epic #171](https://github.com/mohammadrezamie/mano-studio/issues/171).

## Identity and scope

A specialized offline, bilingual computer architecture engineering application, accompanied by a separate complete Mano course. Not a general Proteus replacement, analog SPICE simulator, PCB editor, general HDL compiler or textbook reproduction. The academic RTL-to-ASM converter remains independently accessible.

## Desktop navigation

Use native Qt Widgets main window, QAction menu registry, optional contextual docks and status bar. One active document/tool at a time; avoid compulsory learning cards, redundant rails, huge nested tabs and crowded dashboards. Keep RTL as default until migration is verified.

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

- Logic: component library, schematic canvas, wiring, properties, digital probes, waveform/test vector results. CPU: program editor, datapath, registers/memory, execution trace. Numeric tools: focused input/results, no unrelated controls.
- Standard functional symbols and correct pin counts/directions, explicit X/Z and timing semantics. Simulations use actual state; no decorative or fake hardware behavior.
- Shared new/open/save, dirty state, undo where supported, validation, run/pause/step/reset, results and export. Versioned .mano document schema with migration and invalid-input tests; preserve plain RTL/TXT/ASM.
- Shell owns routes, actions, document lifecycle, localization, preferences and accessibility. Pure engines remain in mano/; existing Qt views migrate incrementally. Keep root rtl_translator.py independent of all other modules. No framework migration or wholesale rewrite without evidence.
- Foundation first: readable typography, spacing, contrast, optional restrained glass, no forced motion, consistent icons, keyboard navigation and focus, English/Persian parity, technical notation LTR. Validate Light/Dark/Night and native Windows 100/125/150/200% scaling, 1366x768 and minimum 1024x768 logical viewport as proposed QA targets. Record real captures and owner visual feedback before feature expansion.

## Independent course

Separate Learn module for a beginner through all 13 original third-edition chapters. Each topic needs prerequisites, an original bilingual lesson, diagram/trace, worked example, practical activity where applicable, exercise, feedback and assessment. Existing Learning Center catalog is a migration input, not primary navigation. See [course plan](CURRICULUM_PLAN.md).

## Execution sequence

| Phase | Exit gate | Issue |
|---|---|---|
| F0 | Instructor-ready README, exact downloads and current docs | [#176](https://github.com/mohammadrezamie/mano-studio/issues/176) |
| F1 | Route/model inventory, menu-first shell, first RTL vertical slice, document/state tests | [#172](https://github.com/mohammadrezamie/mano-studio/issues/172) |
| F2 | Visual bug inventory and acceptance, DPI/locale/keyboard review before adding features | [#173](https://github.com/mohammadrezamie/mano-studio/issues/173) |
| F3 | Independent labs; logic vertical slice first, then existing engine migration and repeatable results | [#174](https://github.com/mohammadrezamie/mano-studio/issues/174) |
| F4 | Full topic-level course and assessment coverage | [#175](https://github.com/mohammadrezamie/mano-studio/issues/175) |
| F5 | Consolidate regression, native acceptance and release gates | [#149](https://github.com/mohammadrezamie/mano-studio/issues/149) |

Keep four independent ongoing activities: Stable maintenance/release and forward Beta development/release. Start foundation implementation on an isolated forward branch; do not replace frozen classroom binaries. No deadline or percent guarantee. A green CI suite does not prove native visual acceptance. [Comparative research](PRODUCT_RESEARCH.md).
