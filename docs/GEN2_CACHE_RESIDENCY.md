# Cache residency and miss literacy — CPU replay follow-on

Stacked on #699 exact head `5a34810601e954d743fa8aec5db1fd02ad843cfa`. Preserve the existing native cache and compact IPC format. This extends the evidence boundary and learner experience, not CPU timing or cache policy selection.

- Check native-reported hit/miss, resident set/way, eviction identity and dirty writeback against previously reported line residency. Reject impossible hits, duplicate residents, spurious evictions, dirty-state mismatches and eviction while an unused way exists. The native Rust engine still selects replacement victims and computes data.
- Build one transition per access, indexed by eight physical slots; selected-prefix lookups use binary search rather than replaying the complete stream. No full line snapshots added to IPC. The state grid displays set/way, block base address, tag, dirty state and last access; navigation seeks the existing CPU recording. Current-clock state and prefix/all analysis scope are explicitly separated.
- Explain first-touch versus revisit misses, without claiming revisit misses are exclusively conflict misses. Preserve keyboard, theme tokens, both languages, narrow viewport and non-color state labels.

Focused isolated JS execution: 7 test bodies / 36945 assertions, including all 8193 prefix positions and malformed transitions. This is a lightweight V8 adapter, not the Node test runner. Added bilingual Playwright coverage; actual browser/native/installer qualification pending. No new dependencies, production IPC, public binary or updater changes.

Graphify promoted main index `a2b6e4f58107cd175c4b54f9346552b5a7a6fc69`: query, file-neighbor lookup and tests-for attempted; new forward files not indexed. Exact #699 cache core, desktop IPC, workbench and tests fetched and inspected. #698 already integrated; preserve #699 until its own qualification completes. No redundant package cycle while upstream is active.


## Policy experiment and deterministic evidence (2026-12-13)

#699 integrated at `db734986f14667ceb3a1eeac9c1e86fd914bab76` after all six exact-head checks, with zero changed files from its tested head. This follow-on adds a fixed-associativity comparison of LRU/FIFO × write-back/write-through using four actual native requests on the same recorded stream; rows can switch configuration without extra IPC. Shows hit counts, RAM word traffic and pending dirty lines at the selected analysis scope. Adds insertion versus last-access event evidence; deterministic empty-way and LRU/FIFO victim checking uses prior native observations, not a second data simulator. No automatic flush or physical latency claim. No new runtime dependencies or release changes. Focused V8 adapter: 9 test bodies / 36965 assertions; browser regression extended, actual browser/native qualification not yet run. Graphify main a2b6e4f queried and file/test lookups attempted; current forward files absent, exact Rust and workbench sources inspected. Merge-parent ancestry reconciled without removing prior work.


### Bounded indexed policy replay and literal native oracle

The four-run policy study now indexes each validated observation stream once per result identity and performs prefix and slot lookups with binary search. No repeated full observation indexing on each seek. The focused V8 adapter passed 10 test bodies / 106617 assertions including all 4097 clocks across four 8192-event recordings. Added independent literal Rust policy fixture distinguishing LRU/FIFO victim selection, hit totals, RAM traffic and pending dirty data, with both write policies. Native fixture and Playwright acceptance await the single combined exact-head qualification; no performance measurement or native pass claimed.

Final parameter boundary: comparison config objects contain only ways/replacement/policy (not whole observation arrays). Isolated V8: 11 test bodies / 106626 assertions. The exact browser fixture's mocked IPC function accepted all 16 combinations of geometry, replacement and write policy, and comparison rows contain no trace arrays. Fixture compatibility only, not a browser or native execution. #700 was retargeted to develop; the initial edited event showed two workflows queued, so the final synchronized candidate requires all applicable checks rather than relying on the earlier partial run.
