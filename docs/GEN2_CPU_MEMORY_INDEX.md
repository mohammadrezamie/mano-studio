# CPU memory inspector — indexed trace reconstruction

The previous UI rebuilt the entire memory Map and replayed all earlier writes for every selected clock. It also split the Assembly source again on each frame. The new inspector indexes the immutable trace once and looks up the eight visible words by binary search in the per-address write history. Source lines are memoized per source revision. No change to native engine, trace timing, write semantics, memory values or on-disk files.

For N initial words and F frames, initial index construction is O(N+F); a word lookup is O(log W) for W writes to that address (or O(1) if no writes). Previous per-view reconstruction was O(N+index). At the supported maximum of 4096 words and 512 frames this avoids rebuilding the initial image on every playback/seek step. Memory cost is O(N+F), bounded by the existing trace.

The independent JS reference replays writes literally. The new tests compare all 4096 addresses on an edge-case fixture and eight addresses per snapshot across 1026 forward/reverse selections on a full 4096-word, 512-frame fixture. Timings are emitted for the same-process algorithm comparison and are not an acceptance threshold or an end-user UI speed claim. Browser/native CI and actual app profiling remain necessary. No new dependencies or public release changes.
