# Refreshed Beta 4 — exact release readiness (15 December 2026)

**Historical readiness review, superseded by the successful owner-approved publication.** Beta 1.1.0-beta.4 is public; Stable 1.0.1 remains Latest. [Publication/readback](https://github.com/mohammadrezamie/mano-studio/actions/runs/49416229770), [owner decision](../release-approvals/beta4-owner-manual-publication.json), [current downloads](DOWNLOADS.md). The following describes the earlier review state; no guest acceptance or SignPath approval is implied.

## Independently verified candidate

| Item | Exact identity |
|---|---|
| Product source | 73333d28db0bbb0eeabb4eb17ea7d3f94e64eb2f |
| Packaging head | 8e07b9eaf2b44eb99c1013739e120d8932dcb827 |
| Build | [49409339706](https://github.com/mohammadrezamie/mano-studio/actions/runs/49409339706) |
| Candidate artifact | 16819135389 |
| Setup | 305203816 bytes; adb922572892be338f861db2e9078d94e72d7f59ae3732eda787c05c6e08a50e |
| Independent audit | [49412542560](https://github.com/mohammadrezamie/mano-studio/actions/runs/49412542560), job 152091445806 |
| Audit artifact | 16816504256; 2187 bytes; 82624a63eb36e6f06cbba4bbb9944e33af7904b8cc975ddae93f5eb98ad70671 |
| Audit JSON | 6977 bytes; e94326c3d97fbab22075e5304a03717791cd2dde478c03bc5892784ccbe97b7e |

The separate Windows audit succeeded and #799 merged at 98d310aaf861a531d1ec78a11c277045f9c8609f. The audit archive and original evidence ZIP were separately read back; their observed lengths/digests match the artifact metadata. The JSON reports exact retained archive/Setup, source tree, cross-artifact reports and extracted member verification, valid Microsoft Authenticode on the 295406344-byte Evergreen Standalone Installer, unsigned Mano Setup/application, 18 synthetic prerequisite decisions, 6 actual refusal cases and 2 actual cancellation cases. The embedded agreement and MPL source hashes match the pinned ledger. No affirmative consent, actual application execution in this exact package review, disconnected installation, actual runtime-present skip, upgrade/rollback or publication approval was verified. No update signing authorization.

## Release notes draft — not for publication until authorized

- Scientific workbench: interactive 16-bit arithmetic, data representation, Gray code, packed BCD, parity, Hamming (7,4) and SECDED (8,4); explicit parity checks, syndrome calculation and corrected codeword. Guided exercises, predictions and assessments distinguish the limitations of error detection from guaranteed correction.
- Academy: bilingual topic discovery and direct lab navigation, localized digit and spelling normalization, and preservation of active experiment state during search.
- Translator: mapped source and output selection, search of complete mapped text, long wrapped selection reveal, and classroom source-file recovery. No claim that all arbitrary RTL is representable.
- Usability: keyboard-contained dialogs and focus restoration; Circuit Lab file handoffs and ordered clipboard actions.
- Windows x64 full offline Setup, bundled Microsoft runtime, suitable-runtime reuse design, interactive agreement guard, independent runtime signature/member evidence. No new runtime-dependent Portable.
- Unsigned manual download only. Keep Windows protections enabled; hashes verify integrity, not the publisher identity. Save and back up work before upgrade. Actual disconnected missing-runtime installation, actual runtime-present skip, upgrade, coexistence, rollback and complete settings/data preservation have not been established for these exact bytes.

This candidate does not include subsequent #795 or #798 changes. Keep the candidate frozen and do not silently add later work.

## Owner-only gate

The prior [publisher decision](https://github.com/mohammadrezamie/mano-studio/issues/719#issuecomment-7680790180) and [ordinary acceptance waiver](https://github.com/mohammadrezamie/mano-studio/issues/719#issuecomment-7682164681) expressly covered the previous versions. The reviewed Evergreen text is unchanged, but their scope is not silently extended. The owner must explicitly confirm that the publisher distribution decision applies to this exact Beta 4 and either authorize manual publication with the disclosed missing ordinary guest observations or complete those observations. No end-user assent may be inferred. No independent legal opinion is claimed. SignPath is pending separately; automated installation remains disabled.

After an applicable decision: use the exact retained archive; verify the independent audit archive again, extract only verified accompanying notice/MPL source, produce checksum and qualification record, stage a draft with the exact source tag and prerelease flag, validate asset identity, publish without changing Stable Latest, independently read back public bytes, then append the verified catalogue record and update README/download recommendations. Do not reuse the original #785 bytes or rebuild merely to publish. The candidate artifact expires 28 December; original evidence expires 21 December; independently audited JSON archive expires 13 January 2027. Preserve evidence before expiry. No public asset was changed.

Graphify main 5580de6 consulted; exact source and actual artifact evidence used.
