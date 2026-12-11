# Mano Studio v1.1.0-beta.2 — draft release notes

**Engineering draft — NOT published or approved.** This proposed Windows x64 prerelease is intended to succeed v1.1.0-beta.1, not Stable v1.0.0. Do not copy this draft to a public release until the exact candidate bytes and outstanding gates are reviewed. No release asset names, download links, final sizes or hashes are asserted here.

## What's new since Beta 1

### RTL and Assembly

- Forward and reverse conversion with source-linked diagnostics, strict/timed and guided modes where supported, improved symbolic assembly, address/radix handling, directive and allocation-overlap diagnostics.
- Complete program-image workflows where representable, including entry, allocated data and layout; hand an executable listing to the native Basic Computer without silently running it.
- Local source import/export, native Save As and explicit confirmation for replacement. Keep unsupported/lossy cases explicit; not a universal HDL compiler.

### Basic Computer and debugging

- Native execution of supported Mano Basic Computer instructions, register and memory inspection, replay with source mapping, clock/instruction stepping and address stops.
- Bounded live debugger and device/watch controls; trace history is not a rewindable live machine. Saved program/checkpoint formats retain their individual semantics; not arbitrary native machine snapshots.
- Integrated CPU/DMA experiments using the same simulated word memory, burst/interleaved schedules, actual access/transfer evidence and comparison views.

### Architecture and digital laboratory

- Visual typed datapath editor with register, counter, shift register, adder, ALU, Boolean, multiplexer, decoder, zero-test, small RAM and probe components.
- Compatible port wiring, graph diagnostics, component search/rename/duplicate/locate, keyboard-accessible positioning and bounded undo/redo.
- Native deterministic clock-edge simulation; sampled signal waveforms, bus values, transition navigation, bit-flip statistics and CSV export.
- Architecture .mano files preserve the circuit recipe and layout. Best-effort session draft recovery does not preserve execution results or history and is not permanent backup.

### Expanded Academy

- Interactive arithmetic, memory organization, cache, paging, DMA/FIFO, asynchronous handshake, priority interrupt and multiprocessor models, with editable inputs and replay.
- Examples of shared bus/crossbar arbitration, synchronization and bounded MSI cache behavior. These are educational models with explicit limits, not physical hardware timing, general coherent DMA or arbitrary multiprocessor ISA simulation.
- Bilingual English/Persian workbench. Complete topic-by-topic coverage of all 13 chapters and final visual/accessibility acceptance are not claimed.

### Update Center

- Guarded native status and update-integrity infrastructure, with explicit missing-key and unqualified-package states.
- **Automatic update checks and installation remain disabled.** Neither release creation nor this review activates network updates. No approved publisher signing identity or production updater trust root is claimed.

## Installing and protecting work

Proposed distribution: Windows x64 Setup with offline WebView2 Evergreen bootstrap configuration, and a Portable ZIP requiring an already-installed system runtime. Extract the entire Portable archive. No standalone Python/Qt/Node installation is needed for the native app. Final artifact-specific instructions require review of the actual packages and redistribution conditions.

Back up original documents before upgrading. Keep Stable and Beta separate. Do not assume complete per-channel data isolation or that newer project formats can be read by older versions. Do not remove previous versions or original files merely because an upgrade smoke test passes. Report version, language, Windows version, exact steps and error code; avoid including personal project contents unless voluntarily sanitized.

## Outstanding limitations and publication gate

- Unsigned manual review only. SHA-256 is integrity evidence, not Authenticode. Do not bypass SmartScreen or Windows security protections.
- Hosted upgrade, rollback and exact Setup/Portable verification must succeed on the selected final candidate; do not cite old successful builds as proof.
- Clean disconnected bootstrap with missing WebView2, native file dialogs/IME/DPI, full data/settings migration, redistribution review, publisher trust and signed two-version updater acceptance remain separately tracked.
- No Gen 1 migration, full course completeness, ARM64/32-bit or other OS package claim.

## Exact provenance — deliberately incomplete

The source proposal is PR #620 head 7b92fcf0e783d7f4cce1552331991be463fdec54. This is not a final release approval record. Record the exact tested checkout/tree, successful run IDs, original artifact wrapper digest, verified payload hashes, package sizes, license/source inventory and applicable acceptance/approval record only after independent verification. If the candidate changes, update and re-review these notes. Stable v1.0.0 must remain Latest and the previous public assets must remain immutable.
