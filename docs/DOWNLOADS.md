# Verified downloads

Updated 15 December 2026. Authoritative current evidence ledger and durable download entry point. Bookmark this page, not an expiring artifact URL.

[Code signing policy](WINDOWS_CODE_SIGNING.md) — current unsigned manual downloads, free-provider preflight and Update Center trust requirements.

[Mano Studio Privacy Policy](../PRIVACY.md) · [Microsoft WebView2 runtime notice](WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md) — distinguish local app data from Microsoft runtime data and the two publishers’ responsibilities.

**Release catalogue monitoring:** the existing read-only [availability workflow](../.github/workflows/review-download-availability.yml) now checks anonymous visibility of the full public release catalogue, independent newest approved Stable/Beta identities (numeric version ordering), exact Stable Latest identity, pinned tag/tree/asset metadata, and the visible current download tables in both README and this ledger. Each current row must match its channel label, Setup button and release page or supporting files; a correct link elsewhere does not excuse a stale recommendation. It fails on an untracked public release, disappeared release, duplicate identity, malformed catalogue or channel drift. The workflow does not download all binaries, certify signatures, publish, mutate releases or activate Update Center. Before any new official release, prepare the corresponding approved ledger/pin changes and both channel recommendations; reconcile the publication/readback record immediately after public promotion. A scheduled check during that controlled transition may flag the not-yet-reconciled release; investigate rather than suppress. Future non-version feed releases require a separately reviewed, explicitly enumerated feed inventory before publication; do not make a blanket exception. Manual unsigned publication and signed automatic installation remain separate.

**Subsequent manual publications.** The original five public releases and their existing approval/readback records remain the historical baseline. The [extension ledger](release-evidence/subsequent-manual-publications.json) records the successfully published Beta 4. For a genuinely published, independently read-back full offline unsigned manual Setup, add one record only after owner authorization and the separate qualified publisher/readback process. This does not publish or approve anything. Preserve prior records; append in per-channel monotonic version order with the previous tag, exact release ID, tag and checkout commits/tree, publication run and readback job IDs, owner issue-comment reference, exact asset byte counts and SHA-256 digests, and explicit full-offline/manual-only flags. The existing monitor derives the newest recommended release separately for each channel from this chain; update the visible README and download ledger tables and exact provenance row in the same reviewed change, preserving historical links. The monitor rejects malformed/duplicate JSON, disconnected or older releases, wrong asset inventory, too-small Setup and automatic-install claims. A digest or size check is not independent proof of bundled runtime, legal authorization, signer identity or actual installation; the referenced evidence must be separately reviewed. Signed packages/feeds require a distinct contract. The extension records are reviewed as append-only; the current checker validates the chain, not Git history immutability.

**No GitHub account or desktop installer needed for RTL-to-Assembly review:** Use Python 3 and the public examples in the [Quick review](INSTRUCTOR_REVIEW.md). This exercises the standalone converter, not the Windows desktop app.

## Current full offline releases — Stable 1.0.1 and Beta 4

