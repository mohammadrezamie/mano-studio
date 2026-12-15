# Verified downloads

This copy is on the Gen 2 development branch. Use the **[default-branch download ledger](https://github.com/mohammadrezamie/mano-studio/blob/main/docs/DOWNLOADS.md)** for the recommended Stable and Beta installers, SHA-256 files, prerequisites and exact package evidence. This branch does not publish or maintain a second current release table.

[Latest Stable release](https://github.com/mohammadrezamie/mano-studio/releases/latest) · [All GitHub Releases](https://github.com/mohammadrezamie/mano-studio/releases) · [RTL-to-Assembly quick review without a desktop installer](INSTRUCTOR_REVIEW.md)

Temporary engineering candidates are not public releases. Choose the recommended package from the ledger, verify its checksum, keep Windows protections enabled and back up files before changing versions. A hosted smoke test does not qualify disconnected clean installation, upgrades, migration or rollback.

## Earlier public packages (superseded)

These links are retained for historical reference, not as the recommended download. Prerequisites and installer behavior can differ across versions; read the exact release notes.

| Earlier public channel | Setup | Portable |
|---|---|---|
| [Stable v1.0.0](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0) | [Windows x64 EXE](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe) | [Windows x64 ZIP](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.0.0/ManoStudio-v1.0.0-Windows-x64.zip) |
| [Beta v1.1.0-beta.1](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.1) | [Windows x64 EXE](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-Setup-v1.1.0-beta.1-x64.exe) | [Windows x64 ZIP](https://github.com/mohammadrezamie/mano-studio/releases/download/v1.1.0-beta.1/ManoStudio-v1.1.0-beta.1-Windows-x64.zip) |

## Historical Python/Qt review packages

The November 30, 2026 table below records old sign-in-only review builds. Its version labels were used for engineering tracks; they are not published public-release claims.

| Version | Platform | Setup ZIP | Portable ZIP | Verification |
|---|---|---|---|---|
| **Stable 1.0.1** (historical review build) | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874/artifacts/15382734093) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874/artifacts/15385152744) | [2,177 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429659874) |
| **Beta 1.1.0-beta.2** | Windows x64 | [Download Setup](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536/artifacts/15384233469) | [Download Portable](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536/artifacts/15382454504) | [2,769 tests per OS](https://github.com/mohammadrezamie/mano-studio/actions/runs/46429683536) |

1. Sign in to GitHub, click the Setup link (or open the corresponding successful Actions run and choose its Setup artifact). [Official GitHub download instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts).
2. Extract the outer ZIP. Verify the included checksums/manifest. Setup contains the installer EXE; Portable contains an application ZIP, which must be extracted completely before launching ManoStudio.exe.
3. Use a suitable Windows x64 test system. No separate Python/Qt installation required. Windows 10/11 x64 targets; no verified 32-bit/ARM64/Linux/macOS/mobile packages.
4. [Run the reproducible examples](INSTRUCTOR_REVIEW.md); report reproducible issues with version, OS, DPI, language and steps.

**Unsigned review artifacts**, not official releases. Security, redistribution and physical/native acceptance are unresolved. Do not bypass Windows security protections. Their artifact links require GitHub sign-in and were set to expire on 30 December 2026. Do not use them in place of public release assets.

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

These records are historical. They do not qualify a current public release or engineering branch.
