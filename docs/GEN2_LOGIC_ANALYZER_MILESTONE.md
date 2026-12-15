# Recorded architecture logic analyzer and diagnostics

Follow-up to #615 exact head 916c036bc0606059517975e3dfd7434899aada8d. The native word datapath remains the sole execution engine. The analyzer selects up to 12 output/probe signals, renders sampled one-bit waveforms and multi-bit bus words, supports HEX/BIN/DEC, 8/16/32-sample windows, synchronized edge cursor, previous/next value transition, value-change counts and bit-flip counts. CSV contains all recorded samples of selected signals, not only the visible window, using the existing atomic native export. It does not claim physical propagation delay, inter-edge glitches, frequency or electrical measurements.

Draft graph diagnostics enumerate exact unconnected ports and mutually reachable combinational cycle groups, excluding merely downstream nodes. Register/counter/shift inputs and RAM write data/enable are sequential dependencies; RAM address is combinational. Locate focuses the component on the existing canvas. UI blocks run on incomplete or cyclic graphs; independent native validation remains authoritative. No new dependencies, runtime state persistence, Stable or release changes.

Pure JS regression suite covers all 256 eight-sample binary patterns, all 256 four-bit word pairs, all cursor positions for 1–129 samples and three windows, cycle isolation and CSV literals. Both-locale browser fixtures cover native-derived analyzer data, cursor navigation, malformed graph diagnosis and CSV IPC. Installed stage 93 exercises actual RAM transition and bit count. Authored, not qualified on this new head. Graphify scoped rank and legacy waveform neighbors consulted; exact Beta sources checked because main index is older than Beta.

## CSV export and graph ownership

The analyzer shares the datapath workspace's file-operation lock while the native Save As dialog is open. The project, capture, and selected CSV inputs stay fixed until success, cancellation, or error. The Save button regains keyboard focus only if the user has not moved it elsewhere. The outcome follows the current interface language. The CSV schema, frame selection, and native write path are unchanged.