Published under separate owner instructions: [Stable 1.0.1](https://github.com/mohammadrezamie/mano-studio/issues/719#issuecomment-7682164681) and [Beta 4](https://github.com/mohammadrezamie/mano-studio/issues/719#issuecomment-7716985111). Both Setup files contain the bundled Microsoft WebView2 Evergreen Standalone Installer, designed to skip a suitable existing runtime or install the bundled prerequisite locally after user consent. The retained package bytes, embedded runtime/application/notice/MPL source and exact source tree were independently audited. Publication and byte readback succeeded for [Stable](https://github.com/mohammadrezamie/mano-studio/actions/runs/49176363746) and [Beta 4](https://github.com/mohammadrezamie/mano-studio/actions/runs/49416229770). Windows x64 only, unsigned manual downloads; no new Portable or automatic installation. Actual disconnected clean installation and launch, runtime-present skip, upgrade, coexistence, rollback and complete settings/data preservation of these exact corrected packages are not verified; back up files/settings and save open work before upgrading. Keep Windows protections enabled.

| Channel | Setup | Checksums and qualification |
|---|---|---|
| [Stable 1.0.1](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.1) | [Download EXE (305 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/ManoStudio-Setup-v1.0.1-x64.exe) | [SHA-256](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/ManoStudio-Setup-v1.0.1-x64.exe.sha256) · [Qualification](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/qualification.json) · [Agreement](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/Evergreen-Agreement.txt) · [MPL source](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.1/option-ext-0.2.0.crate) |
| [Beta 1.1.0-beta.4](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.4) | [Download EXE (305 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.4/ManoStudio-Setup-v1.1.0-beta.4-x64.exe) | [SHA-256](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.4/ManoStudio-Setup-v1.1.0-beta.4-x64.exe.sha256) · [Qualification](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.4/qualification.json) · [Agreement](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.4/Evergreen-Agreement.txt) · [MPL source](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.4/option-ext-0.2.0.crate) |

| Version | Setup bytes | SHA-256 |
|---|---:|---|
| 1.0.1 | 305004303 | `7daf9047c4d1bf1861a380781b9f5d1308962ce965c3a440dfd837523ef09ce9` |
| 1.1.0-beta.4 | 305203816 | `adb922572892be338f861db2e9078d94e72d7f59ae3732eda787c05c6e08a50e` |

Stable 1.0.1 is GitHub Latest; Beta 4 is the current prerelease. Historical releases remain immutable.

## Historical full offline Beta 3

[Release](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.3) · [Setup](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.3/ManoStudio-Setup-v1.1.0-beta.3-x64.exe) · [Qualification](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.3/qualification.json). Setup: 305075605 bytes, SHA-256 `9534bbe316ff038c420cce01063ce12be42507b327eda21a2cadf144abda26ac`.

## Historical public Stable — v1.0.0

Published 5 December 2026 at 21:11 UTC. [Official Releases](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0) is the primary distribution channel.

| Stable release | Platform | Setup | Portable |
|---|---|---|---|
| **[v1.0.0](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0)** | Windows x64 | [Download EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe) | [Download ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip) |

Setup includes the offline Microsoft WebView2 Evergreen installer and reuses an existing runtime. Portable requires an installed WebView2 runtime. Both packages are unsigned; verify their SHA-256 checksums and do not disable Windows protections. Keep existing Gen 1 installations and original documents; automatic migration is not qualified. No GitHub sign-in is required for public Release assets. Hosted installation and launch passed; a separate clean disconnected-machine test was not performed.

| Asset | SHA-256 |
|---|---|
| Setup | `9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0` |
| Portable | `bd8d3a967f1c6659d214cbf832331370390b79073f32f7e38ea105586bb5b3fc` |

[Setup checksum](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe.sha256) · [Portable checksum](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip.sha256) · [Exact qualification](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/qualification.json) · [Source tag](https://github.com/mohammadrezamie/mano-studio/tree/v1.0.0) · [Publication workflow](https://github.com/mohammadrezamie/mano-studio/actions/runs/47569664793).

The five exact Stable candidate workflows passed. Stable v1.0.0 was GitHub Latest at that historical checkpoint. The source and binary readback below distinguishes the Stable release from the separate Beta.

## Published Beta prerelease — v1.1.0-beta.2 (packaging deviation; historical link)

**Owner correction:** this compact Setup does not meet the required fully offline installation contract. The runtime-required route is retired for new releases. Retain the historical bytes and hashes without recommending them as the self-contained installer. The corrected full offline Beta 3 Setup is historical; Beta 4 is the current full offline prerelease.

Published 13 December 2026 at 18:00 UTC (release ID 480666313; [publication run](https://github.com/mohammadrezamie/mano-studio/actions/runs/49143970463)). Separate Beta channel; Stable 1.0.0 was Latest at that publication.

| Beta release | Platform | Setup | Portable |
|---|---|---|---|
| **[v1.1.0-beta.2](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.2)** | Windows x64 | [Download EXE (5.75 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/ManoStudio-Setup-v1.1.0-beta.2-x64.exe) | [Download ZIP (8.06 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/ManoStudio-v1.1.0-beta.2-Windows-x64.zip) |

Both packages require the Microsoft Edge WebView2 Evergreen Runtime already installed. Neither includes, downloads, installs or updates it. Obtain the runtime directly from [Microsoft](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) if needed. Unsigned manual downloads; verify SHA-256 and keep Windows protections enabled. Save open work and back up documents/settings before upgrade. Extract the entire Portable archive. No automatic install, full settings/unsaved-draft preservation or missing-runtime/disconnected bootstrap claim.

| Asset | SHA-256 |
|---|---|
| Setup | `921e06ae849777d747877dc1aff3291112d7f33f21e5727bb1ca11f8d2544bf5` |
| Portable | `c09cef495ed804b8fe20178655be9517115aa5f591972d7184ebf737d0641b6b` |

[Setup checksum](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/ManoStudio-Setup-v1.1.0-beta.2-x64.exe.sha256) · [Portable checksum](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/ManoStudio-v1.1.0-beta.2-Windows-x64.zip.sha256) · [Qualification](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/qualification.json) · [MPL source](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.2/option-ext-0.2.0.crate).

[Final hosted Windows candidate](https://github.com/mohammadrezamie/mano-studio/actions/runs/49142887989) passed clean install, native smoke, in-place upgrade, manual rollback, Stable coexistence, external synthetic document preservation, uninstall, and actual Portable launch. [Independent archive audit](https://github.com/mohammadrezamie/mano-studio/actions/runs/49143532271) verified all six asset hashes, exact source and notice inventory, SDK notices and MPL corresponding source. [Exact public promotion](https://github.com/mohammadrezamie/mano-studio/actions/runs/49143970463) passed. This is the compact system-runtime route, not the bundled-runtime offline installer.

## Historical public Beta prerelease — v1.1.0-beta.1

Published 6 December 2026 at 05:32 UTC (release ID 470929760; [publication run](https://github.com/mohammadrezamie/mano-studio/actions/runs/47613499627)). This is a separate **Beta prerelease**, not Stable. Public Stable 1.0.0 was GitHub Latest at that publication. [Official Beta release](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.1).

| Beta release | Platform | Setup | Portable |
|---|---|---|---|
| **[v1.1.0-beta.1](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.1)** | Windows x64 | [Download EXE (304 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe) | [Download ZIP (7 MB)](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-v1.1.0-beta.1-Windows-x64.zip) |

Setup bundles the Microsoft WebView2 Evergreen Standalone Installer and reuses an existing runtime. A clean VM with no WebView2 runtime and a separate disconnected bootstrap test were not performed. Portable requires an installed system WebView2 runtime. Both packages are unsigned manual downloads. Do not bypass SmartScreen or other Windows security controls. No automatic update checks or installation are enabled. Gen 1 migration and complete per-channel settings/data isolation are not qualified; retain backups and original files. Windows x64 only.

| Asset | SHA-256 |
|---|---|
| Setup | `51868cc991b0063ffb6b376b386e2b28da8c73df5c3d124339f31777c3d2abfa` |
| Portable | `37a5b041d49c9173d9cc0733ac2748bb62fbf7749cd272feb79eeb6155a41647` |

[Setup checksum](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe.sha256) · [Portable checksum](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-v1.1.0-beta.1-Windows-x64.zip.sha256) · [Qualification](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/qualification.json) · [Corresponding MPL-2.0 source](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/option-ext-0.2.0.crate).

The exact release candidate, cross-engine parity and regression workflows passed ([candidate build](https://github.com/mohammadrezamie/mano-studio/actions/runs/47603913598), [RTL parity](https://github.com/mohammadrezamie/mano-studio/actions/runs/47603913486), [candidate tests](https://github.com/mohammadrezamie/mano-studio/actions/runs/47603913488)). The general suite passed 1,752 tests plus 17 subtests on both Windows and Ubuntu ([verification](https://github.com/mohammadrezamie/mano-studio/actions/runs/47612117703)). Exact hosted Stable/Beta coexistence and Beta uninstall preserving Stable passed ([evidence](https://github.com/mohammadrezamie/mano-studio/actions/runs/47612117685)). The Portable manifest contains 265 files and 263 third-party notice files. Exact source commit: `8a86b582cfe40aa9c5ad4f96856a85c90acdcd95`; tree: `3d587fe0daa54f82af422cb1aad49722ec01fdda`.

## Public release source and integrity readback

| Public release | GitHub tag commit | Exact packaged checkout | Source tree shared by both |
|---|---|---|---|
| `v1.0.0` | `cf1e21e068610d1d8c5369d2be50d31cd57c9ed6` | `a9261f65102a17196694a62fc74c79c77cc6f7b0` | `1c5dea3bc55d0667bbe1ca4f64bee904e715cae7` |
| `v1.1.0-beta.1` | `b0a96d2f42350e1555efee4bbfb2f32abde61e3e` | `8a86b582cfe40aa9c5ad4f96856a85c90acdcd95` | `3d587fe0daa54f82af422cb1aad49722ec01fdda` |
| `v1.1.0-beta.2` | `ed8e2752e3795ece254f13d7ff075404ea9ec755` | `d4dde09205a9e6dd8f7a0c52aa32e425d7dfb3d9` | `4b95dc9184072e8eda75de9a4e059e3e5fe31c1a` |
| `v1.0.1` | `a8af1d7f35e7b6e72d465f4ec8409deb963b4e1d` | `0bdb0bd85ae2752471b370e8ae2a3ed1d5485023` | `b5446826d69a8bceab8e0a0aa8e5546cfb02ed63` |
| `v1.1.0-beta.3` | `65da62566e5b12f92a25997e4c4e2db279dc509f` | `d4194a57430b4e63c996cc9534b53cb5ae5cf947` | `23d7d7c08138f23a3b3073b60a1e12bc209cc3b8` |
| `v1.1.0-beta.4` | `8e07b9eaf2b44eb99c1013739e120d8932dcb827` | `e062986382179ef127d6c5045c7ae8f291847a0e` | `9abfe38f6b788effe2a082c00683978dde2b5964` |

The tag and qualification checkout are distinct commits for each channel but have identical source trees. On 13 December 2026, the Stable 1.0.0 and historical Beta 1 Setup executables and Portable archives downloaded without GitHub sign-in. Beta 2 was independently read back through the successful publication workflow above. Their complete sizes and SHA-256 digests matched GitHub release metadata and the companion checksum files; both archives passed ZIP integrity checks. The qualification JSONs matched their published digests and recorded checkouts. These checks do not prove a new Windows installation, publisher signature, or offline bootstrap.

**Security maintenance:** the public Stable and Beta 1 packages still use the published locks referenced by [#659](https://github.com/mohammadrezamie/mano-studio/issues/659). The security-remediated Stable 1.0.1 and Beta 4 full offline packages are current. Beta 2 remains historical. Follow the [README notice](../README.md#download) and avoid opening untrusted project or source files while replacement packages are being qualified. Successful download verification does not resolve that maintenance item.

## Historical Python/Qt review packages

The two obsolete, never-published Python release drafts were deleted on 5 December 2026 after the owner authorized retirement. The public Gen 2 release was verified unchanged. The remaining links below refer only to temporary Actions review artifacts, not those deleted release drafts. See [retirement evidence](https://github.com/mohammadrezamie/mano-studio/actions/runs/47572247297) and [archived inventory](archive/legacy-release-retirement.json).

Actions artifacts below remain available only for historical review; they are not the current public Stable download.

If an artifact is no longer available, use the exact tested source archives: [Stable source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/c965a65ad6b864801385a5bc31f24a0721e4e25f.zip), [Beta source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/937d44afbab605fe81b94d8c8304cfe47dc6a6a1.zip). These are source code, not installers. [Historical source setup](https://github.com/mohammadrezamie/mano-studio/tree/archive/gen1-python-qt#run-from-source). Track durable binary availability in [#181](https://github.com/mohammadrezamie/mano-studio/issues/181).

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Gen 1 Stable-track 1.0.1** (review only) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703/artifacts/15389278627) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703/artifacts/15388824904) | [2,180 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703) |
| **Gen 1 Beta-track 1.1.0-beta.2** (review only) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714/artifacts/15389338912) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714/artifacts/15389686830) | [2,772 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714) |

1. Sign in to GitHub, click the Setup link (or open the corresponding successful Actions run and choose its Setup artifact). [Official GitHub download instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).
2. Extract the outer ZIP. Verify the included checksums/manifest. Setup contains the installer EXE; Portable contains an application ZIP, which must be extracted completely before launching ManoStudio.exe.
3. Use a suitable Windows x64 test system. No separate Python/Qt installation required. Windows 10/11 x64 targets; no verified 32-bit/ARM64/Linux/macOS/mobile packages.
4. [Run the reproducible examples](INSTRUCTOR_REVIEW.md); report reproducible issues with version, OS, DPI, language and steps.

**Unsigned review artifacts**, not official releases. Security, redistribution and physical/native acceptance are unresolved. Do not bypass Windows security protections. GitHub reports expiry on 28 February 2027; anonymous downloading is not guaranteed.

| Channel | Exact tested candidate source | Merged revision | Full tests per OS | Targeted RTL per OS |
|---|---|---|---:|---:|
| Stable | `c965a65ad6b864801385a5bc31f24a0721e4e25f` | `c965a65ad6b864801385a5bc31f24a0721e4e25f` | 2,180 | 359 |
| Beta | `937d44afbab605fe81b94d8c8304cfe47dc6a6a1` | `937d44afbab605fe81b94d8c8304cfe47dc6a6a1` | 2,772 | 359 |

| Outer artifact ZIP | SHA-256 |
|---|---|
| Stable Setup | `5f8d1a10da5e74de4ebf19cb69d427e3be97682d8045797f7a59cd9cd3249725` |
| Stable Portable | `3793319364a1b78fe7c07bca3357b303be9eab12858e40a6d1f9cdd293a4e52d` |
| Beta Setup | `03fe48748925792150c9d70a658e160eb8604188c01c4df7d8ebf8e5df5dd76d` |
| Beta Portable | `f2007ad64541671a901c12c4e16533d54815549e4635f1c0928229006660ada0` |

Outer digests are from GitHub artifact metadata; inner executable and archive hashes are provided inside the candidate. Both packages passed hosted Windows packaging, installation, execution and uninstall, and include the Persian-commented root converter blob `4385d91461f80ba2d283545a45d45291d6b2f5b3`. Stable #185 and Beta #186 merged after successful exact PR-head runs. Both include corrected faculty rank and student team, guarded conversion failures and full textbook file GUI tests. These are the successful exact merged-source packages; previous PR-source packages remain historical. Retention is now 90 days, not permanent. [Release blocker #149](https://github.com/mohammadrezamie/mano-studio/issues/149).

## Generation 2 engineering previews

These Windows x64 packages are unsigned engineering previews, not Stable or Beta releases. The automated download check monitors current and historical public Stable and Beta Release assets and tags, not these historical review artifacts or expiring previews. GitHub sign-in is required for Actions artifacts. Keep the Qt review installation and original project files; do not treat a preview as an upgrade. See [the Gen 2 source build guide](https://github.com/mohammadrezamie/mano-studio/blob/5cf58138985c67cdff951bf87e1a29ee1b5208e0/nextgen/desktop/README.md) if the artifact expires. Source archives are not installers.

### Current integrated candidate — 5 December 2026 (historical preview)

| Item | Verified evidence |
|---|---|
| Setup | [Artifact 15935495069](https://github.com/mohammadrezamie/mano-studio/actions/runs/47524339094/artifacts/15935495069) |
| Setup outer ZIP SHA-256 | `ef805303a97d423ba8f3b08b764906d13659d866549cda4ec250a5b1cd10f7b8` |
| Setup expiry (UTC) | 8 December 2026, 13:35:36 |
| Setup executable SHA-256 | `e5afaef5652eabf6477a3218556ac4daceac78525bd2650a91ed4bc5140e5fb8` |
| Installed executable SHA-256 | `9cbbe420f4821dd1216a647ce158c90b0de3be5510b13f00f7d2fc056ed60ae7` |
| Portable | [Artifact 15935016837](https://github.com/mohammadrezamie/mano-studio/actions/runs/47524339138/artifacts/15935016837) |
| Exact source | [`389bcb4`](https://github.com/mohammadrezamie/mano-studio/commit/389bcb41a89076433026f904a2e96bd77ffa9514) · [Source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/389bcb41a89076433026f904a2e96bd77ffa9514.zip) |
| Source tree | `0bb505a003b43c32c17fa365ae6854bfa3fa014f` |
| Portable outer ZIP SHA-256 | `5677cd0944147e5db2824d0580834364f662e50bc24a5cf6824ac3eae52be2e9` |
| Portable expiry (UTC) | 8 December 2026, 13:23:58 |
| Portable extracted executable SHA-256 | `e463a7562221e97a31a7a4499dec91bda0d92e73d4e60f1a21b1ed609d7a891d` |
| Desktop evidence | [13 RTL cases and clear cancellation/confirmation passed](https://github.com/mohammadrezamie/mano-studio/actions/runs/47525010543), report 15934992052 |
| Real native Save As | [Both installed and Portable jobs passed](https://github.com/mohammadrezamie/mano-studio/actions/runs/47553956876), reports 15946089600 and 15947022133 |

The [independent comparison](https://github.com/mohammadrezamie/mano-studio/actions/runs/47524339142) reports 73,953 correct Rust outcomes, 57,557 correct outcomes for each pinned Python baseline, 16,396 gains, zero regressions and zero unsafe Rust outcomes in this corpus. This does not establish universal RTL correctness, full feature equivalence or measured desktop performance. All six candidate workflows and both hosted normal-launch Save As reviews passed for the exact matching pair above. Disconnected standard-user acceptance, applicable migration/recovery and redistribution/publisher review remain outstanding. The latest candidate is not an official release. The earlier Setup below is a separate historical preview, not the matching installer.

### Earlier landed Setup preview

| Preview | Exact source | Windows Setup ZIP | Artifact expiry (UTC) | Verification |
|---|---|---|---|---|
| Gen 2 0.2.0 with updated editor dependency | [`b5047c14`](https://github.com/mohammadrezamie/mano-studio/commit/b5047c14ef2dc32d86c459a6b151c39b424e1906) · [Source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/b5047c14ef2dc32d86c459a6b151c39b424e1906.zip) | [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/47498353942/artifacts/15924241737) | 8 December 2026, 08:35:58 | [Hosted Windows install, WebView smoke and uninstall](https://github.com/mohammadrezamie/mano-studio/actions/runs/47498353942) · [Workbench browser checks](https://github.com/mohammadrezamie/mano-studio/actions/runs/47498353949) |

| Outer artifact ZIP | SHA-256 |
|---|---|
| Gen 2 Setup with updated editor dependency | `6bd97ad9e913d2c9ade3b39e65fb1100f79655359e89bb766aeb70e3c08005e4` |

The downloaded ZIP contains a Setup EXE with SHA-256 `d45fad5d34eeeb6ba7d8aa02818b3720e32f7332567ea6ee50e87c09f1329cd6`. Compare that value against the extracted file, not the ZIP. Both checksums identify these specific files; they are not publisher signatures.

The earlier Setup in this table is the landed Gen 2 package at `b5047c14`, not the current Portable candidate or a review PR installer. It includes the editor dependency update in [#347](https://github.com/mohammadrezamie/mano-studio/pull/347). This is not full format migration. Native Save As and verified upgrades are not included. Hosted checks do not substitute for clean offline Windows acceptance, publisher verification or redistribution review. The [release policy](RELEASE_POLICY.md) and [quality transition issue](https://github.com/mohammadrezamie/mano-studio/issues/246) track those gates. Earlier preview links are historical and may be expired; use repository history for their records.

Maintain this ledger and README together after verifying exact source, successful jobs, artifact existence/expiry and hashes. Do not substitute pending builds. Earlier handoff records are historical.
