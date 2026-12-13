# Cache residency and miss literacy — CPU replay follow-on

Stacked on #699 exact head `5a34810601e954d743fa8aec5db1fd02ad843cfa`. Preserve the existing native cache and compact IPC format. This extends the evidence boundary and learner experience, not CPU timing or cache policy selection.

- Check native-reported hit/miss, resident set/way, eviction identity and dirty writeback against previously reported line residency. Reject impossible hits, duplicate residents, spurious evictions, dirty-state mismatches and eviction while an unused way exists. The native Rust engine still selects replacement victims and computes data.
- Build one transition per access, indexed by eight physical slots; selected-prefix lookups use binary search rather than replaying the complete stream. No full line snapshots added to IPC. The state grid displays set/way, block base address, tag, dirty state and last access; navigation seeks the existing CPU recording. Current-clock state and prefix/all analysis scope are explicitly separated.
- Explain first-touch versus revisit misses, without claiming revisit misses are exclusively conflict misses. Preserve keyboard, theme tokens, both languages, narrow viewport and non-color state labels.

Focused isolated JS execution: 7 test bodies / 36945 assertions, including all 8193 prefix positions and malformed transitions. This is a lightweight V8 adapter, not the Node test runner. Added bilingual Playwright coverage; actual browser/native/installer qualification pending. No new dependencies, production IPC, public binary or updater changes.

Graphify promoted main index `a2b6e4f58107cd175c4b54f9346552b5a7a6fc69`: query, file-neighbor lookup and tests-for attempted; new forward files not indexed. Exact #699 cache core, desktop IPC, workbench and tests fetched and inspected. #698 already integrated; preserve #699 until its own qualification completes. No redundant package cycle while upstream is active.
