# Mano Studio — current product plan (2026-12-01)

## Owner requirements and decision rules
Quality-first, maintainable architecture. Bidirectional RTL and Assembly conversion is the highest-priority workspace, not a feature competing for attention. Reverse conversion must use canonical verified microoperations, explicit modes and preserve exact numeric operands in compact form; disclose operand and program metadata loss in generic traces. Offer an explicit validated address-preserving timed extension; never infer operands from generic microoperations. Offer a selection-aware internal keyboard, UTF-8 RTL/TXT import, real ASM export, native file dialogs and no silent overwrite. Keep strict Mano semantics distinct from guided nonstandard sequences; identify the source dialect, assumptions, unsupported constructs, explicit effects and evidence. No universal RTL-to-assembly claim: hardware concurrency, arbitrary registers, clocking, widths and memory behavior may be unrepresentable on the Basic Computer. Support broader dialects through explicit frontends, typed intermediate representation, legality checks and verified lowering; do not guess an assembly result or fabricate provenance. Any nonstandard mapping must state the actual reference and its mapping conditions. Use external projects globally only with reviewed compatible licenses and pinned provenance. No code or teaching content adopted merely because it is publicly accessible.

The UI must be fully localized in English and Persian, with isolated locale resources, correct direction, LTR technical notation, readable local fonts, and no untranslated user-facing text. Technical symbols, formal names and accepted technical vocabulary are exceptions. Repository documentation, issues, PRs, source comments and public-facing prose must be English; Persian belongs only in necessary localization assets and test fixtures. Audit historical prose and organize locale resources incrementally; preserve git history. First launch shows a polished startup experience followed by language selection and an optional replayable guided tour. About and credits must include all four student contributors and the instructor, not a sole student. Keep original copyright notices and third-party licenses; verify individual legal ownership and English spellings before changing the license itself. Design: lively restrained brand accents, professional working surfaces, accessible contrast, comfortable typography, reduced motion/transparency.

