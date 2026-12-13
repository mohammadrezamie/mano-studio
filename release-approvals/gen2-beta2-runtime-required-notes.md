# Mano Studio v1.1.0-beta.2 - public Beta prerelease

A major forward Beta update for Windows x64. Stable v1.0.0 remains the current Stable release; this Beta uses a separate installation identity and is not an automatic Stable upgrade.

## What's new since Beta 1

- Expanded bilingual Academy and interactive architecture laboratories, including CPU traces, register organization, stacks, addressing, pipeline and binary16 floating-point exercises.
- Improved RTL and Assembly diagnostics, source recovery protections, guided Assembly handling and architecture project composition.
- Refined IC/M visual identity and a wider range of practical computer architecture learning tools.
- Updated security-remediated Rust dependency locks, including the serde_json remediation. The recorded lock audit found no known RustSec vulnerabilities or yanked packages at its pinned advisory database revision; this is not a guarantee of application security.
- A compact Setup (5.75 MB) and Portable ZIP (8.06 MB), with exact matching application bytes.

## Download and prerequisites

Choose Setup or Portable for Windows x64. Microsoft Edge WebView2 Evergreen Runtime must already be installed. The runtime redistributable is not included; neither package downloads, installs or updates it. If needed, obtain the runtime directly from Microsoft's official page: https://developer.microsoft.com/en-us/microsoft-edge/webview2/. Core workspaces run locally after prerequisites are present. The shared runtime may update independently, and SmartScreen may send data to Microsoft (https://aka.ms/privacy).

Setup and application are unsigned. This is manual download and installation only, not an authenticated automatic update. Windows may show reputation warnings. Verify the SHA-256 sidecars against the official GitHub release and keep Windows protections enabled. Checksums do not establish publisher identity. For Portable, extract the complete ZIP before running the application. Save open work and backup documents and settings before upgrading; do not overwrite a prior Portable folder.

## Qualification and limits

The exact new Setup passed hosted Windows clean install, both native smoke orders, installed notice verification, in-place Beta 1 upgrade, manual rollback, Stable coexistence, uninstall and external synthetic document preservation. The exact newly packed Portable also ran in both native smoke orders. All six asset hashes, source identity, manifest, SDK license/notice and corresponding MPL source were independently checked. See https://github.com/mohammadrezamie/mano-studio/actions/runs/49142887989 and https://github.com/mohammadrezamie/mano-studio/actions/runs/49143532271.

Separate earlier native tests on the identical application executable exercised sampled preferences and Persian Save As/cancel/overwrite. These are not a claim of full settings or unsaved-draft preservation for the new package. Physical disconnected testing, missing-runtime bootstrap, and Gen 1 migration were not performed. The full offline installer remains a separate qualification route; no automatic installation or signed publisher identity is approved. Report defects on the official repository.

Source and notices: MIT project; third-party notices and the exact option-ext MPL corresponding source accompany this distribution.
