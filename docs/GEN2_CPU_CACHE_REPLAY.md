# CPU memory-bus to cache replay

## Scope

This learning milestone connects the existing Basic Computer microcycle trace to the existing native cache engine. It consumes only already-recorded memory transactions and the original sparse memory image. It does not rerun CPU instructions, alter the CPU state, model timing/stalls, implement an MMU or simulate a second CPU/cache.

The original Chapter 12 cache API remains zero-initialized, 1,024 words and at most 256 requests. The CPU adapter reuses exactly the same cache implementation with the actual 4,096-word initial image and at most one recorded memory access per clock, bounded by the existing 4,096-clock native trace limit. It does not truncate or mask addresses above 0x3FF. Both cache modes retain eight four-word lines, 1/2/4/8 ways, LRU/FIFO, write allocation and write-back/write-through.

## Fail-closed data path

- Validate the original sparse image (unique 12-bit addresses, 16-bit words) and chronological recorded events (one per clock, kind and address/word preserved, no guessed events). Captured prefix may end after a non-memory clock.
- Native Rust reconstructs an independent flat architectural word oracle from the initial image, verifies every recorded fetch/read and applies recorded writes. A wrong word, out-of-range address, duplicate clock, invalid configuration or malformed image returns an error before publishing a result.
- Execute the existing seeded cache model on that exact stream. Compare every observed cache word to the recorded word. Overlay all resident cache lines on backing RAM before comparing the final 4,096-word architectural memory; dirty write-back lines need not match raw RAM.
- The IPC response contains compact per-access evidence, selected line, tag/set/offset/way, eviction/writeback, RAM word traffic and cumulative totals. The front end validates identity, full-width address fields, selected line, policy-dependent traffic, counters and exact prefix/configuration.
- Analyze only after explicit user action. A result is pinned to the original trace identity and captured clock prefix, and obsolete responses cannot attach to a replacement recording. Moving the CPU cursor does not rerun native work or change a prior result. Only the explicit seek control moves the existing CPU replay cursor.
- Validate/copy the admitted recording once per trace identity; count prefix events with binary search. Render at most 24 access rows around the selected event. No full-size table for a 4,096-clock trace.

## UI

A bilingual, collapsible CPU workspace section provides scope and cache configuration, exact total and per-kind hits/misses, RAM word traffic, selected access and line words, a bounded event list and explicit seek to the CPU clock. It preserves current Assembly and native CPU session state. Technical numbers are LTR, responsive grids wrap, and scrollable tables have keyboard focus.

## Verification

- Rust core tests use actual MicroComputer ticks for indirect fetch/read/store across FFF, self-modifying instructions and interrupt return writes; exercise every cache configuration and captured prefix, high-address dirty eviction, malformed inputs and 4,096-event maximum capacity. Existing cache tests remain unchanged.
- Desktop IPC tests verify exact high-address and seeded word serialization and rejection of inconsistent recorded reads.
- Pure frontend tests verify admitted recording and every prefix, malformed source/reply mutations, write-through evidence, bounded windows and binary prefix lookup.
- Bilingual Playwright IPC-fixture tests cover actual UI, captured prefix, full run, high addresses, cache settings, seek without reexecution, responsive bounds, malformed reply and late reply after source replacement. They are not native Rust execution tests.
- This is a staged follow-up based on PR #698's corrected head. It is not merged, published or qualified until the actual exact-head Rust/React/browser/Windows workflows pass.
