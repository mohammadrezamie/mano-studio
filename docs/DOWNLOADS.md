# Verified downloads

Updated 30 November 2026. Authoritative current evidence ledger and durable download entry point. Bookmark this page, not an expiring artifact URL.

**Long-term distribution:** [GitHub Releases](https://github.com/mohammadrezamie/mano-studio/releases) will hold versioned Setup/Portable assets after all applicable release gates pass. No public binary release is currently approved. Actions review packages are retained for a limited period; do not imply anonymous or permanent availability.

If an artifact is no longer available, use the exact tested source archives: [Stable source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/c16965efbf907f9f66f98f5ba2b7081549a5dc57.zip), [Beta source ZIP](https://github.com/mohammadrezamie/mano-studio/archive/25248d4a619e08e492e7d268a545d86dc839b15c.zip). These are source code, not installers. [Source setup](../README.md#run-from-source). Track durable binary availability in [#181](https://github.com/mohammadrezamie/mano-studio/issues/181).

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Stable 1.0.1** (recommended review build) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874/artifacts/15382734093) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874/artifacts/15385152744) | [2,177 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874) |
| **Beta 1.1.0-beta.2** | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536/artifacts/15384233469) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536/artifacts/15382454504) | [2,769 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536) |

1. Sign in to GitHub, click the Setup link (or open the corresponding successful Actions run and choose its Setup artifact). [Official GitHub download instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).
2. Extract the outer ZIP. Verify the included checksums/manifest. Setup contains the installer EXE; Portable contains an application ZIP, which must be extracted completely before launching ManoStudio.exe.
3. Use a suitable Windows x64 test system. No separate Python/Qt installation required. Windows 10/11 x64 targets; no verified 32-bit/ARM64/Linux/macOS/mobile packages.
4. [Run the reproducible examples](INSTRUCTOR_REVIEW.md); report reproducible issues with version, OS, DPI, language and steps.

**Unsigned review artifacts**, not official releases. Security, redistribution and physical/native acceptance are unresolved. Do not bypass Windows security protections. GitHub reports expiry on 30 December 2026; anonymous downloading is not guaranteed.

| Channel | Exact tested candidate source | Merged revision | Full tests per OS | Targeted RTL per OS |
|---|---|---|---:|---:|
| Stable | `c16965efbf907f9f66f98f5ba2b7081549a5dc57` | `c16965efbf907f9f66f98f5ba2b7081549a5dc57` | 2,177 | 359 |
| Beta | `25248d4a619e08e492e7d268a545d86dc839b15c` | `25248d4a619e08e492e7d268a545d86dc839b15c` | 2,769 | 359 |

| Outer artifact ZIP | SHA-256 |
|---|---|
| Stable Setup | `48171f8f76abbb2fe1c88d88b3936101203b27b61f3632f536de17929c6b14d7` |
| Stable Portable | `cde7bb60bf51d49e6c7b8cf062d3d53362d1eb5b3f04dcc695bb75abdac84ab7` |
| Beta Setup | `1d56b26a57fd9f40d9c3efddd03a8e2ebb83398e1d748f135345bf77d6c4b6d3` |
| Beta Portable | `e5c866d2f7e6bd9434b9e32598e97d7e5cf7540b22cef408ccb302ff4655ea1a` |

Outer digests are from GitHub artifact metadata; inner executable and archive hashes are provided inside the candidate. Both packages passed hosted Windows packaging, installation, execution and uninstall, and include the Persian-commented root converter blob `4385d91461f80ba2d283545a45d45291d6b2f5b3`. Stable #170 and Beta #168 merged after successful PR-head CI; these newer artifacts come from the successful exact merged-source runs. Previous PR-head evidence remains available in runs 46408926554 and 46408983401. [Release blocker #149](https://github.com/mohammadrezamie/mano-studio/issues/149).

Maintain this ledger and README together after verifying exact source, successful jobs, artifact existence/expiry and hashes. Do not substitute pending builds. Earlier handoff records are historical.