## Evidence and status
- Circuit interoperability: [Gen 1 gate and diagram migration](GEN2_WIDE_GATE_MIGRATION.md) preserves gate input counts, probe identities and saved coordinates on the bounded workbench canvas. Multi-frame diagrams can be inspected and edited in Overview or Detail. This does not claim support for unrelated workspaces or every possible legacy layout.
- Home can inspect a Gen 1 Karnaugh `.mano` snapshot with 2–4 variables. The read-only view preserves the saved SOP/POS setting, 0/1/don't-care values and Gray-code cell positions; the installed app can minimize the saved map and highlight each Rust-computed group without changing the map. Browser preview displays values only. Editing and circuit synthesis remain in the Qt edition. This is not support for editing the legacy workspace.
- Home can [inspect saved Gen 1 finite-state designs and checkpoints](GEN2_LEGACY_STATE_PREVIEW.md) with their exact transition table and saved input replay. The view is read-only and does not synthesize equations, edit machines, or restore a live Qt session.
- Home can [inspect saved Basic Computer state](GEN2_LEGACY_CPU_CHECKPOINT.md), including exact edited memory and source, without restoring a live CPU or measured history.
- When a memory instruction contains conflicting indirect markers or an extra operand, the numeric and symbolic assemblers report the first unexpected token. The Assembly-to-RTL workbench and Computer jump to that exact token without changing the source. A missing operand remains a row-level diagnostic.
- Home can [inspect and replay legacy four-bit data bus checkpoints](GEN2_LEGACY_DATABUS.md) without replacing the open circuit or CPU work.
- The reverse workbench distinguishes actual memory-layout omission from omitted data words using flags from the same Rust conversion. Browser and native IPC checks exercise the warning contract; the generated microoperations and export labels are unchanged.
- Unify the comment grammar for the numeric encoder, symbolic assembler and reverse converter: #, /, // and ; are comments in assembly (not RTL operators). Reverse numeric conversion now uses the same encoder directly without a second preprocessing pass. Add independent literal cross-path checks for BOM/CRLF, comments containing fake directives, unresolved operands and source-line diagnostics, plus nonmonotonic ORG/source-order and data omission checks. No change to instruction opcodes or RTL syntax; fresh CI required. Stacked on #253 without changing its in-flight tested head.
- #253 follow-up: Both conversion directions now request confirmation before replacing a nonempty differing draft with the toolbar example. Forward conversion and export are blocked during replacement prompts; reverse transfer invalidates competing pending operations. Browser and native smoke regressions cover cancel/confirm; fresh CI is required. Native physical disk save remains unverified.
- #253 first exact head passed browser, general checks, independent parity, all 57,344 compact round trips and four of five reverse tests; Rust and Windows builds failed the same incorrect negative fixture (A is valid hexadecimal under the documented assembler policy). Corrected fixture and added fifth reverse mode with validated word declarations, another 57,344 exact timed round trips, all 32 forms in five modes and contradiction checks. Fresh integrated CI required; no installed reverse build accepted yet.
- #251 exact head `d73d3449d9ff49c3a4e3a0f8ad65c889f2ebf0d3` passed all five checks (core 46683515927, browser 46683515932, parity 46683515954, general 46683516046, installed Windows 46683515929) and merged as `dd0f502f6d3ef4ec9e6792fff054870a47f754fe`. Verified unsigned engineering preview artifact 15508380570; not a public release. The new bidirectional slice implements native Assembly-to-RTL for numeric and symbolic input, four formats, explicit data and address limitations, bilingual direction switch, confirmed file import and forward transfer, RTL export and exhaustive round-trip tests. Fresh exact CI required.
- Exact #251 head `d64158cb704e1bfb07665d079ea0bb8d1433fe69`: native Windows installed smoke, Rust, general checks and 73,953-case parity succeeded; browser failed a real rapid symbol insertion caret race. The current branch commits the plain-editor update before restoring the caret, adds Monaco selection/undo coverage, and implements original unsigned power-of-two runtime division/remainder with explicit E effects and 4,194,304 generated initial-state checks. Fresh integrated checks are required; do not promote the earlier artifact as a fully verified product.
- #250 integrated candidate: browser and cross-engine audit succeeded (73,953 expected outcomes); full Rust check failed on an outdated negative semicolon fixture, corrected in the next branch with explicit positive and malformed-semicolon tests. Windows acceptance is not established.
- RTL usability slice: selection-aware keyboard, confirmation for replacing existing text from a file, source-based ASM naming and separate annotated guided export, progressive five-question practice with feedback/persistence, four-student About and first-launch splash are implemented on the development branch. Fresh tests and native acceptance pending. Physical native disk saving and full locale audit remain open.
- No default release switch. Evidence and release gates in #246 must pass on the same integrated candidate. Do not equate browser previews with native delivery.

## Full curriculum — original material and observable practice

| Chapter (third edition) | Current scope | Next deliverable |
|---|---|---|
| 1 Digital Logic Circuits | Gates, adders, generated truth tables | Boolean simplification, exercises, proof-based verification |
| 2 Digital Components | MUX, decoder, ideal flip-flops, registers/counters (candidate) | Encoder, selector, wireable sequential netlists, memory elements |
| 3 Data Representation | Selected examples and first practice | Radix, signed representations, fixed/floating point, error detection |
| 4 RTL and Microoperations | Strict/guided RTL and microcycle trace | Typed grammar/IR, ALU/shifter, bus diagrams and transfer exercises |
| 5 Basic Computer Organization and Design | Named instructions, memory/CPU trace | Interrupts, devices, datapath and control unit |
| 6 Programming the Basic Computer | Symbolic assembler, sample programs | Debugger, complete runnable exercises, memory/code validation |
| 7 Microprogrammed Control | Planned | Control memory, sequencing, microinstruction lab |
| 8 Central Processing Unit | Planned beyond Basic Computer | Register organization, stack, addressing modes, instruction formats |
| 9 Pipeline and Vector Processing | Planned | Hazards, stalls, vector trace experiments |
| 10 Computer Arithmetic | Guided selected 16-bit arithmetic | Signed/unsigned, multiplication/division, overflow, stepwise algorithms |
| 11 Input-Output Organization | Basic flags and instructions | Interrupt priority, handshaking, DMA |
| 12 Memory Organization | Basic memory inspector | Cache, mapping, virtual memory, hierarchy |
| 13 Multiprocessors | Planned | Shared memory, synchronization, coherence models |

