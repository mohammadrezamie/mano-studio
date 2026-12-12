# Forward Rust dependency remediation

The forward development branch contained the same locked dependency graph as the security-blocked Beta 2 candidate, excluding the local root version. Exact source comparison confirmed this. This change carries the independently audited five package upgrades and existing syn edge correction to development without importing Beta release branding or changing the new faceted IC/M identity.

Evidence: [resolution run 49037535236](https://github.com/mohammadrezamie/mano-studio/actions/runs/49037535236), artifact 16644195099, SHA-256 `484f56bd6a32dc5a8f2a59f2974cd33e9c1c8af05ea1d832c1aab4a4c90f617b`. Zero known vulnerabilities and zero yanked entries at the recorded RustSec revision. One unmaintained warning remains (chrono 0.4.45, RUSTSEC-2026-0543). The forward lock differs from the audited replacement lock only in the local package version (0.2.0), with all registry package checksums and edges preserved.

## Remaining maintenance advisory

Exact remediated Beta 2 Windows normal-library inventory artifact 16643905968 was downloaded, SHA-256 independently verified as `1ceda05692ea585b31833e174c50c6962d5f3a3a75ea9795cf668ba5b958423b`, and parsed. Of 190 target-filtered normal packages, none is chrono; serde_with is present. The whole lock contains chrono via serde_with → tauri-utils. This inventory excludes build/dev and proc-macro edges, and is not a linker report. It is not proof of no build-time exposure, nor does it waive the maintenance advisory. Target/feature-specific inverse Cargo trees and a maintenance decision are still required. Monitor upstream Tauri/serde_with changes; do not make unsupported source patches solely to remove a lockfile entry.

Graphify consulted (index d410869). Exact candidate and development source inspected. No published assets, release channel identity, updater trust gates or dependency features changed. Development CI must pass before merging.
