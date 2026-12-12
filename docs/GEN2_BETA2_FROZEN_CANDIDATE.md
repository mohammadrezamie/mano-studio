# Mano Studio 1.1.0-beta.2 — frozen release candidate

This is an internal qualification candidate, not a public release or publication approval.

## User-visible changes since the public Beta 1
- Expanded two-way RTL/Assembly conversion, diagnostics, program round trips and classroom examples.
- Improved project recovery and draft protection, including Home architecture replacement confirmation.
- Chapter 7–9 control, CPU organization, instruction/vector/binary16 pipeline labs.
- Guided bilingual Academy units for 13 chapters, 26 predictions and 39 independent assessment questions.
- Reusable shared-clock ALU/register/counter/RAM composition, editable expanded graph.
- Improved architecture editing, analysis and trace exports.

## Exact candidate
Parent Academy integration: `eae4ed68340427a21fe76a742716d6a11e08f082`. Parent draft-protection fix: `81c98ee13e8409cf776f98ae4ce389112709bedd`. Forward baseline: `838623ceaee4572b4bf21ec7b7b6c4e145eee1a3`. Graphify index `1e1d36a` is stale; exact GitHub source and previous release workflow were inspected. Both parent histories are retained; only overlapping smoke script reconciled. The current Beta2 build has the established Beta application identifier, explicit version and unsigned update gate. Dedicated read-only candidate workflow builds NSIS, verifies actual installed payload identity and notices, and packs the same executable into Portable. No automatic publication workflow, approval record, tag, or public asset mutation.

## Remaining acceptance
- Exact candidate workflow and product regression results; inspect Setup and Portable hashes and provenance.
- Exact Stable/Beta coexistence and Beta1→Beta2 upgrade with preserved documents/settings, cancellation/recovery and rollback as applicable.
- Real interactive Save As, overwrite refusal, cancel, Persian paths, and clean disconnected Windows with missing WebView2 runtime.
- Complete security/redistribution review, including the actual WebView2 runtime. Unsigned manual downloads only if approved; do not disable Windows protections.
- Signed updates remain separately blocked until trusted keys, package identity and two-version acceptance are independently qualified.
- The Academy remains partial textbook coverage; the project file stores expanded composition, not module hierarchy.

Keep this branch frozen except qualification blockers. Future features continue on develop. Do not merge release-only version branding into develop or publish until separate exact approval. Public Stable v1.0.0 and Beta v1.1.0-beta.1 remain unchanged.

## First qualification failure and corrective checkpoint

At exact head `68af1675a9c47f3579aeea6a4dcd9ced65ff2091`, Rust, RTL parity, Portable preview and dependency inventory succeeded. Windows general regression reported 1,860 passed, 75 subtests and one error: the release identity test used the Windows default cp1252 decoder on multilingual UTF-8 JavaScript. Dedicated candidate run 49033207725 stopped at the same identity test before installer build. Browser run 49033207653 failed the startup probe because its mocked native status remained Preview 0.2.0 after the frozen Beta identity change; the real probe correctly rejected it. Corrected the test file reads to explicit UTF-8 and updated only that mock to the frozen Beta identity. No runtime gate, version, product behavior or assertions relaxed. Requalification required.

## Security-remediated candidate

The previous head ec431af is permanently blocked from publication. Read-only resolution run 49037535236 succeeded; artifact 16644195099 was independently downloaded and matched SHA-256 484f56bd6a32dc5a8f2a59f2974cd33e9c1c8af05ea1d832c1aab4a4c90f617b. The replacement Cargo.toml and Cargo.lock exactly match the artifact Git blob identities 6a91c3b1b36f3e80b4c810e96134b9f5fe86dc85 and c7e378974ce7a8a9665e21b47160e16e7c9ffc4e. RustSec DB 9af89d8dc6de67777f9d58b78106c8add835ea2b reports zero vulnerabilities, zero yanked packages and one unmaintained chrono 0.4.45 advisory (RUSTSEC-2026-0543). No advisory ignores. Chrono requires a recorded maintenance/reachability decision. This commit explicitly preserves the previous frozen product and artwork despite the forward branch advancing to c497c46365fbbc63f4d3b0e23936a2a00df8ba46; that base is included as a merge parent for exact candidate-tree checkout without introducing future branding. Do not merge this release branch into develop. All eight exact builds and installed acceptance must be repeated for the new bytes. No public promotion or signing approval. Graphify consulted, index d410869.