Every lesson should have a stated objective, original concise explanation, worked example, an active challenge with feedback and remediation, an actual lab where relevant, and persisted completion/mastery. Later add spaced review, adaptive hints, unit checkpoints, a course map and mastery assessments. Avoid engagement tricks; progress must reflect actual learning. Complete coverage requires a chapter-level acceptance matrix, not a chapter title list.

## Research shortlist (reviewed, not imported)
- https://www.nand2tetris.org/course and https://www.nand2tetris.org/license — project-based learning progression; materials/tools carry site-stated CC BY-NC-SA 3.0 restrictions. Do not copy into MIT distribution without separate verified permission.
- https://github.com/logisim-evolution/logisim-evolution — interaction and simulation benchmark; GPLv3, no direct integration into MIT runtime without explicit license strategy.
- https://github.com/wavedrom/wavedrom — MIT timing-diagram rendering candidate; pin and verify full dependency notices if adopted.
- https://yosys.readthedocs.io/projects/yosys/en/v0.63/yosys_internals/formats/ — typed RTL intermediate-representation architecture research. HDL synthesis is not equivalent to compiling arbitrary hardware behavior into Mano assembly. Evaluate constrained frontends and semantic proofs first.

## Always-current documentation
Update STATUS.md and this plan after substantive changes; record exact tested revisions, results, unresolved limitations, decisions, references and next milestone in #246. Update README/download metadata only for verified actual artifacts. Stable and Beta are architecture-independent product channels. The earlier Python preservation requirement is superseded.


## Guided bitwise mask candidate

Independent Gen 2 branch: extend explicit guided conversion with constant bitwise masks (&/∧, |/∨, ^/⊕). Original lowering performs one full 17-bit E:AC right-rotation cycle with per-bit edits using only CIR, CLE and CME, preserving initial E and all memory, at most 49 instructions. No claim of timing/PC/SC/interrupt equivalence. Preserve strict mode, reject scratch and malformed expressions, and show bilingual effects in UI and annotated export. Independent local Python vector model passed 3,145,728 state/mask/operator checks (not a Rust execution). Rust regression adds exhaustive input values for eight masks, every mask with four boundary states, and selected actual machine-word execution. Fresh CI and integration with #253–#256 required; no release claim.


Integration update: reconciled guided bitwise branch against merged #253 (f0e0216) while retaining both workspaces and all draft/transfer guards. Native smoke now checks a literal XOR-with-mask sequence through the real IPC and verifies annotated-only UI export. Fresh combined-head CI required; earlier standalone Rust/browser/parity/general success does not establish integration acceptance.


Update Center first engineering slice: pure Rust strict version/channel/generation/platform/tag/official-asset preflight and independent rejection tests; documented native Tauri signed update architecture and legacy migration gates. No network client, UI, signing credentials or installer yet. Prior Python releases remain private drafts. Fresh CI required.


P0 RTL formatting stress: added independent literal long-program fixtures, 384 styles × 512 compact instructions through both shorthand/auto, 96 styles × 320 timed/untimed instructions through three entry points; negative 700-line prefixes and input limit. Fixed balanced IF wrapper normalization and same-time reset-first fragments without relaxing decoder integrity. Actual Rust execution pending CI; counts are planned assertions, not passed results. No public release claim.


Stress evidence at 613a32e: Rust job 46722079868 ran all four new stress tests successfully (54.67 s, 485,376 expected instruction outputs), but the full suite failed because rtl_untimed.rs classified the now supported same-clock reset-first CLA as invalid. The regression is reclassified explicitly under the new simultaneous-transfer contract; reset-only and cross-clock incomplete transfers remain invalid, consecutive complete instructions remain separate. Fresh exact-head suite required; no release claim.


