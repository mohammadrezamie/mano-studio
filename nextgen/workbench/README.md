# React workbench — Generation 2 UI vertical slice

Actual React + TypeScript + Vite workbench, not a mockup. Separate circuit lab and first learning lesson; half/full-adder examples; component palette, pointer movement and wiring, input toggles, calculated probe values, undo, language-first skippable tour, persistent language/theme/reduced transparency. Local-only resources. Uses the existing browser model and already-adopted MIT LogicFlow wire-path helper. The native adapter calls the verified #193 Rust command when Tauri is present and does not silently fall back on native error. The browser-tested UI is staged in the 0.2.0 desktop packaging candidate; native verification is required separately.

Run `npm ci`, `npm run build`, `npm run preview`. CI uses the committed lock, runs npm ci, type check/build, real Playwright interactions and screenshots; resolved lock and dependency inventory are retained as evidence; registry provenance and integrity fields were checked before committing the source lock, while full security/licensing review is pending. The project is not yet a full curriculum, RTL editor, complete Liquid Glass system or keyboard-accessible schematic. The canvas is SVG; no performance claim.

Actual dependencies: [React](https://react.dev/) (MIT), [Vite](https://vite.dev/) (MIT), [TypeScript](https://www.typescriptlang.org/) (Apache-2.0), [Lucide](https://lucide.dev/) (ISC; actual icons imported), [Playwright](https://playwright.dev/) (Apache-2.0; tests only), and [adopted wire function/notice](../prototype/README.md). Preserve original notices and review the exact resolved package license inventory before distribution. No new upstream code credited unless actually used.

## Monaco editor experiment

Actual MIT [Monaco Editor](https://github.com/microsoft/monaco-editor/releases/tag/v0.58.0) dependency pinned to 0.58.0; local Vite worker integration, Mano-specific syntax coloring and keyword completions, line numbers, editor undo/redo, native error markers, Ctrl+Enter and explicit plain-text fallback. No CDN or online AI. The editor is lazy-loaded on the RTL route and the React source survives navigation and editor switching. Assembly output remains read-only text. Updated npm lock reconstructed from successful TypeScript/Vite build job output 142587075223; all 77 registry entries have integrity fields and npmjs.org sources. Strict npm ci restored. The browser interaction test failed on that revision; fresh locked UI/native verification remains required. Conventional textarea input is explicitly selected in Monaco (editContext:false) for embedded WebView and Unicode input compatibility. Existing native packaging stages production dependency notices. CSP allows local workers and inline styles required by dynamic editor styling; script-src remains self only, no unsafe-eval or remote script permissions. Browser and installed smoke required; no visual acceptance or full parser parity claim.

## File import and installed editor regression

UTF-8 import strips BOM through TextDecoder, normalizes CRLF/CR to LF, limits files to 1 MiB and retains previous source on rejected files. Translation/export are disabled during pending reads; source edits and new imports invalidate old work. Browser fixtures exercise valid distinct imported content, invalid UTF-8, oversize and recovery. Installed smoke exercises Monaco-active conversion and the real file input handler using an in-memory File, then fallback state preservation. Native file picker, disk export and physical keyboard/IME remain independent acceptance gates. Fresh CI must pass before merge.

## Automatic RTL detection

Integrated #208 core and #210 import/Monaco changes. Native IPC and bilingual UI expose automatic (default), shorthand, timed and untimed modes. Auto detects the whole document, including untimed instruction shorthand, without fallback from a rejected timed document. Mixed labelled/unlabelled traces are still rejected, and arbitrary microcode is not assembly. Installed smoke now tests actual default auto compact/timed/untimed conversion and explicit untimed conversion. Fresh integrated core, browser, general and package verification required; no release or full parity claim.

## Bilingual diagnostics and file-error handling

Persian UI maps known native diagnostic codes to localized explanatory messages; English remains the original engine detail and the technical code is preserved. Original details are retained in the diagnostic tooltip. Unknown codes have a safe localized fallback. Native diagnostic shape is checked before coordinates reach the editor. File read/size failures use a separate alert and do not mark a line of existing source. Browser regression covers English/Persian switching with the same pending file error and source preservation. Native visual/keyboard/IME acceptance and exact combined CI remain required.

## Accessible circuit editing

Components and functional pins can be focused and activated by keyboard. Enter/Space selects or toggles an input, arrow keys move the focused component in bounded snapped steps, output/input activation uses the same validated connection path as pointer input, Escape cancels a pending connection, and the inspector can remove each incident wire separately. Wire removal and movement participate in existing undo history. Visible focus and bilingual instructions are provided. Browser regression exercises connection cancellation, removal, keyboard rewiring, movement, actual probe state and undo. Native keyboard/assistive technology acceptance and standard gate geometry remain separate gates.

## Distinctive schematic symbols

Original functional AND (D shape), OR (curved), XOR (additional input curve), NOT (triangle and inversion bubble) replace rectangular placeholders. INPUT/PROBE remain labeled terminals. The 100 × 56 footprint, exact functional pin counts, netlist and wire anchors remain unchanged; transparent hit targets preserve dragging and keyboard selection. Live numeric values remain visible independently of color. Conventions follow the repository's docs/SCHEMATIC_STANDARD.md references; no copied graphics or standards certification. Browser tests check all six kinds, pin counts and inversion/XOR roles and capture visual evidence. Wire junction/overlap notation, additional gate families, native visual acceptance remain open.

## Complemented gate family

NAND, NOR and XNOR use two functional inputs and one output; XNOR is two-input equivalence, not an unspecified multi-input function. Original distinctive symbols add inversion bubbles and XNOR's extra input curve. Rust and browser implement the same conservative unknown policy (any missing input gives unknown); independent literal truth tables verify all 12 binary cases, plus native missing/pin tests, interactive browser construction and installed native IPC checks. No external dependency or copied graphics. Fresh CI and previous stacked checks required; no physical electrical or standards-certification claim.

## Live net inspection

The inspector lists actual driver identity and 0/1/? for each functional input and output. A missing driver is explicitly labeled unconnected; an unknown driven net remains distinct. Each incident wire has a separate trace and disconnect action. Trace highlights every branch with the same source ID and dims other nets, independent of logic level and color, with a clear action. Unknown wires are dashed. No changes to simulation, connectivity or the pinned LogicFlow route helper. Browser assertions cover actual two-branch fanout, live values and missing drivers. Junction/overlap detection and obstacle-aware routing remain separate work; visual native acceptance remains open.

## Atomic wire replacement

Selecting an occupied input with a different source offers explicit bilingual replace/keep controls. The original connection remains until a confirmed candidate passes the existing simulator validation. Replacing with the same source is a no-op; cancellation, edits and stale requests cannot commit a replacement. A successful replacement is one undo operation. Browser regression covers cancel, confirmed replacement and live output, undo and rejection of feedback while preserving the original wire. No change to circuit semantics or route helper. Native interactive acceptance and exact CI remain required.

## Circuit project files (schema v1)

Offline `.mano` JSON export/import stores component IDs, types, positions, binary input values and wires. Import accepts strict UTF-8 and a known schema version; enforces 1 MiB, 500 nodes and 1,000 wires, bounded coordinates, unique restricted IDs and known component kinds. The existing active simulator checks candidate connectivity before the document changes. A malformed file, rejected graph or stale asynchronous read preserves the current circuit. Import is undoable, and subsequent component creation avoids imported ID collisions. Browser regression covers actual download bytes and round trip, bad versions, duplicate IDs, feedback and preserved live state. Native filesystem picker, OS download handling, user-selected names, full multi-workspace project persistence and upgrade migration are not yet verified. No new dependency or network access.

## Bilingual guided discovery

The RTL workbench now includes a collapsible searchable library of 20 original examples, with chapter filters, standard/guided distinction, educational expected output preview, deliberate source replacement confirmation, and automatic matching mode. Current source survives cancel; stale replacement prompts are invalidated on source edits. Learn includes the original third-edition 13-chapter roadmap, three RTL foundation explanations and an explicit navigation link; roadmap is not full course coverage. Browser checks cover filtering, replacement cancel/confirm, Persian search, mode selection, narrow layout and screenshots. Actual engine availability remains native-only. Fresh exact CI required; no visual acceptance or full curriculum claim.

## Basic Computer trace explorer

The new Computer workspace accepts symbolic assembly, assembles and loads a fresh memory image, and requests up to 512 actual native Rust microcycle snapshots via local IPC. Inspect PC, AR, IR, DR, AC, E, I, SC, I/O flags and memory writes, compare changes to the previous snapshot, and navigate the bounded trace forward/backward. It is precomputed playback, not live CPU editing or reversible execution. It reports HALT, clock bound, unsupported word or pending interrupt; no interrupt servicing or interactive devices yet. Browser preview does not execute. Installed smoke checks the actual 21-clock LDA/ADD/STA/HLT example, memory write, carry and trace bounds. Source edits invalidate stale results. No public release or visual acceptance claim.

## Clock-synchronized data transfer and memory history

Native microcycles now record actual read addresses and full word values even for unchanged registers, together with writes and a clock-action RTL description. The Computer workspace visualizes memory-to-register and register-to-memory transfers, and reconstructs any eight-word memory window at the selected clock from the initial image and recorded writes. A source line is shown only when the fetched address and word match the original image, not guessed after modified code. The transfer diagram is conceptual, not a complete bus schematic; register-only clocks display the recorded control-action description. Learn includes a bilingual carry/store experiment linked to the same Computer workspace. Tests include literal native events and installed before/after memory playback. Full interrupt, interactive devices, live CPU editing and independent visual acceptance remain open. Fresh exact CI required.

## Circuit truth table

The existing lab's result surface now expands to generate the truth table of the actual netlist, not a stored answer. Rust native IPC and the browser preview reuse their existing combinational evaluators. Enumerates 1–8 inputs in document order (up to 256 rows), 1–32 probes, bounded to 500 components and 1,000 wires. Unknown signals remain unknown. Select a row to apply all input bits as a single undoable circuit edit. The table remains valid when input bits or component positions change, but topology changes invalidate displayed results. Tests include literal full/half-adder outputs, exhaustive 256-row parity plus disconnected probe, invalid graphs, browser row application and undo, installed native table and live outputs. The half-adder lesson refers to the same lab. No sequential circuits or full electrical simulation. Exact CI required before promotion.

## Editable digital component experiments

Adds original gate-level 2-to-1 multiplexer and 2-to-4 decoder examples, available from the experiment picker and bilingual Learn. They use the actual editable combinational netlist and generated truth table, not a second simulation. Tests compare all eight multiplexer and four decoder rows against independent expected values in browser and installed native UI. Undo now restores circuit, example identity and reset baseline together; imported circuits reset to their original imported state instead of becoming blank. No sequential elements, physical timing or complete chapter coverage claimed. Exact CI required.
