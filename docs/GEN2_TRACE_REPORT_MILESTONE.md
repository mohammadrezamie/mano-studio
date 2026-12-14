# Native execution analysis and laboratory report milestone

10 December 2026. Refs #246, #580. A coherent educational/product batch: make actual native execution evidence usable outside the workbench, without creating another CPU model.

## Product behavior

- Bilingual analysis panel derives clock, completed instruction and interrupt, fetch/read/write, device event and changed-address counts solely from recorded native frames. It distinguishes incomplete cycles from completed ones. All recorded metrics are bounded by the chosen scope.
- Compare memory against the original image, including each touched address, old/new word, write count and last write clock. The changed-only filter excludes restored words but preserves them in the complete report.
- Choose the selected historical prefix or entire recorded trace. Reports explicitly preserve the recorded endpoint stop and label historical prefixes; a HALT at the full endpoint does not assert that a partial prefix halted.
- Versioned JSON includes original image, initial snapshot, actual CPU frames, separately ordered device events, memory diffs and statistics. Assembly source is opt-in. CSV contains fixed columns, initial/clock/device rows in chronological order, numeric register values, event kind and explicit scope. Source text never enters CSV and formula prefixes are defensively neutralized. These files are reports, not loadable or resumable project sessions.
- Native Windows Save As uses the existing atomic writer and byte readback; existing source/circuit formats retain one MiB limits. Trace formats alone allow eight MiB. No new dependency or filesystem authority; no automatic upload or save.
- Save state blocks conflicting source/CPU actions, prevents duplicate report requests and discards stale status when scope changes.

## Acceptance

Pure JS fixtures assert prefix/endpoint semantics, separate interrupt/device counts, restored words, zero-clock events and full 4096-clock capacity. Browser transport tests verify both locales, exact exported content, opt-in source, selected/full scope and stale report removal. Native format/size unit test preserves previous limits. Existing installed interrupt lab smoke additionally saves JSON and CSV through native IPC and smoke-only disk sink; independent literal checks cover 28 clocks, six instructions, one interrupt, one saved-PC write and actual final AC, then verify exact disk readback. Native dialog manual acceptance is still separate. Fresh integrated checks required; no local execution claim.

Graphify scoped main 1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77; rank, CpuPanel impact/tests-for inspected, direct exact export/model/trace sources reviewed. Parent #580 is under qualification, with five workflows passed and both core job logs explicitly confirming all five interrupt tests and 119/119 workbench tests. #579 landed as 284132f9f1714af22964d8ef1eb58d869e9b59a4 with exact tested tree bd47890ac0da2c77c6ef7bfa74665148059948e7. Preserve ancestor qualification, and do not treat previous results as proof of this new tree. No updater, signing, public release, dependency or workflow changes.

## 14 December: responsive inspection and transfer continuity

The open report indexes one immutable recorded trace and derives counts and
write histories at the selected clock without walking all earlier frames on
each seek. A closed report does not build the inspection index. The display
paginates memory words in groups of 64, preserves address order and empty
states, and clamps pages when a shorter scope is selected. Pagination and the
changed-only filter never alter versioned JSON/CSV or the independent export
serializer. Native records, clock numbering, exact JSON source opt-in and
atomic save permissions are unchanged.

If a Save As operation displaces keyboard focus, the current button receives
it back only while its own report is still open and no other action has
taken focus. Changing scope or leaving the report suppresses outdated status.
Graphify indexed main `a2b6e4f`: located CpuPanel; new report and trace index
symbols were absent and reviewed against exact forward source.