Independent addressed RTL integrity fix: extract the six exact source/test/localization blobs from #256 onto current develop; all six original pre-change blobs were verified identical to current develop. Prevent metadata stripping in compact/untimed (including symbolic variants) and guided fallback after a failed explicit word validation. No dependency on failing physical-download smoke, no workflow permission/filter changes. Fresh CI required; supersedes #256 only after verified integration.


## Academy and workspace design refresh

Home is the default route, with searchable bilingual links to all five existing workspaces, clear browser/native scope, and responsive light/dark tokens across the application. New original introductory text for all thirteen third-edition chapter topics and an app-use guide augment existing practice and experiments. Planned simulators are explicitly labeled, not represented as working. Browser evidence covers dashboard search and chapter expansion; installed smoke enters the circuit lab from Home. This is a first UX/education increment, not a complete course, not new simulator engines, and not a public release. Fresh exact-head CI and visual acceptance required.


## First engine-backed interactive lesson increment

The half-adder lesson uses the existing evaluate/initial/makeTruthTable APIs (native Rust IPC in desktop, established browser model in preview), shared gate symbols, prediction-before-reveal, live computed signals, worked example, generated truth table, three independent assessment questions with explanation, retake and persisted best score. Browser regression checks the real interaction and score. This is one lesson increment, not a complete chapter or examination system. Native visual/installed acceptance and reconciliation with current integration head remain required.


Academy correction: exact head a86e9c5 failed browser and desktop compilation with TS2322 (SVG dir property). Use typed CSS direction instead. Gate smoke startup navigation before any DOM changes on the native smoke-enabled acknowledgment so normal installed users retain the Home workspace. Fresh CI and native normal-start acceptance required.


First composition core: connect a chosen settled combinational signal to the existing D flip-flop trace engine with explicit per-sample inputs, bounded execution, unknown/invalid net rejection and deterministic rising-edge capture. Independent literal traces plus 16,384 four-sample combinations (65,536 frames) specified in Rust tests. No general scheduler, arbitrary mixed wiring, UI or installed verification yet. Fresh CI required.


Composition desktop slice: bounded capture_circuit IPC delegates to the shared Rust capture engine. Bilingual illustrated half-adder/D flip-flop experiment supports selecting SUM/CARRY, editable input and clock samples, initial Q, reset, stepwise highlight and computed traces. Browser explicitly indicates native-only execution. Installed smoke exercises IPC against literal Q/edge traces. Fresh CI required; no arbitrary wiring or public release claim.


Visual evidence review: actual browser artifact 15526394779 at head 4c13403 shows the light dashboard and RTL pages but dark Home screenshot caught light button backgrounds with new light foreground text. Remove palette-color button transitions, use explicit shared card and secondary action tokens, and assert WCAG-style 4.5:1 text contrast on all Home card labels immediately after both theme switches. Capture screenshots with animations disabled. New results pending; previous screenshots are browser evidence, not installed native screenshots.


Mano Glass foundation: translucent layered chrome and ambient static gradients, five distinct semantic workspace accents, short transform/opacity entrance, dialog and hover motion without animating foreground/background contrast, independent persisted motion toggle plus system reduced-motion/transparency overrides. No claim of Apple's native Liquid Glass shader; visual/browser/native acceptance pending. Circuit projects now export .datmano as a versioned typed JSON envelope (kind=circuit); import continues supporting legacy .mano and rejects unknown envelope version/type without replacing current project. Browser checks cover old import, new export/import and invalid envelopes. RTL/ASM standard text export remains separate. Next extend typed datmano persistence to translator, CPU, sequential and mixed projects, with migration and downgrade compatibility tests. No all-workspaces save claim.


Owner correction: native project filenames are name.mano, NOT .datmano. New circuit envelope uses format=mano-project, version=1, kind=circuit; accept legacy mano-circuit and transitional datmano payloads on import only. All other workspace persistence must use .mano; standard text exports remain separate. Existing Phase Aperture geometry is retained as a proposed Gen2 brand preview, re-rendered with a restrained glass tile and cyan/violet mark; header, splash, onboarding and About use the same local SVG. Native Windows installer/executable icon remains a separate outstanding task; final identity approval and visual acceptance pending.


