# Current release and updater integration contract — 6 December 2026

**Published Stable v1.0.0 has no active native updater.** It contains the offline eligibility policy only. The previous native updater slice in #287 remains unmerged and must be reconciled with current native export and release branches. Its original tag/filename assumptions are superseded by this contract.

## Canonical release identity

- Stable: public non-draft, non-prerelease tag `v<major>.<minor>.<patch>`, Setup `ManoStudio-Setup-v<version>-x64.exe`.
- Beta: public non-draft prerelease tag `v<major>.<minor>.<patch>-beta.<N>`, same exact Setup naming; never replace the official Stable latest release.
- The two fixed feed URLs in the core remain separate. Only a protected publication step, after independently verifying the exact signed public artifact, may update its matching feed. Creating an arbitrary GitHub release is not sufficient. Current v1.0.0 assets are unsigned and not an updater target.
- Separate generation-2 and installed-channel checks, signed version, digest, length, official URL allowlist, no downgrade, bounded network operations and explicit user installation confirmation remain mandatory. No legacy Python artifacts or portable packages as NSIS targets.
- Minisign update authenticity and Windows Authenticode publisher identity are distinct; neither is to be fabricated. No key or signing secret is committed.

## Required implementation order

1. Reconcile native #287 with the verified forward integration, adapting native tag/asset and feed validation to the actual names; preserve local file export, Rust engine and native smoke.
2. Prove an installed NSIS package versus Portable at runtime; build-time channel or Windows architecture alone is insufficient. Verify channel-isolated data and installer identity. Fail closed when uncertain.
3. Add opt-in automatic checks after startup and at bounded intervals; honor offline default, no telemetry, no forced restart, one in-app notification per eligible newer version, with manual check and cancellation. The owner asks for a real end-to-end notification/download/install flow, not only UI controls.
4. Provision the owner-approved Minisign trust root and protected signing secrets. Publish a qualified manually installed bridge release with the embedded public key; the already-installed v1.0.0 cannot retrofit an updater without a manual upgrade.
5. Produce signed exact Setup and independently authenticated feed metadata; verify actual public bytes, channel and asset identity before feed promotion. Preserve the previous working feed if qualification fails. Keep unsigned or draft releases out of updater feeds.
6. On Windows, test two signed consecutive versions in each channel, notification, download/cancel/retry, corrupted/wrong-signature/wrong-channel/replay rejection, save-work confirmation, installation, restart, settings/project preservation, rollback and Stable/Beta coexistence. Include disconnected and missing-key behavior.

The current change is the offline naming-policy correction and regression tests only. It adds no network capability, credentials or automatic installation.

---

# Gen 2 Update Center and generation transition
Owner reaffirmed 2026-12-01; implements the existing release policy. This is an engineering contract, not evidence that the updater is complete.

## User experience
A dedicated bilingual Update Center accessible from navigation/settings/about, showing installed version, channel, package type, last successful check, offline/error/current/available states, release notes, size, progress, cancel/retry and a save-work confirmation before installation. Manual check always available on a configured production build. Optional automatic checks, explicitly enabled by the user, off by default; check at startup and at bounded intervals while running, notify in-app once per eligible version. No network use by core tools, telemetry, credentials, background installation, or forced restart. Manual fallback official Releases link. Portable installation must be handled separately (no automatic NSIS installation into a portable directory).

