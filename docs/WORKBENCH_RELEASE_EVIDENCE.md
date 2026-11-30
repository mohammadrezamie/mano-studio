# Workbench release evidence

> **Historical evidence:** use [verified downloads](DOWNLOADS.md) for current packages, hashes and release limitations. Older links, test counts and decisions below apply only to their stated revisions.

## Exact classroom installer

| Field | Value |
| --- | --- |
| Workbench source | `d4488635b662048b51b74ec721f48e3f418d76b6` |
| Build evidence | [Windows candidate 46192154445](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445), [artifact 15282396123](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445/artifacts/15282396123) |
| Setup SHA-256 | `cddd38ef8599201d8635bb1addfb2a048b5b3ec35a79cbf1db78e223d8a61f15` |
| Portable SHA-256 | `84115cb814daae23ad1b074ba0fd44d6f97eb7bb11644d76a5f580fd1533407e` |
| Hosted evidence | 163 focused Windows tests, native and offscreen Portable smoke, Setup install, installed payload match, launch and uninstall |
| Runtime | App-private Python 3.14.10, Qt/PySide 6.12.0, native Schannel for explicit updates |
| Exact-source regression | 1,582 tests passed on Windows and 1,582 on Ubuntu in [execution 46195040400](https://github.com/mohammadrezamie/mano-studio/actions/runs/46195040400). |
| Exact installer replacement | Both profiles passed after fixing artifact discovery in [execution 46195040400](https://github.com/mohammadrezamie/mano-studio/actions/runs/46195040400). [Isolated profile](https://github.com/mohammadrezamie/mano-studio/actions/runs/46195040400/artifacts/15283023207) · [Pre-equipped profile](https://github.com/mohammadrezamie/mano-studio/actions/runs/46195040400/artifacts/15282888731) |
| Public Stable draft | ID 460598745, still private and pointed at the earlier source `926272ff` |

The replacement run starts from the older classroom package and replaces it with Workbench 1.0.0. It verifies both Setup and installed executable hashes, a persisted Persian-language setting, the digest of an external RTL file, a smoke test on each build, and uninstall. It uses an isolated PATH profile and a hosted profile with Python preinstalled. The same-version replacement record is scoped to the hosted Windows image. A clean desktop OS, an independent interactive run, and upgrades across different published versions require their own evidence.

## Runtime security and source correspondence

The exact Workbench Portable contains Qt6Core, Qt6Gui, Qt6Network, Qt6OpenGL, Qt6Svg and Qt6Widgets. It also contains nine image-format plugins, the certificate-only and Schannel TLS plugins, and 99 translation catalogs. Its Qt inventory reconciliation checked 140 retained native files and catalogs and 236 readable notice records. The standalone runtime report and Portable inventory confirm no bundled OpenSSL. The remaining Qt security review applies to the Qt libraries that are actually present. The image-format notice and source-correspondence checks remain open. [Exact Portable artifact](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445/artifacts/15282396123) · [Source acquisition and review](https://github.com/mohammadrezamie/mano-studio/pull/55)

- Qt lists 6.12.0 as affected by the QtCore advisory. Qt recommends 6.12.1 or the matching patch for the Qt Network advisory. The associated Windows PySide6 wheel set was unavailable on 28 November. PySide6 6.11.3 is listed as a fix for the QtCore advisory, while the Qt Network advisory publishes a separate 6.11 patch. [QtCore advisory](https://www.qt.io/blog/security-advisory-cve-2026-105924) · [Qt Network advisory](https://www.qt.io/blog/security-issue-cve-2026-116337) · [Official Qt for Python sources](https://download.qt.io/official_releases/QtForPython/pyside6/) · [Windows wheel resolver result](https://github.com/mohammadrezamie/mano-studio/actions/runs/46194947324)
- Use the scheduled Windows wheel readiness report to detect an aligned published dependency set. A positive result supplies candidate wheel URLs and hashes. For the release build, update wheel pins and obtain the corresponding source, build and notice evidence for those exact bytes. Repeat full regression, installed replacement and native acceptance after the final package is frozen. [Release policy](RELEASE_POLICY.md)
- The Beta pilot used a development OpenSSL snapshot. The official 3.5 LTS check still found 3.5.9. The existing upstream watcher verifies the source checksum and signature when it detects a newer official patch. Native TLS is a separate route if adopted and tested on Beta. [OpenSSL watcher](https://github.com/mohammadrezamie/mano-studio/actions/workflows/openssl-lts-watch.yml) · [Beta review evidence](https://github.com/mohammadrezamie/mano-studio/actions/runs/46151649796)
- The earlier source bundle is useful for traceability and expires as an Actions artifact. For the selected release, map binaries, catalogs and relevant build inputs to corresponding source, keep complete notices, verify compatible replacement, and establish durable source availability with the accountable redistribution review. [Source bundle](https://github.com/mohammadrezamie/mano-studio/actions/runs/46152196473/artifacts/15266261863)

## Acceptance and publication

Record the exact SHA-256, physical system or independent VM details, Windows version, DPI and verdict. Exercise standard-user installation, offline bilingual import and conversion, diagnostics, output, sample simulation, retained settings and document files during replacement or upgrade, and uninstall. The classroom guide for the current review build is bundled in the exact source. [Classroom guide](https://github.com/mohammadrezamie/mano-studio/blob/d4488635b662048b51b74ec721f48e3f418d76b6/docs/CLASSROOM_DEMO_FA.md)

The promotion contract passed 12 local tests, including mismatched digests and incomplete approvals. The public workflow requires an independent evidence record bound to both exact asset digests, the matching draft source and asset allowlist, durable corresponding source, and accurate release notes. Its mock tests are synthetic publication evidence. The current Workbench is unsigned, and in-app installer launch remains disabled. [Promotion workflow](../.github/workflows/promote-approved-release.yml) · [Release policy](RELEASE_POLICY.md)

## Current test packages staged and attested

Both existing drafts now contain distinct review-only copies of the latest test packages. [Run 46221800023](https://github.com/mohammadrezamie/mano-studio/actions/runs/46221800023) checked the exact source, archive, smoke reports and checksums before staging each Setup and Portable. Separate read-only jobs independently verified the source artifacts and signed the post-build statements for all four files. The signed statements establish the observed asset bytes and workflow identity. Windows Authenticode remains absent.

| Draft | Current test package | Setup SHA-256 |
| --- | --- | --- |
| Stable 1.0.0, 460598745 | [Workbench Windows CI artifact](https://github.com/mohammadrezamie/mano-studio/actions/runs/46192154445/artifacts/15282396123) | `cddd38ef8599201d8635bb1addfb2a048b5b3ec35a79cbf1db78e223d8a61f15` |
| Beta 1.1.0-beta.1, 460607136 | [Windows native TLS CI artifact](https://github.com/mohammadrezamie/mano-studio/actions/runs/46197057885/artifacts/15284237199) | `3e77c88bc2fd2ea0e23b16d0a6c0080feab40862eeb7eaecdb5334ae5e1bc543` |

The Beta installer above uses WinHTTP with Windows TLS for explicit frozen release metadata and approved asset downloads. The Windows run passed 68 tests, live TLS metadata and allowed redirects, both Portable smoke modes, exact installed payload verification and uninstall. Its Qt inventory and 236 notice records were reconciled before packaging. The installer contains the corrected Persian academic credit and the exact academic translator. Qt security, corresponding-source and redistribution review, and independent interactive Windows acceptance remain pending for both tracks. [Beta #109](https://github.com/mohammadrezamie/mano-studio/pull/109)

The Windows source-build pilot compiled Qt 6.12.1 without OpenSSL. Its verified prefix is retained as artifact 15293959942 with SHA-256 `66fba9832fecea213f0ab3dc7f2bcf2a1b3a1af35a589e9cce06b2a6bf53d41f`. Inspection found the Windows platform and Schannel plugins, Qt Core and SVG, TIFF and WebP, and no OpenSSL TLS plugin. The binding rebuild compiled all six selected PySide modules after acquiring Qt’s pinned Clang development kit. One vendor packaging assumption about an optional Designer plugin blocked installation. The retry applies the recorded one-line fix and verifies its checkout before rebuilding. [Qt prefix artifact](https://github.com/mohammadrezamie/mano-studio/actions/runs/46221633427/artifacts/15293959942) · [Binding build #112](https://github.com/mohammadrezamie/mano-studio/pull/112)

## Installer replacement from the OpenSSL review builds

With both earlier Setup files pinned by SHA-256, [Windows run 46222688886](https://github.com/mohammadrezamie/mano-studio/actions/runs/46222688886) found seven obsolete app-private OpenSSL-related files after both replacements. The corrected Inno Setup scripts remove those seven literal paths only when built from a pruned native-TLS payload. The previous packages staged on the two drafts remain historical review packages.

| Channel | Corrected source | Windows build | Setup SHA-256 | Portable SHA-256 |
| --- | --- | --- | --- | --- |
| Stable Workbench 1.0.0 | `bf82e993c3d84dc40a395634541c3cda81ce7258` | [Artifact 15293649238](https://github.com/mohammadrezamie/mano-studio/actions/runs/46222594138/artifacts/15293649238) | `f2ee29fc45e1991b757cc657ab59dda5afb9eefa8695a066ed88d7ace655a35a` | `bbb41ad6ae2b83df4e25b1cca4863bdb45b65a4b8e16a708830d545d480fbcec` |
| Beta 1.1.0-beta.1 | `0c84a445f2f7450feb8856cc58a0370333ff8734` | [Artifact 15294706525](https://github.com/mohammadrezamie/mano-studio/actions/runs/46222593761/artifacts/15294706525) | `8c2837866ddc4e90b615766507c7e9ecffec061781b7e3f25a49cb215baa8793` | `1ba4cf69e10fe4436427784668d45ed89389b95110638b531a8405bd808d2acd` |

[Windows replacement run 46222882143](https://github.com/mohammadrezamie/mano-studio/actions/runs/46222882143) passed both channels. It verified both Setup and executable hashes, all seven targeted paths present before replacement and gone after it, application smoke, persisted Persian settings, the original RTL document and uninstall. This is a hosted same-version replacement from earlier review builds. The corrected review packages still contain Qt 6.12.0 and are unsigned. Independent interactive Windows acceptance and exact runtime security and redistribution review remain open.

[Staging and attestation run 46223266074](https://github.com/mohammadrezamie/mano-studio/actions/runs/46223266074) independently verified the corrected packages and the exact Windows replacement records. It staged Setup, Portable and their checksum files under the `TLS-UPGRADE-REVIEW-ONLY` prefix on both private drafts and verified all four post-build attestations. Stable Setup and Portable asset IDs are 807038520 and 807038630. Beta Setup and Portable asset IDs are 807038234 and 807038306.

## Workbench preview captures

The README shows two local Linux offscreen Qt captures from the compact-layout revision [f084554](https://github.com/mohammadrezamie/mano-studio/pull/120). The capture loaded and translated the addition example, asserted the four expected assembly instructions, then captured the application with zoomed code in both locales. Each image is 1320×840.

| Preview | SHA-256 |
| --- | --- |
| [English](assets/workbench/en-dark.png) | `40ee05a51da7c2a7d3d81089daaa5bb5fa6e94c3361b900137128d777803f40c` |
| [Persian](assets/workbench/fa-dark.png) | `2f598292b72d9ffbdebeba9f434f681f6a69684372967803230bd71c74e184eb` |

## Compact Stable Workbench installer

The compact layout corrects clipped controls in the editor tool panel. The exact revision `f084554b1353304f6ccfcdbdf375df5732c56c25` passed 1,584 local tests and 165 focused Windows tests. The Windows build passed fresh install, launch, installed payload and uninstall. The replacement check then passed from the earlier OpenSSL setup, including all seven removals, persisted settings and the external RTL file.

| Asset | SHA-256 |
| --- | --- |
| Setup | `2b5d7af321e69bcce1f9d0fbdeb525e83f8d2b00df63f55129db22bec8e84db5` |
| Portable | `9afd1ff218f7e8a7c607eaa131a8fe4d77d0fc9716b7234617ae4187a2dc02fc` |

[Exact Windows build](https://github.com/mohammadrezamie/mano-studio/actions/runs/46224121343/artifacts/15294948660) · [Fresh replacement check](https://github.com/mohammadrezamie/mano-studio/actions/runs/46224517032) · [Merged layout correction](https://github.com/mohammadrezamie/mano-studio/pull/120)

The compact Setup and Portable are now in the Stable draft under the `WORKBENCH-COMPACT-REVIEW-ONLY` prefix as assets 807077641 and 807077781. [Staging and attestation 46224602886](https://github.com/mohammadrezamie/mano-studio/actions/runs/46224602886) passed for both tracks and confirmed the drafts are private.