Owner rejected provisional Phase Aperture logo. Do not finalize or publish it as the identity. First installer visual slice: deterministic original 24-bit BMP header (150×57) and sidebar (164×314), generated offline by dependency-free Node code in existing staging; wire documented NSIS headerImage/sidebarImage configuration and product Start menu folder. No custom installer script, new privileges, changes to install/uninstall/upgrade logic or approved logo. Standard wizard remains native; a fully custom polished installer requires independent accessibility, localization, DPI, install/upgrade/silent/rollback/uninstall validation and updater compatibility. Windows build and visual acceptance pending. Tauri docs: https://v2.tauri.app/reference/config/#nsisconfig .


Owner selected Graphite Architecture (option 02). Replaced rejected provisional SVG with exact selected vector, reused via existing BrandMark in all four Gen2 UI placements. Documented identity as canonical for Gen2. Native icon generation, setup, file association, small-size checks and integration remain pending. No claim of released build.


Selected Graphite Architecture native packaging: remove the unrelated 32px procedural placeholder; generate multi-resolution ICO from canonical SVG using pinned Tauri CLI; verify six required sizes, configure NSIS installer icon, archive source and output checksums and icon artifact. Exact-head packaging and visual review pending. No new runtime permission or release approval.


Academy slice: Chapter 3 now has an original bilingual interactive 8/16-bit word explorer (exact integer arithmetic, not a mock CPU), editable bits, unsigned/hex/octal views, sign prediction before reveal, worked two's-complement calculation, guided exercise, independent three-question assessment, persisted best score. Literal boundary browser assertions for 0x80, FF, FFFF and 7FFF. Fix chapter 1 link to the half-adder rather than MUX, chapter 2 link label, and chapter 6 valid multiline symbolic assembly. Add graphite/steel/bronze installer art matching owner-selected logo. Native wizard remains standard; full custom wizard and actual visual review pending. Fresh exact-head CI required.


Branded academy candidate 7d4d7ba passed all five exact-head workflows, including installed Windows package smoke 46737539670. Reconcile all six incoming stress-repair files with merged develop; only product-plan documentation overlaps. Fresh integrated CI required. This does not verify physical RTL export, signed updates or public release.


Academy UX follow-up: exact browser evidence for #258 showed a redundant static half-adder landing and a clipped tall-element representation screenshot. Replace the duplicate static table with a compact introduction and six keyboard-accessible direct section shortcuts; focus actual destinations and preserve existing lesson controls and experiment launch. Stretch answer and bit controls to avoid scattered tiny targets. Capture live/assessment viewport screenshots rather than oversized element screenshots; verify navigation and focus in browser test. Stacked on tested React head 7d4d7ba; keep its in-flight native build unchanged. New visual/native acceptance pending.


Owner requested animated text color. Add finite graphite/steel/bronze title color cycles on Home and Academy and one short logo settling animation at startup. No infinite pulsing, rainbow gradients, simulated state coloration or animation of code/body text; retain static fallback, respect animation preference, reduced motion and forced colors. Browser regression checks motion name, two cycles, system reduced-motion and disabled preference. Actual contrast/visual and native acceptance pending. #264 stacked path filters currently only trigger Tests; full React/browser checks required after retarget/integration, not implied by Tests success.


Installer brand pass: retain native NSIS wizard, but draw the exact selected circuit/ALU identity into both generated 24-bit header and sidebar BMPs using deterministic vector primitives. No external fonts, raster dependencies or network. Verify bitmap headers/dimensions and inspect rendered evidence in Windows packaging CI; this is branded artwork, not a fully custom animated installer wizard.

Installer artwork review — exact source preview:

