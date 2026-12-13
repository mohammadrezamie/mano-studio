# Chapter 12 — virtual-to-cache address pipeline

## Purpose

This is a composed teaching exercise that follows one virtual request stream through the existing native demand-paging engine and then through the existing native cache engine. It reuses both engines and their validation boundaries; it does not add a third simulator.

## Address path

- Virtual address: 8 bits, split into a 4-bit virtual page number and 4-bit page offset.
- Physical memory: four frames, each 16 words. Physical address is `frame * 16 + offset`, six bits wide.
- Cache input: the exact translated physical address is passed to the existing 1024-word, eight-line, four-word-block cache engine. Only the first 64 physical word addresses are used by this exercise.
- Cache mapping: the existing 1/2/4/8-way associativity, LRU/FIFO replacement and write-back/write-through models are reused without changing their semantics.

## Composition and safety boundaries

1. Parse at most 256 read/write requests over virtual addresses `00`–`FF`.
2. Limit the sequence to at most four distinct virtual pages. The VM model has four physical frames; a page replacement would reuse a physical address while the cache model has no frame invalidation operation. Rejecting that sequence avoids silently teaching stale cache data as a valid translation.
3. Run the existing native virtual-memory engine and validate its full trace with the same validator used by `VirtualMemoryLab`.
4. Derive a physical request stream from each validated page frame. Reject a page eviction, changed page-to-frame assignment, duplicate frame ownership, bad physical address or mismatched VPN/offset.
5. Run the existing native cache engine with those physical requests and validate its full trace with the same validator used by `CacheLab`.
6. Cross-check every request's kind, physical address and observed word across both traces. Publish neither trace if either validator or the cross-layer check fails.
7. For comparison, execute all four associativities against the exact same translated physical stream. Switching the selected result is presentation-only; it does not rerun native IPC.

## What the learner sees

- VA → VPN/PFN → PA → cache tag/set/word-offset.
- TLB hit/miss, page fault/resident, cache hit/miss.
- TLB hit rate, page fault rate, cache hit rate.
- Page-frame and cache-line semantic changes at each recorded step.
- Cache RAM reads/writes measured in words, not processor clocks.
- Four-way cache associativity comparison over the same physical request stream.

## Explicit non-claims

The paging and cache engines are separate native teaching models, each initialized with its own zeroed RAM. Their address stream and per-access values are composed and cross-checked, but this is not one shared physical RAM implementation, a complete CPU/MMU/cache coherence model, an operating-system simulator, or real hardware timing/benchmarking. Page replacement remains the responsibility of the standalone virtual-memory lab.

## Verification

- Pure helper tests cover bounded parsing, four-page admission, stable frame mapping, exact PA derivation and rejection of eviction/remapping/address/value/configuration drift.
- Bilingual Playwright coverage exercises the actual LearnIndex route, native command ordering, four associativity runs, per-step VA/PA/cache presentation, over-limit rejection without IPC and malformed cache evidence rejection.
- Exact-head Node, React/TypeScript build, browser, native Rust and Windows packaging workflows are required before merge. The initial focused helper adapter result (3 bodies, 21 assertions) is not a substitute for those workflows.


## Browser evidence and association conflict fixture

The first exact-head browser run executed the composed pipeline in both locales successfully. A follow-up fixture now uses virtual addresses `00`, `20`, `40`, `00`, which translate to physical word addresses `00`, `10`, `20`, `00` without frame reuse. With eight cache lines and four-word blocks, direct mapping and 2-way mapping conflict on this sequence, while 4-way and 8-way configurations retain the three blocks and hit on the final access. The comparison table exposes cumulative hit/miss and RAM word traffic. Persian field names and TLB/page/cache status labels are localized alongside English. The existing academy quick-nav regression is updated from 13 to 14 entries; chapter count remains 13.


The bilingual comparison regression uses a same-set conflict sequence. With VA `00`, `20`, `40`, `00`, the native paging engine maps to PA `00`, `10`, `20`, `00`; the 4-way and 8-way caches retain all three blocks, while direct-mapped and 2-way caches evict the first block before its reuse. The test asserts cumulative hits, misses and RAM read-word traffic at the final request. All new technical field labels and status values have explicit Persian equivalents.


## Replay and comparison scope

Comparison explicitly switches between the selected replay prefix and the entire recorded run. The scope does not move the replay cursor or issue another native command. Bars and exact traffic cells are derived from the validated prefix observations, with both outcomes labeled. The frame grid shows physical owners, TLB presence and dirty state at the selected request; the selected cache line shows the actual four words, selected offset, eviction and per-access RAM traffic. The Rust integration test `nextgen/core/tests/memory_hierarchy_composition.rs` runs the two actual native models on a literal conflict and 1,024 bounded policy/stream combinations; it checks every observed value and the final effective cache contents against a separate virtual word oracle. This is separate from the Playwright IPC fixture; execution requires the Rust test runner. No page-reuse, unified RAM or hardware timing claim.


The cross-layer boundary now rejects preallocated future pages, loss of a previously resident frame, inconsistent first-access fault/write/writeback flags, malformed owner/page arrays, more than 256 requests and inconsistent hit/read traffic. Its four pure test bodies passed 300 assertions in a V8 adapter against the exact authored sources (JSON cloning for plain fixture values). The adapter is not Node, Rust, React or Chromium; full exact-head qualification remains required.
