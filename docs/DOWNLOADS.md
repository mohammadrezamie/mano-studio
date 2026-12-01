# Verified downloads

Updated 1 December 2026. Authoritative current evidence ledger and durable download entry point. Bookmark this page, not an expiring artifact URL.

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

Maintain this ledger and README together after verifying exact source, successful jobs, artifact existence/expiry and hashes. Do not substitute pending builds. Earlier handoff records are historical.