The deterministic generator was run from the exact source at `8590e4d42b93c6d77bedaf98319c2f783f5ef69e`. Rendered 24-bit BMPs were inspected at their actual NSIS dimensions: header 150×57 and sidebar 164×314. SHA-256: header `f22ed416de7edb6021143444dab8edeb64109f2c5f638d84130ff13b4f3f0b0f`; sidebar `1f3a13122b6e94a7aec63510885be261d5743dc6d360ca43c8ef7442ffa5ea05`. The header mark is intentionally compact; the sidebar carries the larger Graphite Architecture tile, steel register banks, routed circuit and gold ALU. Removed one unused drawing helper; regenerated bitmap outputs were byte-identical. Previous exact-head Windows run 46876712526 passed build/install/actual WebView launch/uninstall and Tests run 46876712688 passed. The cleanup commit still requires fresh exact-head checks. This is a review of the generated artwork, not user signoff or a claim that the standard NSIS wizard is fully custom.


## Address-preserving RTL document boundary

Accept one UTF-8 byte-order marker at the beginning of a document, including a timed listing with explicit word declarations. Do not remove a second marker at the start of an instruction body: a word declaration groups instructions but does not start a new file. The strict and guided entry points keep the physical error line across LF, CRLF and CR sources. The exported instruction format, operand validation and release downloads are unchanged.

Reopening a workbench-generated Assembly export carries its exact round-trip notices into later RTL output. A notice identifies an earlier omission, not data or memory layout measured in the current file. A later RTL conversion keeps those warnings and does not offer a direct Computer handoff for a known incomplete listing.

Opening one of these flagged Assembly files directly in the Computer lab displays the inherited caveats before tracing. Students can explicitly choose to trace the incomplete listing for practice; editing or restoring the source resets that choice. Ordinary Assembly and the existing import confirmation are unchanged.

Annotated guided Assembly retains a fixed origin notice when reopened and converted back to RTL, including after another round trip. The notice does not authenticate the file or reassert the source's original side effects. Workbench labels the sequence separately, prevents direct handoff as an ordinary RTL translation, and asks for an explicit practice choice before tracing the annotated listing in Computer. The assembler still reads the same instructions and ignores the comments. Leading blank rows and surrounding spaces or tabs no longer hide a complete, contiguous bilingual workbench header. Unknown, incomplete, or later headers do not establish guided origin; the warning is not authentication.

Source import now points valid Qt RTL/Assembly projects and compatible circuits to the appropriate editor instead of labeling every wrong-workspace selection malformed. It checks the source envelope, text limits, and circuit format before showing the hint, never navigates or replaces a draft automatically, and keeps any CPU trace intact. Unsupported or malformed inputs still fail without claiming that another edition can open them.

### Lab draft recovery feedback

Circuit, flip-flop, and register inputs stay editable when their tab recovery copy cannot be written. The lab warns without moving focus or clearing inputs, and clears the warning after a successful checkpoint. A circuit can still be exported. Tab recovery is not a permanent save or a restore of calculated traces.

### Pasted RTL marker diagnostics

The strict engine accepts one document-initial byte-order marker (BOM). A later marker in a transfer or timing prefix produces a dedicated diagnostic at the original character; guided mode preserves that error. The editor can select that invisible character for removal without modifying adjacent RTL or accepting partial Assembly. Comments and the accepted source encoding rules are unchanged.

The shared Assembly scanner likewise reports the first misplaced marker in the original code (not comments). Assembly to RTL and Computer select that exact character without changing the source or producing a partial result. Ordinary Assembly errors without an exact character still select their source line.


### Forward Assembly output limits

An otherwise valid RTL conversion can produce a listing larger than either downstream limit. The complete result stays visible and copyable. The export control compares the final UTF-8 file bytes, including any required round-trip or guided notes, with the one MiB native file limit. Only the optional final newline may be omitted at the boundary; no instructions or notices are truncated. The Computer handoff separately checks the actual instruction count against its 4096-word memory. Saving the original RTL and exporting an otherwise representable listing are not blocked by the Computer limit.

### Source draft save limits

The Gen 2 RTL, Assembly and Basic Computer source editors keep oversized text editable and copyable. The desktop save buttons indicate the one-MiB UTF-8 limit without opening an unusable dialog; exact-limit sources can still be saved unchanged. In a browser-only workbench, a raw backup download remains available. Same-tab recovery limits and the native file writer's validation are unchanged.
