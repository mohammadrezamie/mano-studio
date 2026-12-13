# CPU execution cache replay — Chapter 5 to Chapter 12

The Computer workspace now includes an opt-in recorded-bus cache laboratory. It does not execute the program again, alter registers, add timing stalls, modify the recorded stop, or modify live execution. It replays observed fetches, data/pointer reads and writes in their exact recorded order using the existing native cache implementation.

## Scientific contract

- Original Basic Computer image: all 4096 word addresses, sparse initial words copied into a separate zeroed image. Uninitialized words read zero. Duplicate or out-of-range image addresses fail.
- Recorded clocks: 1–4096; up to 8192 events, at most one read/fetch followed by one write per clock. Events must be ordered; every returned word must equal the recorded word. Invalid streams fail before publication.
- Cache: eight four-word lines, 1/2/4/8 ways, LRU/FIFO, write-back/write-through, write allocate. The existing independent 1024-word/256-request laboratory contract remains unchanged.
- Replay starts cold; no implicit final flush. RAM traffic is measured in words, not real processor clocks or performance.
- Four-way comparison uses the exact same initial image and stream. Prefix and complete recording scopes are distinct. The selected CPU clock controls the visible event cards; navigation and configuration selection do not rerun CPU execution. No cache simulation is implemented in JavaScript.
- Native IPC returns compact access observations, not the full cache state for each of the 8192 events. The UI validates identity, address fields, policy traffic and cumulative totals; it fails closed on mismatched evidence. Actual memory image and read/write consistency are independently checked in both native and presentation boundaries.

## Learner experience

Bilingual, theme-aware collapsible panel, scope and comparison controls, per-kind fetch/read/write hit rates, distinct words/blocks, selected-clock TAG/SET/WAY/OFFSET and eviction/writeback evidence, hotspot table with replay navigation. No extra window or network access. The panel is lazy until opened and never issues IPC automatically.

## Qualification

Native core tests cover full address width, seeded memory, dirty eviction, malformed inputs, independent final effective-memory oracle over 128 long streams and real Basic Computer microcycle events. JavaScript tests cover exact reply identity and mutation rejection, maximum event bounds, prefix lookup and hotspots. A two-locale Playwright fixture exercises the UI/IPC contract and compact layout. Exact-head Rust, desktop IPC, Node, Chromium and Windows packaging are required; mock browser evidence does not establish native correctness.

Graphify: promoted snapshot a2b6e4f58107cd175c4b54f9346552b5a7a6fc69, graph_stats, graphify_rank_files, graphify_node and graphify_impact for trace_cpu, graphify_tests_for. Indexed Gen 2 debugger symbols are incomplete; current branch source was inspected directly. This package is stacked on the in-flight PR #698 at b348daf2a6fccf94442a8273c76511a5768fb37b. Do not merge until upstream qualifies and the final combined source is verified.


### Focused verification and handoff

Exact source at `80d98003a9be8ddb90a4ce976bf9d91254d93bfe`: four JS test bodies passed 4,146 assertions in an isolated V8 test adapter, including every prefix of the 8,192-event maximum. The standalone new Playwright file parsed and registered its test in the adapter; it was not run in Chromium. Added native IPC shape/value rejection and exact maximum-capacity tests. Upstream #698 at `b348daf2a6fccf94442a8273c76511a5768fb37b`: repository Tests, cross-engine parity, Rust core and Portable succeeded; React and Windows desktop still running at inspection. The new dependent branch must remain separate until both upstream and combined exact-head checks pass. No version promotion.
