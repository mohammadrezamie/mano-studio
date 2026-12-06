# Mano Studio v1.1.0-beta.1 - Beta prerelease

**This is a prerelease, not Stable.** Public Stable v1.0.0 remains the latest stable release. This Beta is a separate Windows x64 test channel and does not replace or upgrade Stable.

## Download

- Setup: `ManoStudio-Setup-v1.1.0-beta.1-x64.exe` (approximately 304 MB). Includes the Microsoft WebView2 Evergreen Standalone Installer, reuses an existing runtime and is configured for offline runtime installation when required.
- Portable: `ManoStudio-v1.1.0-beta.1-Windows-x64.zip` (approximately 7 MB). Extract the complete archive. A system WebView2 runtime is required.
- SHA-256 sidecars are included. Verify the checksum before running either package.

## Highlights

- Rust/Tauri 2 desktop with a bilingual English/Persian React/TypeScript workbench.
- Mano RTL to Assembly and Assembly to RTL workflows, native file handling and selected architecture/logic workspaces.
- Offline core operation; no separate Python, Qt or Node.js runtime is required by the installed application.
- Exact Setup and Portable executable pair verified; the Portable package has 265 manifest entries and 263 third-party notice files.
- Hosted Windows tests installed Stable and Beta in separate default install paths, launched both, removed Beta, then verified Stable still launched and an original user document remained unchanged.
- The frozen candidate's three exact release/parity/regression workflows passed. The general repository regression suite passed 1,752 tests and 17 subtests on both Windows and Ubuntu.

## Important limitations

- **Unsigned:** both Setup and Portable are unsigned manual downloads. Windows may display publisher/reputation warnings. Do not disable SmartScreen or other Windows security protections.
- **No automatic updates:** Update Center network checks and automatic installation are not enabled for this build. Download updates manually from the official GitHub Releases page.
- **WebView2 acceptance:** Setup bundles the offline Evergreen installer and reuses an existing runtime. A clean virtual machine with no WebView2 runtime and a separate disconnected-machine bootstrap test were not performed.
- **Portable prerequisite:** Portable requires WebView2 to already be installed on Windows.
- **No Gen 1 migration:** automatic migration from the earlier Python/Qt edition is not qualified. Keep the old installation and original files.
- **Settings isolation:** separate installation locations and uninstall entries were verified, but complete per-channel settings/data isolation was not verified. Back up important work and do not assume the two channels share no user data.
- **Platform scope:** Windows x64 only. No 32-bit, ARM64, Linux, macOS or mobile package is provided.
- **Scope:** this is a Beta of a Mano-focused engineering workbench, not a universal HDL compiler or a completed implementation of every chapter and simulator in the textbook.

## Exact provenance

- Candidate source commit: `8a86b582cfe40aa9c5ad4f96856a85c90acdcd95`
- Source tree: `3d587fe0daa54f82af422cb1aad49722ec01fdda`
- Frozen candidate merge: `447a14a977a6cf9047938d483aa3c91ba6ab9886`
- Public Stable v1.0.0 remains unchanged and remains Latest.

## SHA-256

- Setup: `51868cc991b0063ffb6b376b386e2b28da8c73df5c3d124339f31777c3d2abfa`
- Portable: `37a5b041d49c9173d9cc0733ac2748bb62fbf7749cd272feb79eeb6155a41647`
- MPL-2.0 corresponding source: `04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d`

The unmodified MPL-2.0 source archive for option-ext 0.2.0 and all package notices are included. Read the license notices before redistribution.

Report issues with the exact Beta version, Windows version, language, steps and logs. Back up important documents before testing.
