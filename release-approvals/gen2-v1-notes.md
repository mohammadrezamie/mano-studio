# Mano Studio v1.0.0 — first public Gen 2 Stable release

Mano Studio is an independent student project for computer architecture and learning, inspired by Morris Mano's Basic Computer. This initial Windows x64 release uses Rust and Tauri with a bilingual English/Persian workbench.

## Download and install

- **Setup (304 MB):** `ManoStudio-Setup-v1.0.0-x64.exe`. Includes the official Microsoft WebView2 Evergreen Standalone Installer for offline installation when needed. Reuses an existing runtime. No additional application-runtime DLL package was identified in the exact executable import inspection.
- **Portable (7 MB):** `ManoStudio-v1.0.0-Windows-x64.zip`. Extract the entire archive. Requires an existing system WebView2 runtime; use Setup first if missing.
- Both are **unsigned manual downloads**. Windows may show reputation warnings. Verify the SHA-256 checksums and official repository origin; do not disable Windows security protections. Automated installation or signed update delivery is not enabled.
- Windows x64; hosted Windows install and launch validated. Keep any Gen 1 installation and original files. Automatic Gen 1 migration is not qualified. This is not a 32-bit or ARM build.

## Highlights

- Bidirectional Mano RTL/assembly conversion, native file export, circuit and architecture tools, bilingual interface, offline core operation.
- Independent RTL corpus: 73,953 correct Rust outcomes; 16,396 gains over each pinned Python baseline, zero regressions and zero unsafe outcomes in that corpus. This does not imply universal RTL correctness.
- All five candidate workflows passed. Hosted Windows installation, repeated native ASM/RTL/.mano export, Portable launch and uninstall passed. The installed and Portable executables are byte-identical.
- Separate manual disconnected Windows testing and missing-runtime bootstrap testing were **not performed**; the owner waived the separate physical offline acceptance gate for this initial release. Offline WebView2 packaging is configured and included, not a claim that every clean Windows environment was tested.
- The initial release is not an exhaustive textbook implementation or a security certification. Report problems through GitHub Issues.

## Exact provenance and third-party notices

Source commit: `cf1e21e068610d1d8c5369d2be50d31cd57c9ed6`; build checkout: `a9261f65102a17196694a62fc74c79c77cc6f7b0`; identical tree: `1c5dea3bc55d0667bbe1ca4f64bee904e715cae7`.

[Windows build and checks](https://github.com/mohammadrezamie/mano-studio/actions/runs/47566159906) · [Independent RTL comparison](https://github.com/mohammadrezamie/mano-studio/actions/runs/47566159722) · [Release candidate review](https://github.com/mohammadrezamie/mano-studio/pull/373).

SHA-256:
- Setup: `9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0`
- Portable: `bd8d3a967f1c6659d214cbf832331370390b79073f32f7e38ea105586bb5b3fc`

The packages contain the project and dependency notices. The unmodified MPL-2.0 corresponding source for option-ext 0.2.0 is included in both packages and provided separately as `option-ext-0.2.0.crate`; the applicable license is included. DOMPurify is used under the Apache-2.0 alternative. The Microsoft WebView2 SDK notices are retained; the Evergreen installer is distributed according to [Microsoft's documented offline distribution approach](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).

Acknowledgments: Dr. Siavash Eshaghi, faculty member at Islamic Azad University, Science & Research Branch, and the student project team. This is not an institutional endorsement.
