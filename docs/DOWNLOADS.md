# Verified downloads

Updated 3 December 2026. Authoritative current evidence ledger and durable download entry point. Bookmark this page, not an expiring artifact URL.

**No GitHub account or desktop installer needed for RTL-to-Assembly review:** Use Python 3 and the public examples in the [Quick review](INSTRUCTOR_REVIEW.md). This exercises the standalone converter, not the Windows desktop app.

**Long-term distribution:** [GitHub Releases](https://github.com/mohammadrezamie/mano-studio/releases) will hold versioned Setup/Portable assets after all applicable release gates pass. No public binary release is currently approved. Actions review packages are retained for a limited period; do not imply anonymous or permanent availability.

If an artifact is no longer available, use the exact tested source archives: [Stable source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/c965a65ad6b864801385a5bc31f24a0721e4e25f.zip), [Beta source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/937d44afbab605fe81b94d8c8304cfe47dc6a6a1.zip). These are source code, not installers. [Source setup](../README.md#run-from-source). Track durable binary availability in [#181](https://github.com/mohammadrezamie/mano-studio/issues/181).

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Stable 1.0.1** (recommended review build) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703/artifacts/15389278627) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703/artifacts/15388824904) | [2,180 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440659703) |
| **Beta 1.1.0-beta.2** | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714/artifacts/15389338912) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714/artifacts/15389686830) | [2,772 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46440686714) |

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

These Windows x64 packages are unsigned engineering previews, not Stable or Beta releases. The automated four-link review check monitors the Stable and Beta downloads above, not the expiring previews in this section. GitHub sign-in is required for Actions artifacts. Keep the Qt review installation and original project files; do not treat a preview as an upgrade. See [the Gen 2 source build guide](https://github.com/mohammadrezamie/mano-studio/blob/5cf58138985c67cdff951bf87e1a29ee1b5208e0/nextgen/desktop/README.md) if the artifact expires. Source archives are not installers.

| Preview | Exact source | Windows Setup ZIP | Artifact expiry (UTC) | Verification |
|---|---|---|---|---|
| Gen 2 0.2.0 with Qt Beta import, RTL example search and Chapter 3 keyboard fixes | [52e9ae47](https://github.com/mohammadrezamie/mano-studio/commit/52e9ae47e47bfc719572d8b94acd84c66921583a) · [Source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/52e9ae47e47bfc719572d8b94acd84c66921583a.zip) | [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/47118748986/artifacts/15730096714) | 6 December 2026, 13:59:49 | [Windows install, WebView smoke and uninstall](https://github.com/mohammadrezamie/mano-studio/actions/runs/47118748986) · [Workbench browser checks](https://github.com/mohammadrezamie/mano-studio/actions/runs/47118748740) |
| Gen 2 0.2.0 after the editor, Academy and CPU updates | [5cf58138](https://github.com/mohammadrezamie/mano-studio/commit/5cf58138985c67cdff951bf87e1a29ee1b5208e0) · [Source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/5cf58138985c67cdff951bf87e1a29ee1b5208e0.zip) | [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/47089149915/artifacts/15712265301) | 6 December 2026, 11:00:45 | [Windows NSIS, installed WebView smoke and uninstall](https://github.com/mohammadrezamie/mano-studio/actions/runs/47089149915) · [Workbench browser checks](https://github.com/mohammadrezamie/mano-studio/actions/runs/47089150322) |
| Earlier integrated Gen 2 0.2.0 | [6c1b7b2](https://github.com/mohammadrezamie/mano-studio/commit/6c1b7b292ed9c609a231dc943cc4ec7892e62db0) · [Source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/6c1b7b292ed9c609a231dc943cc4ec7892e62db0.zip) | [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46959535532/artifacts/15647258661) | 5 December 2026, 20:18:57 | [Windows NSIS, installed WebView smoke and uninstall](https://github.com/mohammadrezamie/mano-studio/actions/runs/46959535532) · [Rust core, Windows and Ubuntu](https://github.com/mohammadrezamie/mano-studio/actions/runs/46959535581) |
| Earlier Gen 2 0.2.0 (retained for review) | [d99c70f](https://github.com/mohammadrezamie/mano-studio/commit/d99c70f01cfa535657d6e209caeac7082aaa363d) · [Source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/d99c70f01cfa535657d6e209caeac7082aaa363d.zip) | [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/46648856897/artifacts/15489867311) | 1 March 2027, 12:42:43 | [Hosted Windows package and smoke](https://github.com/mohammadrezamie/mano-studio/actions/runs/46648856897); the functionality differs from the integrated preview |

| Outer artifact ZIP | SHA-256 |
|---|---|
| Gen 2 Setup with Qt Beta import, RTL example search and Chapter 3 keyboard fixes | `b706a266db83187251136bca4714cdb3a7b7b9451f0441230d3a887e78881f4d` |
| Gen 2 Setup after the editor, Academy and CPU updates | `eac6ef0123963ef74c0525cb68a0fa0ef0c2b3a18a851319c014f108f41a4ef4` |
| Earlier integrated Gen 2 Setup | `7ba1c6f11af0da16b90c4e67642252995b66e45b685e9a66f2f07aa725fc7983` |
| Earlier Gen 2 Setup | `716549768d61733c7209cc2f285c2abf6c1550c5cd4f222af9115661a961f5f0` |

The newest listed preview is the landed Gen 2 package at `52e9ae47`, not a review PR installer. It includes import for supported Qt Beta projects, notation-aware RTL example search and Chapter 3 keyboard assessment navigation. This is not full format migration. Native Save As, signed in-app installation and independent upgrade acceptance are not included. Hosted checks do not substitute for interactive Windows, package-provenance, dependency or license acceptance. The [release policy](RELEASE_POLICY.md) and [quality transition issue](https://github.com/mohammadrezamie/mano-studio/issues/246) track those gates.

Maintain this ledger and README together after verifying exact source, successful jobs, artifact existence/expiry and hashes. Do not substitute pending builds. Earlier handoff records are historical.
