# Gen 2 Update Center and generation transition
Owner reaffirmed 2026-12-01. The implementation is being integrated incrementally; passing policy/UI tests does not by itself qualify a public updater release.

## Current native implementation slice — 2 December 2026

Branch: `feat/gen2-native-updater`.

- Pinned the official Tauri v2 updater plugin to `2.14.1`; Tauri remains pinned to `2.13.0`.
- Registered the plugin in the native Rust desktop process. The public verification key is injected at compile time from `TAURI_UPDATER_PUBLIC_KEY`; no key is committed. A missing key disables checks before any network request.
- Set `requireSignedVersion: true` and `allowDowngrades: false`. Release builds must embed the owner-approved Minisign public key. The preview config does not enable updater artifact generation until signing material and release workflow are provisioned.
- Added native commands for status, channel-bound check, explicit install and cancellation. The first supported target is installed Windows x64 NSIS only. `MANO_RELEASE_CHANNEL` is a compile-time value (`stable` or `beta`); unspecified builds are `preview`.
- The Rust preflight checks generation, channel, prerelease/draft state, semantic version, release tag, exact official GitHub asset URL, NSIS target, SHA-256 format and declared size. Channel switching is deliberately rejected until backup, compatibility and rollback are implemented.
- Downloads are performed by the native process only. HTTPS redirects are restricted to GitHub release hosts, redirect count and time are bounded, package size is capped at 250 MiB, declared and actual lengths must match, and SHA-256 is checked. The official Tauri updater then verifies the Minisign artifact signature and signed version again before installation.
- The updater's own manifest-fetch client is also forced to HTTPS and restricted to the same explicit GitHub release-host allowlist with a five-redirect maximum; the manifest's `version` must exactly equal the updater-selected version before tag/asset validation.
- Added a bilingual Update Center with manual checks, notes, digest, progress and explicit install confirmation. Automatic checks remain off. Browser preview displays a disabled state and makes no network request.
- Added native manifest-validation tests and a browser test for the offline preview state. The exact branch CI is still required before treating this slice as integrated.

**Trust limitation to retain explicitly:** the Tauri release manifest is delivered over HTTPS and its identity fields are strictly bound to the exact version/tag/target/asset/digest; the installer itself is Minisign-signed and the signed version is enforced. The manifest JSON as a whole does not yet have a separate detached signature. If the release threat model requires a separately signed manifest envelope, add and verify that detached signature before public Stable/Beta rollout. Do not describe the JSON feed itself as cryptographically signed.

**Owner-controlled prerequisites:** provision the approved public key as the build variable `TAURI_UPDATER_PUBLIC_KEY`; provision `TAURI_SIGNING_PRIVATE_KEY` and optional `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` only as protected release secrets. Never paste private signing material into chat, source, logs or documentation. No key is fabricated or substituted. The public key is not secret, but its trust root must be owner-approved.

## User experience

A dedicated bilingual Update Center accessible from the application header, showing installed version, channel, package type, last successful check, offline/error/current/available states, release notes, size, progress, cancel/retry and a save-work confirmation before installation. Manual check is available on a configured production build. Optional automatic checks remain off by default; no network use by core tools, telemetry, credentials, background installation, or forced restart. Portable installation is handled separately (no automatic NSIS installation into a portable directory).

## Distribution and trust

Use the official Tauri v2 updater with maintained pinned versions, locked dependency graph and reviewed permissions. Keep release private keys in approved protected CI secrets and the public verification key embedded in installed builds. No generic frontend network or shell permissions. Native bounded requests only to official GitHub Releases endpoints and verified artifact redirects; reject arbitrary endpoints, paths, unsigned/old/wrong-generation/wrong-channel or mismatched assets. Release artifact generation and publication remain blocked until the owner-controlled signing key and protected release workflow are provisioned and tested. Windows publisher trust and native upgrade acceptance remain required by release policy.

Feed namespace: `gen2-v<version>` tags; Stable and Beta independent manifests and channel feeds. Stable is pinned to `https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-stable-feed/mano-gen2-stable.json`; Beta is pinned to `https://github.com/mohammadrezamie/mano-studio/releases/download/gen2-beta-feed/mano-gen2-beta.json`. Neither channel uses GitHub `latest`. Feed assets are published only after the matching channel's exact candidate gates pass. No draft assets are exposed as an update. See [GEN2_UPDATE_MANIFEST_SCHEMA.md](GEN2_UPDATE_MANIFEST_SCHEMA.md).

## Replacement of legacy Python generation

As of the audit, Python stable v1.0.0 (release 460598745) and beta v1.1.0-beta.1 (460607136) are review drafts with no published timestamp. Existing asset sets include superseded REVIEW-ONLY files, unsigned installer and outstanding security/corresponding-source/native review. Do not publish or convert these to updater targets. Gen2 has development Windows artifacts and independent verified engine tests, not a release-qualified replacement.

Promotion gates for Gen2: exact integrated branch with P0 RTL/ASM regression, actual native import/export including file bytes and cancel/overwrite, offline clean install/uninstall and upgrade acceptance, project/settings preservation, accessibility and visual review, security/dependency/license inventory, Setup and Portable, tested signed Update Center stable and beta isolation, and independently verified public downloads. Test a real legacy-to-Gen2 migration on a disposable Windows VM using documented project/settings mapping, backup/restore and rollback; preserve old installations/data until migration succeeds. Do not auto-run Gen2 from Python's existing metadata-only update service; do not overwrite legacy app identifiers or publish a forced migration. Use opt-in parallel install until approved. Once qualified, update README and release instructions to make Gen2 the default, retain historical records and clearly mark legacy builds superseded. No need to wait for unrelated future chapter features.

## Owner clarification: switching channels

A Stable installation may explicitly choose the latest qualified Beta and a Beta installation may explicitly return to the latest qualified Stable, even if its version number is lower. Normal updates remain monotonic and channel-bound. The separate switch plan must display both installed and target versions, removed or experimental capabilities, downgrade status, project-format compatibility, possible loss of Beta-only features, backup/export and rollback instructions; require explicit confirmation. Unknown compatibility blocks replacement until backup and a verified migration/parallel-install path exist. Never use an unsigned package, disable updater verification or silently downgrade. Installed channel changes only after successful installation and startup, not when selecting a feed. The Rust switch plan is a policy-only first step; actual verified downgrade installation remains a separate gate.
