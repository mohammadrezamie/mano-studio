# Security and exact upgrade checkpoint — 13 December 2026

This is an evidence ledger, not a publication approval.

## Beta 2 remediated candidate

- Candidate head: `ed8e2752e3795ece254f13d7ff075404ea9ec755`; source tree `4b95dc9184072e8eda75de9a4e059e3e5fe31c1a`; built checkout `d4dde09205a9e6dd8f7a0c52aa32e425d7dfb3d9`.
- Eight exact workflows passed: [candidate #650](https://github.com/mohammadrezamie/mano-studio/pull/650), [package run 49037999888](https://github.com/mohammadrezamie/mano-studio/actions/runs/49037999888), artifact 16644522670, outer SHA-256 `87c88729349982514e923d0d018b7ec4bc4c32c7103e3aca0bbca7608ded9bd7`.
- [Exact hosted upgrade run 49039738679](https://github.com/mohammadrezamie/mano-studio/actions/runs/49039738679) succeeded. Evidence archive 16644642253 independently downloaded and checked against SHA-256 `dafefd08767a8a132b810b68e045503638ef901139f5d720305d15be439c9b02`. Its two reports bind the candidate identity, package artifact and six asset hashes; the staging job independently verified the package bytes. Default Stable and Beta1 coexistence, in-place Beta2 upgrade, unchanged Stable, isolated Beta uninstall, external fixture byte preservation and cleanup passed.
- Setup SHA-256 `b6b5c28b2947e5ce77ba257ba962b17f63d038f3390f3b9f5e160fa07c8dfef9`; Portable ZIP SHA-256 `d91b921b756dc43eed7a9d839751ca73dc9a3530852b9c0111857ea14ff573f1`; installed executable SHA-256 `0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7`. Portable 366 entries, 364 notice files.
- Security resolution artifact 16644195099: zero RustSec vulnerabilities and zero yanked packages at DB revision `9af89d8dc6de67777f9d58b78106c8add835ea2b`; one chrono maintenance advisory. Exact Windows graph artifact 16643723010 confirms chrono absent from normal, proc-macro-inclusive normal, normal/build and normal/build/dev scopes. This is a conservative graph-based review, not a linker report or future security guarantee. Track upstream maintenance.

## Existing public releases and Stable maintenance

Independent original/replacement audits [run 49039668425](https://github.com/mohammadrezamie/mano-studio/actions/runs/49039668425), PR #660, tracking issue #659 (correct issue number; earlier generated reference was erroneous). Both downloaded archives were independently SHA-256 verified.

| Public source | Audit archive | Original vulnerability/yanked count | Corrected lock count |
|---|---|---|---|
| v1.0.0, cf1e21e | 16644347514 | 3 / 4 | 0 / 0 |
| v1.1.0-beta.1, b0a96d2 | 16644925820 | 3 / 4 | 0 / 0 |

Advisories RUSTSEC-2026-0649, RUSTSEC-2026-0650, RUSTSEC-2026-0659; original serde_json 1.0.154. Corrected serde_json 1.0.157, serde family 1.0.230, pin-project-lite 0.2.19, and one existing syn edge correction. One chrono maintenance warning remains in both whole-lock scans. Application-specific exploitability is not established.

Stable 1.0.1 internal candidate #483 is now requalified from head `3a75c796d972e60a9c43f4604350f97c568194df`, preserving historical candidate evidence and compact ISZ fix, with only the audited registry graph delta plus current Stable base integration. Corrected lock verified against independently computed blob `505f1ae669291ba8a8d94799506596f3ed99c872`. Build [49040225524](https://github.com/mohammadrezamie/mano-studio/actions/runs/49040225524) in progress at this checkpoint. No public Stable version or previous asset changed. Forward security fix #657 merged, forward logo #652 retained.

## Remaining acceptance

Beta2 report expressly records false for clean missing-runtime bootstrap, disconnected VM, full settings isolation, rollback, Gen1 migration, interactive Save As and publication approval. Existing preference automation attempts failed to complete onboarding; do not infer product preference failure or success. Security advisory review, actual embedded WebView2 runtime redistribution/identity and unsigned authenticity decision must be recorded before any promotion. No signed automatic installation authorization. Previous public releases remain unchanged; keep downloads and limitations accurately labeled.

## Embedded Microsoft WebView2 installer identity — verified

Review [#661](https://github.com/mohammadrezamie/mano-studio/pull/661), exact run [49041294809](https://github.com/mohammadrezamie/mano-studio/actions/runs/49041294809), head `5591835c38faec0a900f16519323786720e39e26`. Downloaded evidence archive 16644873938 independently matched SHA-256 `7f81a538fa1cc169c7549200a2240bf1a47bd1817c286539d1d2a31fccdbb15a`. The report binds the same remediated candidate head, source tree, artifact 16644522670 and Setup digest already recorded above. Actual NSIS member `$TEMP\\MicrosoftEdgeWebView2RuntimeInstaller.exe`, 295406344 bytes; extracted member SHA-256 `00e9d4b9a1fc262393234092f4aa5ec565479caed2801d2df01634a7429674eb`. Windows Authenticode status Valid; signer Microsoft Corporation, certificate thumbprint `B2989172F6DC2A8DD97241B3E4DD10995A85CFA3`, Microsoft Time-Stamp Service certificate present. File/ProductVersion 1.3.327.23, original filename MicrosoftEdgeUpdateSetup.exe. This is installer metadata, not the contained browser engine version. The embedded binary was not executed in this review.

Microsoft's [distribution instructions](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution#offline-deployment) explicitly describe inclusion of the Evergreen Standalone Installer in an application installer for offline deployment. [Platform components](https://learn.microsoft.com/microsoft-edge/webview2/concepts/platform-components) and the [official download page](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) corroborate this method. The signed member identity is now evidenced. Separate applicable runtime license/redistribution conditions, including notices and terms, have not been independently cleared; no legal or publication approval claimed. Clean disconnected bootstrap and full preference/rollback/native modal acceptance remain unperformed or unqualified. The Microsoft signature is not Mano Studio publisher authentication. Automatic installer execution remains blocked. Graphify consulted, index 3ef8bed.
