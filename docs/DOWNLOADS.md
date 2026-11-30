# Verified downloads

Updated 30 November 2026. Authoritative current evidence ledger and durable download entry point. Bookmark this page, not an expiring artifact URL.

**Long-term distribution:** [GitHub Releases](https://github.com/mohammadrezamie/mano-studio/releases) will hold versioned Setup/Portable assets after all applicable release gates pass. No public binary release is currently approved. Actions review packages are retained for a limited period; do not imply anonymous or permanent availability.

If an artifact is no longer available, use the exact tested source archives: [Stable source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/192d09f1b930ecfd2ad2f20e14f224f201f6d204.zip), [Beta source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/218470aee93ed6588039c1ff461eee8609a3c2fb.zip). These are source code, not installers. [Source setup](../README.md#run-from-source). Track durable binary availability in [#181](https://github.com/mohammadrezamie/mano-studio/issues/181).

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Stable 1.0.1** (recommended review build) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46436464827/artifacts/15388475795) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46436464827/artifacts/15387163521) | [2,180 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46436464827) |
| **Beta 1.1.0-beta.2** | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46436608134/artifacts/15387184066) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46436608134/artifacts/15387851619) | [2,772 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46436608134) |

1. Sign in to GitHub, click the Setup link (or open the corresponding successful Actions run and choose its Setup artifact). [Official GitHub download instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).
2. Extract the outer ZIP. Verify the included checksums/manifest. Setup contains the installer EXE; Portable contains an application ZIP, which must be extracted completely before launching ManoStudio.exe.
3. Use a suitable Windows x64 test system. No separate Python/Qt installation required. Windows 10/11 x64 targets; no verified 32-bit/ARM64/Linux/macOS/mobile packages.
4. [Run the reproducible examples](INSTRUCTOR_REVIEW.md); report reproducible issues with version, OS, DPI, language and steps.

**Unsigned review artifacts**, not official releases. Security, redistribution and physical/native acceptance are unresolved. Do not bypass Windows security protections. GitHub reports expiry on 28 February 2027; anonymous downloading is not guaranteed.

| Channel | Exact tested candidate source | Merged revision | Full tests per OS | Targeted RTL per OS |
|---|---|---|---:|---:|
| Stable | `192d09f1b930ecfd2ad2f20e14f224f201f6d204` | `c965a65ad6b864801385a5bc31f24a0721e4e25f` | 2,180 | 359 |
| Beta | `218470aee93ed6588039c1ff461eee8609a3c2fb` | `937d44afbab605fe81b94d8c8304cfe47dc6a6a1` | 2,772 | 359 |

| Outer artifact ZIP | SHA-256 |
|---|---|
| Stable Setup | `bcecfba78933c8bf352a39100ab7ce24c160c999590c0b71d02f36519fb87091` |
| Stable Portable | `37c49e4984a43822be723bf2c1823c5c3cd3a6d939563c1325684a1bbda33d92` |
| Beta Setup | `d4fae8a16219d4a033d85210e51b7f84e85bf2e14f9965a2599d887b1740b9ac` |
| Beta Portable | `f434704bc86cb35700a1daf145db6b61c80d71daef0f75c0fae26a43af83d6fe` |

Outer digests are from GitHub artifact metadata; inner executable and archive hashes are provided inside the candidate. Both packages passed hosted Windows packaging, installation, execution and uninstall, and include the Persian-commented root converter blob `4385d91461f80ba2d283545a45d45291d6b2f5b3`. Stable #185 and Beta #186 merged after successful exact PR-head runs. Both include corrected faculty rank and student team, guarded conversion failures and full textbook file GUI tests. These are exact PR-source packages; earlier merged-source evidence is historical. Retention is now 90 days, not permanent. [Release blocker #149](https://github.com/mohammadrezamie/mano-studio/issues/149).

Maintain this ledger and README together after verifying exact source, successful jobs, artifact existence/expiry and hashes. Do not substitute pending builds. Earlier handoff records are historical.
