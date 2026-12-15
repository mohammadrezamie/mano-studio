# Basic Computer — trace playback

Owner product milestone #521; UX and simulator issues #183/#174. Add user-initiated play/pause/replay, first-frame seek and four playback rates to the existing native trace viewer. Every displayed register, memory and data-transfer state comes from the same precomputed Rust trace; playback does not execute or reassemble the program, and the rate is display timing, not simulated hardware clock frequency. Manual stepping/seeking pauses playback. Stop at final frame, pause when leaving the workspace, when replacement/import/trace activity blocks viewing, or when document visibility is lost. No automatic replay on return. Respect existing explicit run and incomplete-listing review gates.

Browser fixture regression exercises frame boundaries, one IPC execution, replay, manual pause, navigation and editing. Actual native Windows and browser qualification pending. This is a playback UX increment, not a new CPU timing engine or full simulation coverage. No public release changes.

## Selected clock and trace outcome

The `S` flag is the run bit from the selected Rust snapshot, not the playback control. It is still 1 before an `HLT` instruction has taken effect and drops to 0 at the halt clock. The separately labeled trace outcome describes the complete recorded trace; reaching the capture's clock limit is incomplete execution, not a CPU halt. Seeking backward shows the original earlier run bit without executing the program again.

### One-shot native reply admission

The classroom CPU admits a one-shot trace only after validating the declared clock budget, original memory image, register and memory-access widths, source-line fields, and stop outcome. A damaged or over-budget reply never becomes playback or export evidence. If a valid capture already exists for the unchanged source, an invalid retry retains that capture and the selected clock and reports a separate error. Editing the source still invalidates the old capture. This checks the recorded reply shape, not independent instruction execution or the separate live-debug protocol.

The live debugger validates the returned session cursor, clock and device-event bounds, and structured snapshots before replacing recorded evidence. An invalid reply detaches the live cursor because the native session might already have advanced; verified replay stays available and execution requires a fresh session. A failed fresh start on the same draft also leaves the previous capture intact.
