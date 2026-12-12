# Frozen Beta 2 security review

Candidate: `ec431af0781a88e1d36db0409d47e514bbb7b313`. The exact eight build/regression checks passed. Independent artifact verification and hosted three-version upgrade, coexistence and uninstall passed (run [49036206517](https://github.com/mohammadrezamie/mano-studio/actions/runs/49036206517), artifact 16642893207). The report has not yet been independently downloaded and inspected in this review.

The desktop Cargo lockfile changed substantially from Beta 1, while the npm lock and Microsoft SDK source record were unchanged. Do not equate license inventory with vulnerability clearance. The new read-only workflow checks the exact candidate's two Cargo lockfiles against the [RustSec advisory database](https://github.com/RustSec/advisory-db), using [cargo-audit 0.23.0](https://docs.rs/crate/cargo-audit/0.23.0), recording the source tree, lock digests, database revision, UTC time and reports. Both locks are checked conservatively, including non-Windows dependencies; any findings require review, not automatic exceptions. The tool is installed only in a disposable public CI runner, outside the application source. No runtime dependency, release file or updater key changes.

Pinned lock blobs:
- `nextgen/desktop/src-tauri/Cargo.lock`: `5151a5b81bb45db54957de7175f5a4ed6ba90df7`
- `nextgen/core/Cargo.lock`: `552cf5fd64a6d279d180154876c9bae03bd3e76a`
- `nextgen/workbench/package-lock.json`: `f0220035156c23c70e28dae5a17cf28c6387af1d`

Previous package job reported no npm vulnerabilities and verified 190 installed Rust packages and 337 Rust license/notice files. Those are distinct evidence, not a full security or redistribution clearance. The official [Microsoft distribution guidance](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) supports embedding the Evergreen Standalone Installer, but the actual embedded runtime's identity, applicable terms and clean disconnected bootstrap still need separate acceptance. The initial-release offline waiver does not establish a general waiver. Native modal Save As, complete settings migration, rollback, and trusted automatic installation remain unqualified. No publication approval is created.

Graphify consulted (index ceccf67); exact candidate files and current workflow records inspected. Audit execution pending.
