# Chapter 7 trace integrity review

Stacked on PR #634 at `f21917fd6fbba2418f1bd8f5396358a7c1627d50`. Graphify's indexed revision `1e1d36aee3ff11c2ffa6b6d68ee2f94c7a120a77` identified the legacy pre-edge, memory, branch and swap semantics; exact current Rust and React sources were then reviewed.

The previous frontend validation checked register ranges, continuity, control words and candidate selection, but did not independently verify branch conditions, selected branch, parallel ALU/register updates, memory reads/writes or final watched values. The new pure replay validator checks those against the supplied initial state, image and memory before any trace is displayed. Native Rust remains the actual simulator. The browser does not gain a separate execution mode. Reset example now resets symbolic source, builder and assembly error as well as the raw images, registers and watch list.

Executed the exact new validator and test fixture functions in a JavaScript isolate: 960 branch cases, 20 corrupted trace rejections, and two literal valid traces passed. Node test registration, TypeScript build, browser interaction and installed-native qualification remain pending. No new public release, no stable change and no claim of complete Chapter 7 coverage.
