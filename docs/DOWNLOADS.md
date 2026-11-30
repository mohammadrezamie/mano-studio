# Verified classroom downloads

Updated 30 November 2026. Authoritative current evidence ledger.

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Stable 1.0.1** (classroom review) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408926554/artifacts/15372304224) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408926554/artifacts/15373263861) | [2,177 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408926554) |
| **Beta 1.1.0-beta.2** | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408983401/artifacts/15374028498) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408983401/artifacts/15372824489) | [2,769 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46408983401) |

1. Sign in to GitHub, click the Setup link (or open the corresponding successful Actions run and choose its Setup artifact). [Official GitHub download instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).
2. Extract the outer ZIP. Verify the included checksums/manifest. Setup contains the installer EXE; Portable contains an application ZIP, which must be extracted completely before launching ManoStudio.exe.
3. Use a suitable Windows x64 test system. No separate Python/Qt installation required. Windows 10/11 x64 targets; no verified 32-bit/ARM64/Linux/macOS/mobile packages.
4. [Review the academic examples](INSTRUCTOR_REVIEW.md); report reproducible issues with version, OS, DPI, language and steps.

**Unsigned review artifacts**, not official releases. Security, redistribution and physical/native acceptance are unresolved. Do not bypass Windows security protections. GitHub reports expiry on 30 December 2026; anonymous downloading is not guaranteed.

| Channel | Exact tested head | Merged revision | Full tests per OS | Targeted RTL per OS |
|---|---|---|---:|---:|
| Stable | `014017e5d4d25dda0853e5dd47452c6408357416` | `c16965efbf907f9f66f98f5ba2b7081549a5dc57` | 2,177 | 359 |
| Beta | `93ae0549a933e381b5529b5fc5daaccadfa657e8` | `25248d4a619e08e492e7d268a545d86dc839b15c` | 2,769 | 359 |

| Outer artifact ZIP | SHA-256 |
|---|---|
| Stable Setup | `f93b053259d057e7a286f6c0789779e175cb92c0d7398c54c156b2383d29f36a` |
| Stable Portable | `89d6ba67a54802aace75f37651fdb0b98f08d6b4f1069e33dc505fa5eb4eb9b4` |
| Beta Setup | `93da42b52a68b09e4d77391673f95d6ed8fefaee7c7195c1341b98d41dd68a23` |
| Beta Portable | `3b66494884568c1a99c971c916208c56df0e61d186b53d9bbe4be2ee119cc35f` |

Outer digests are from GitHub artifact metadata; inner executable and archive hashes are provided inside the candidate. Both packages passed hosted Windows packaging, installation, execution and uninstall, and include the Persian-commented root converter blob `4385d91461f80ba2d283545a45d45291d6b2f5b3`. Stable #170 and Beta #168 merged after successful exact-head CI. [Release blocker #149](https://github.com/mohammadrezamie/mano-studio/issues/149).

Maintain this ledger and README together after verifying exact source, successful jobs, artifact existence/expiry and hashes. Do not substitute pending builds. Earlier handoff records are historical.
