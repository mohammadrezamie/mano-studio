# Custom typed module composer

Stacked on #666 at 8098581c7b3d09017cec34f20d98c67cf2641d0e. Supports constants, accumulators, address counters, memory banks and probes. A local draft is independent of the active architecture snapshot; it can copy the current saved recipe, start empty or load the example. Intermediate invalid configurations cannot be applied. Source choices are derived from the exact compiler's port descriptors, exclude mismatched widths and already driven inputs. Parameter changes leave existing wires visible and cause validation failure if incompatible; removing an instance explicitly removes its wires. The compiler and existing graph diagnostics validate the complete graph, and existing confirmation/history/persistence and native execution apply unchanged. No persisted draft for the unapplied local editor, arbitrary nested user-authored modules or separate clock domains; explicit review required. Tests cover helpers and bilingual browser interactions; full suite must be qualified after predecessor gates pass. Graphify main index 5ba5a91456eaaad7066aa5b75f863f456e327223 (3362 nodes) ranked architecture/project/test files; exact forward compiler and project code inspected because index is main-only. No dependencies or public release changes.

## Expanded native catalog and identity transactions

All fourteen native architecture kinds are available directly or through the initial constant/probe entries, plus accumulator, address-counter and memory-bank composites (17 module types). Each added wrapper maps named input/output ports to the exact native indices, with width 4 fixed for decoder and output width 16; stateful initial values use the existing width bounds. Rename changes both incident endpoints; duplication preserves parameters without copying drivers. Applying a local recipe retains existing coordinates for surviving flattened IDs. Old v1 recipes remain valid and older readers fail closed on unknown module kinds. The schema remains additive, not a new simulation engine. Graphify 5ba5a91 main-only consulted; exact native architecture.rs and project port definitions reviewed. Authored independent port-order and native semantic regression, not yet full qualification.

## Module topology and local editing history

The module composer has an SVG connectivity map (not a physical schematic or an alternate simulator), keyboard-accessible module inspection, per-wire validation reasons and selectable missing required inputs. A separate bounded 64-entry undo/redo history protects in-progress edits including reset/example/copy-active operations. Local keyboard shortcuts stop propagation so they cannot accidentally undo the active circuit. Unapplied drafts are still session-component-local, not persisted; the explicit apply boundary and active project file codec are unchanged. Graphify 5ba5a91 main-only rank and test lookup consulted (ArchitectureCanvas unresolved); exact forward source and shared history implementation reviewed. Browser checks authored; no native pass claimed.

## Session-only authoring recovery

Separate `mano.classroom.session-draft.v1.module-composer` key preserves editable incomplete recipes independently of the active architecture snapshot. Empty numbers round trip as explicit null/NaN; invalid finite values and mismatched wires remain editable and cannot bypass compile/diagnose/confirm. Canonical 32 KiB envelope, bounded instances/links, exact parameter keys and known IDs, malformed storage discarded. History restarts at the recovered draft; no durable file save or cross-session guarantee. Storage failure is visible. Graphify main-only consulted; exact source reviewed. Native execution unchanged.

## Portable authoring files

Save/open `module-draft.mano` separately from runnable architecture project envelopes. The canonical `mano-module-draft` v1 payload is bounded to 32 KiB and decoded with fatal UTF-8; no BOM, alternate whitespace, executable project format or renamed non-.mano files. Explicit local replacement confirmation, cancellation and undo protect incomplete work; the active graph stays unchanged. Native export shares the existing architecture busy lock and atomic Save As. Browser fallback downloads the file. Home's runnable project opener does not accept draft envelopes; use the module editor. Graphify 27b64ac main-only export analysis consulted. Full browser/native test pending.

## Guided native circuit library

Six bilingual recipes cover register timing, arithmetic flags, decoding/wraparound, serial shifting and memory. Predict the original output before revealing a reference answer, then edit/apply and run the actual native trace. Local draft replacement is undoable; no silent change of the active circuit. A shared tab-separated graph fixture is matched against the compiler in Node and executed with independent literal checkpoints by the existing Rust core. Full integrated tests pending.


## Keyboard-safe draft replacement

After opening a valid authoring file, focus lands on **Keep current draft**.
Escape and the focused Keep action leave both the saved session checkpoint
and the active circuit unchanged. To load the new draft, move to **Replace
draft only** and confirm. Focus returns to the file field after either
decision or a failed read, so students can re-open a file without navigating
back through the composer. Replacement remains an undoable edit to the
authoring draft, not an apply or run action. The file format and limits do
not change.

## Native checkpoint feedback

After running an unchanged original lesson, the reference panel compares already validated native frames with literal checkpoint values. Hexadecimal values follow native port order and each row selects its clock edge. An edited graph or edge count does not match the reference and the panel disappears. Layout changes alone do not change graph identity. This is an instructional comparison, not a second simulator or a grade. Browser stubs only test UI response handling; native fixture tests independently check the expected values. Full integration pending.

## Reusing lessons without discarding a draft

Loading a lesson or example, copying the active recipe, or clearing the
authoring editor now asks before replacing an edited draft, even if the only
edit is the clock edge count. An untouched editor can still load its first
lesson directly. Keep is the keyboard default, Escape cancels, and focus
returns to the originating button. Confirming adds an undoable edit to the
authoring history. It does not apply or run the active circuit.

The composer reuses graph analysis while the recipe is unchanged, so revealing
an answer or opening a replacement prompt does not recompile the draft.
