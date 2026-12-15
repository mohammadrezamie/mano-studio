# Beta 5 exact review — independent audit readback

## Retained candidate

- Product source: bb12bedaba356dadce90fc23fc7494a83e320a03 (#827). Frozen candidate #828 head 2d3968b461e08c2ebc805102683b0011f577133c, checkout 40f74e1d867d0fe0cee54f6181697b35dca6fd06, tree 9d2c38366236fe30df5dd842ded8ccb86b2b51b4.
- [Build run 49554851086](https://github.com/mohammadrezamie/mano-studio/actions/runs/49554851086), successful. Candidate archive 16886188824, 305284235 bytes, SHA-256 b9e51c4b2a15d1b1d4238bc997a3e406a4c1c9287dd19eec9b35676132d7754e, expires 29 December 2026 14:01:50 UTC. Evidence archive 16887383901, expires 22 December 2026 14:01:48 UTC.
- [Independent audit run 49561397221](https://github.com/mohammadrezamie/mano-studio/actions/runs/49561397221), successful; #832 merged at 75d6993427bd07185ac01036584fb2ae5761f938. Initial audit stopped at incorrect prior agreement source; corrected exact prior reference to 8e07b9eaf2b44eb99c1013739e120d8932dcb827 after independent source blob comparison. Candidate bytes unchanged.

## Independent report readback (15 December 2026)

Downloaded artifact 16888968016, beta5-independent-byte-audit-not-approval, exactly 2164 bytes, SHA-256 8beeb1d9341db454bd07d98f9ca2fad76d901011a1730f4a47fd5d2165f3279f; expires 14 January 2027 14:20:40 UTC. ZIP contains exactly beta5-independent-byte-audit.json, 6942 bytes, SHA-256 846a44143a29dd1e25bac574ca66bc095f974151f603545d6a1c50bfead83dbe. Read back the report's exact source, archive and member identities and observed approval flags. This readback is not a second Windows signature observation.

| Member | Bytes | SHA-256 | Observed trust |
|---|---:|---|---|
| Setup | 305203636 | 997af673c5f65ad99afea4a689d10d2fdc305bc47b2602af563d77d4e2dbd608 | NotSigned, x86 NSIS stub |
| Application | 17746432 | 0c876753b76e86acdecf2dcb6ef24fd87d9a6ae2429cee33c9d6b0df8f00b0e3 | NotSigned, x64 |
| Embedded WebView2 | 295406344 | 00e9d4b9a1fc262393234092f4aa5ec565479caed2801d2df01634a7429674eb | Valid, Microsoft Corporation |
| Agreement | pinned in ledger | 08700aeeb062d1593e8ad6d4f744bf0b3cf385b7c2b3d5f76d1ab2410088f460 | Text, not assent |
| MPL component | pinned in ledger | 04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d | Source notice payload |

Microsoft signer SHA-256 e6508882ef9127bc8d3c359d75b87e64d402eeae8b4c81f1168cb2dbbdf47a88; thumbprint B2989172F6DC2A8DD97241B3E4DD10995A85CFA3. Report scope exact-beta5-review-byte-audit-only. Archive/setup bytes, source tree, cross-artifact reports, embedded member hashes and fresh embedded Microsoft signature verified. 18 synthetic registry decisions, six actual refusals and two actual cancellations. No actual application execution, end-user acceptance, publisher assent, successful offline installation, runtime-present skip, upgrade/rollback or publication approval in this audit.

## Publication boundary

Beta 4 remains the public Beta; Stable 1.0.1 remains Latest. This candidate predates the four arithmetic labs #825 and the memory map/peripheral work #830/#834. Do not silently include newer code or claim newer features in its release notes. Do not infer prior Beta 4 approval for Beta 5. SignPath Foundation declined; automatic installation remains disabled. Publication requires an explicit scoped owner decision on this exact unsigned Setup and applicable vendor redistribution terms. Record any ordinary acceptance checks waived by the owner as unverified, never successful. No purchase, signing, deployment or publication is performed by this document.

Graphify snapshot 75d6993 consulted; exact successful audit archive downloaded and locally rehashed.
