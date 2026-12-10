# Guarded Update Center integration checkpoint

10 December 2026. Refs #246, #412, #541–#545, #582.

Consolidate the already-authored Update Center integrity, package observation and offline signed-file consistency scope without reverting the independently developed CPU debugger, interrupt lab, Home workspace, native export, or full-program compiler. Preserve ten disjoint updater/audit/documentation files exactly by blob SHA from #545; selectively apply the two small native setup additions to current main.rs and append the unique update browser test. No obsolete CPU test or UI file replaces current code.

- Last successful manual check is scoped by installed channel and version; failed, offline, malformed, or mismatching offers cannot update the timestamp or present an installer.
- Read-only NSIS observation distinguishes a registered install from a byte-identical unregistered copy; never treats it as package qualification, signature verification, or publisher trust.
- Correct bounded Tauri CLI public-key parsing and offline signed fixture verification use already locked dependency versions. No production trust root or private key is introduced.
- Offline release-file audit checks exact channel/tag/filename/asset URL, signature envelope and signed-comment version shape, exact signature-file equality, installer size and SHA-256. It explicitly returns CONSISTENT_NOT_AUTHENTICATED, not authenticity.
- New bilingual readiness details show registration observation, key configuration, independent package qualification, and automatic-check permission separately. Missing or unknown registration evidence stays unknown. Native readiness gates remain authoritative. New transport regression verifies both locales and registered/unregistered/unverified/missing evidence with a closed gate; no network or install IPC occurs.
- Existing native smoke verifies both installed orders and a byte-identical unregistered copy without registry mutation. Existing update gates remain closed. No live update, signing or publisher approval claim.

Historical evidence: #544 all five applicable workflows passed (48365887206, 48365887038, 48365887020, 48365887389, 48365887129). #545 Tests/parity 48367997349/48367997271 passed. These do not qualify the new exact combined tree. Fresh applicable desktop, workbench, dependency inventory and general gates are required after base reconciliation. No public release, Stable change, signing or update activation.

Graphify scoped main index 1e1d36a; semantic rank, exact UpdateCenter.tsx tests-for and updater.rs neighbors attempted. Both newer paths absent from the main index, so exact GitHub candidate and latest Beta source trees used. All disjoint source blobs compared against the original #544 base and the current #582 tree. Preserve unrelated project and CPU changes. Owner-only signing steps remain deferred until a qualified actionable trust workflow exists.
