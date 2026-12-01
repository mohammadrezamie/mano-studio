# Generation 2 architecture — proposed decision record

**Owner override (1 December 2026):** quality-first, language-agnostic replacement. Python/Qt, the root standalone converter and independent Gen 1 lanes are no longer required. Prior architecture constraints below are historical where inconsistent. Current Rust/Tauri/React is a candidate, not an immutable mandate. Independent scientific tests, maintainability, data migration, offline, native, license and security gates remain. See #246.

**Status:** proposed and authorized for evaluation, 30 November 2026. [Technology spike #179](https://github.com/mohammadrezamie/mano-studio/issues/179). No implementation or benchmark result claimed here. The project team has removed the Python-only restriction for new development. Preserve the current Python/Qt Stable and Beta lines and exact verified download artifacts until a replacement passes parity, security, licensing, and native acceptance. See [foundation](FOUNDATION_RESET.md).

## Release-first gate and startup UX

See [GEN2_EXPERIENCE.md](GEN2_EXPERIENCE.md). Before broad feature development, produce a real desktop install/uninstall and offline Windows startup from the smallest working slice, with dependency licensing and security evidence. Required language-first, skippable/replayable onboarding and Liquid Glass-inspired design with accessible fallbacks. PR #189 proved browser interaction and #191 proved the hosted Windows Tauri installer route. #193 verified the first Rust core and native simulation IPC, including the installed Windows result. #195 is the separate React/TypeScript workbench candidate, currently under verification. This is not a final stack selection, isolated offline acceptance, or production release.

## Decision and alternatives

| Candidate | Strength | Main risk / validation |
|---|---|---|
| Rust core + Tauri 2 + React/TypeScript | Native compute core, flexible modern workbench, system webview, narrow typed commands | WebView2 variability, IPC overhead, offline packaging, GPU/keyboard accessibility, build complexity |
| Python/PySide6 with improved Graphics View or Qt Quick | Existing validated models, direct scene interaction, mature desktop integration | Current design debt, Python hot paths, Qt redistribution, need genuine visual redesign |
| C++/Qt Quick | Native throughput and rich scene graph | Rewrite costs, memory safety discipline, Qt licensing and packaging |
| Electron + TypeScript with Rust engine | Predictable bundled Chromium, rich IDE ecosystem | Runtime size/memory and Chromium/Node security maintenance |

Preferred experimental candidate: Rust + Tauri 2 + React/TypeScript + Monaco editor. No stack is approved solely because it is newer. Compare the same working interaction and compute workload, not marketing screenshots. Retain a Qt baseline and Electron fallback if system webview constraints cannot be resolved. Avoid introducing multiple production engines for the same simulation.

## Proposed component boundaries

- **Core:** deterministic Rust library modules for ISA, RTL parsing/lowering, assembler, event-driven logic, CPU/control, memory, arithmetic and I/O. Typed results, bit widths, unknown/high-impedance values, explicit clock edges, structured diagnostics and source spans. No rendering or file dialogs in core.
- **Desktop:** Tauri shell, restricted typed local IPC, application-private local data, explicit file import/export. No remote scripts, CDN assets, broad filesystem grants, telemetry or network use for normal operation.
- **UI:** React/TypeScript workbench, accessible menus/activity bar/editor tabs/docks, Monaco for RTL and Assembly, component library and canvas. Use SVG for crisp small diagrams or custom PixiJS/WebGL renderer for larger schematic workloads only if measured. React Flow can be evaluated for graph interactions, but digital pins/buses/junction semantics belong to the engine. WebGPU is optional, not a dependency for correctness.
- **Learning:** original bilingual lesson content and local progress, shared lab routes and reproducible examples, no forced curriculum gateway. Lessons observe real engine results; they do not implement duplicate formulas.
- **Projects:** versioned platform-neutral JSON schema, stable IDs, explicit units/widths, separate graphical layout and logical connectivity, validated import, migration and roundtrip. Plain RTL/ASM/TXT remain interoperable. Preserve invalid/unknown data safely; never silently change a saved circuit.
- **Release:** reproducible lockfiles, pinned supported toolchains, SBOM and dependency/license review, separate Stable/Beta updater feeds, verified signed update packages, no unapproved promotion. Tauri's updater signature is not Windows Authenticode; both trust paths need evaluation. Offline Windows installation must work on a supported test machine, including explicit WebView2 prerequisite handling.

## Phase G0 — equal vertical slice and measurement

The same independent test fixtures and reproducible tasks for each candidate:
1. Translate the existing full 25-instruction (32 direct/indirect-form) RTL fixture and literal numeric/invalid examples. Verify byte-equivalent documented assembly, diagnostic meaning/source ranges, UTF-8/BOM/CRLF and output preservation.
2. Build a half/full-adder from gates by dragging and wiring actual pins. Move/rotate elements, maintain connectivity, toggle inputs and compare every truth-table row; show probe waveform, run/step/reset, undo/redo and persist/reload without topology loss. Reject invalid widths, dangling references and malformed project files.
3. Execute a Basic Computer instruction step with real register/memory/control events. Compare independent expected values, not merely another implementation's output.
4. Verify no-network normal operation, install/uninstall, keyboard-only interaction, FA/EN layout, 100/125/150/200% Windows scaling, Light/Dark/Night and GPU fallback. Test error recovery and reduced motion.

Record toolchain versions, hardware, OS, fixture size, repeated trials and raw logs. Measure startup time, peak/idle RSS, distribution size, p95 interaction/drag frame time, simulation throughput, IPC overhead and state recovery. Proposed acceptance targets: responsive drag at 60 Hz (p95 frame target 16.7 ms on declared reference hardware), no data loss or numerical errors, no network at runtime except explicit update functions, usable software fallback. Targets are not observed performance. Compare 100/1,000/10,000-gate workloads with bounded simulation and explicit graph constraints; use representative small examples too. If the preferred candidate fails, resolve the blocker or document fallback. Do not extrapolate benchmark numbers to unsupported hardware.

## Migration and release gates

Maintain language-neutral golden fixtures in a shared location and document canonical RTL semantics. Existing Python is a useful reference, not an infallible oracle; independently validate expected Mano values. Start on an isolated Gen 2 development branch, keeping current source and binaries intact. Port one working capability at a time, with cross-engine conformance and file format compatibility. Do not claim complete curriculum until topic-level lessons, models, assessments and acceptance are present. Release remains independently gated by provenance, dependency/security review, signed distribution and native Windows acceptance. No deadline or final version promise.

## Primary references

- [VS Code workbench layout](https://code.visualstudio.com/docs/editing/getting-started/userinterface)
- [Qt Graphics View](https://doc.qt.io/qt-6/graphicsview.html), [Qt Quick scene graph](https://doc.qt.io/qt-6/qtquick-visualcanvas-scenegraph.html)
- [Tauri 2 architecture](https://v2.tauri.app/concept/architecture/), [Windows installer](https://v2.tauri.app/distribute/windows-installer/), [signed updater](https://v2.tauri.app/plugin/updater/)
- [Rust book](https://doc.rust-lang.org/stable/book/), [Cargo tests](https://doc.rust-lang.org/stable/cargo/guide/tests.html)
- [Electron process model](https://www.electronjs.org/docs/latest/tutorial/process-model)
- [Monaco Editor](https://github.com/microsoft/monaco-editor), [React Flow](https://reactflow.dev/), [PixiJS renderers](https://pixijs.com/guides/components/renderers/)

Reference review only; no code or asset reuse, dependency pin or license clearance is implied.