## Distribution and trust
Use the official Tauri v2 updater (https://v2.tauri.app/plugin/updater/), with maintained pinned versions, locked dependency graph and reviewed permissions. Require signed-version binding as well as native artifact verification; version metadata alone is not authenticated. See https://v2.tauri.app/release/%40tauri-apps/cli/v2.12.0/ and https://v2.tauri.app/release/updater/v2.14.0/. Never disable signature checks or downgrade protections. Keep release private keys in approved protected CI secrets, public verification key embedded in installed builds, no private key in source/chat/logs. Windows publisher trust and native upgrade acceptance remain required by release policy. Do not invent signing credentials. No generic frontend network or shell permissions. Native bounded requests only to official GitHub Releases endpoints and verified artifact redirects; reject arbitrary endpoints, paths, unsigned/old/wrong-generation/wrong-channel or mismatched assets. Release download host and exact artifact identity must be validated before launch.

Historical proposal (superseded by the canonical contract above): `gen2-v<version>` tags; Stable and Beta independent manifests and channel feeds. The Stable feed is pinned to `https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-stable-feed/mano-gen2-stable.json`; the Beta feed is pinned to `https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-beta-feed/mano-gen2-beta.json`. Neither channel uses GitHub `latest`, because that alias can resolve to legacy or otherwise unrelated releases. Feed assets are published only after the matching channel's exact candidate gates pass. No draft assets exposed as an update. Manifest generation and publication only after exact candidate gates pass; feed promotion follows public asset verification. Signed version binds artifact to announced version. Include target, generation, channel, tag, artifact URL, signature, digest/length, notes and release timestamp. The pure Rust eligibility policy is only preflight; it does not authenticate a signature, fetch, download or install. A separate native implementation and UI are required. No runtime permission added in this slice.

## Replacement of legacy Python generation
As of the audit, Python stable v1.0.0 (release 460598745) and beta v1.1.0-beta.1 (460607136) are review drafts with no published timestamp. Existing asset sets include superseded REVIEW-ONLY files, unsigned installer and outstanding security/corresponding-source/native review. Do not publish or convert these to updater targets. Gen2 has development Windows artifacts and independent verified engine tests, not a release-qualified replacement.

Promotion gates for Gen2: exact integrated branch with P0 RTL/ASM regression, actual native import/export including file bytes and cancel/overwrite, offline clean install/uninstall and upgrade acceptance, project/settings preservation, accessibility and visual review, security/dependency/license inventory, Setup and Portable, tested signed Update Center stable and beta isolation, and independently verified public downloads. Test a real legacy-to-Gen2 migration on a disposable Windows VM using documented project/settings mapping, backup/restore and rollback; preserve old installations/data until migration succeeds. Do not auto-run Gen2 from Python's existing metadata-only update service; do not overwrite legacy app identifiers or publish a forced migration. Use opt-in parallel install until approved. Once qualified, update README and release instructions to make Gen2 the default, retain historical records and clearly mark legacy builds superseded. No need to wait for unrelated future chapter features.

## Owner clarification: switching channels

A Stable installation may explicitly choose the latest qualified Beta and a Beta installation may explicitly return to the latest qualified Stable, even if its version number is lower. Normal updates remain monotonic and channel-bound. The separate switch plan must display both installed and target versions, removed or experimental capabilities, downgrade status, project-format compatibility, possible loss of Beta-only features, backup/export and rollback instructions; require explicit confirmation. Unknown compatibility blocks replacement until backup and a verified migration/parallel-install path exist. Never use an unsigned package, disable updater verification or silently downgrade. Installed channel changes only after successful installation and startup, not when selecting a feed. The Rust switch plan is a policy-only first step; actual verified downgrade installation remains a separate gate.

## Guarded native integration - merged to develop/nextgen-v2 (PR #403)

PR #403 merged at `e53bd07c199e2d43678de5ebaf1155a8f991be1d`. All seven exact-head workflows passed, including the Windows NSIS package, native installed smoke and uninstall. The preview artifact is `gen2-0.2.0-windows-x64-setup-experiment` (run 47612203994, artifact 15972796051); it is not a public release. The accompanying Windows x64 inventory contains 189 Rust packages and 336 license texts, no missing license texts, and five slash-separated legacy declarations that still require manual interpretation. This is dependency evidence, not legal clearance.

## Guarded native integration

The former native updater module, bilingual UI and tests are reconciled on the current forward source with the existing save/export IPC preserved. The package qualification gate is explicitly closed even if a public key is configured; it must not be opened by an environment variable or a generic Windows architecture check. Native and browser tests cover disabled behavior, bounded manifest/installer validation, and cancellation state. The new dependency graph requires independent license and security review. No automatic checks, live feed, signing trust, or completed real update are claimed. This work is deliberately independent of the unsigned Beta packaging candidate.

## Opt-in automatic notification - integrated to develop/nextgen-v2 (PR #403)

Eight deterministic scheduler tests and the React workbench checks passed on the merged integration. The scheduler remains inactive in shipped packages until the native status reports a fully qualified installed package and automatic checks are explicitly enabled by a reviewed release configuration.

## Opt-in automatic notifications

The frontend preference defaults to off and persists locally. A native-only scheduler waits 15 seconds after startup/dialogs, checks at six-hour intervals, skips hidden windows, deduplicates notifications by channel and version and never calls installation. It discards stale asynchronous results after cancellation. Manual check and explicit install confirmation remain separate. The native status must report all readiness flags, including automatic_checks_enabled and package_qualified; both are deliberately false in the guarded integration, so this code cannot enable network activity in a production build yet. Unit tests use fake scheduling and IPC, not live release feeds. A signed native end-to-end rollout remains blocked on package qualification and signing.
