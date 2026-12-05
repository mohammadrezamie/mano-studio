# Mano Studio 1.0.0 — initial Gen 2 release candidate

This isolated release lane starts from the exact integration candidate `baa219cb993fae07f08a6dab897b00c7fb4e1635` (73,953/73,953 independent RTL cases, six successful workflows, hosted native dialog and same-version replacement evidence). It changes release identity, deterministic notice inventory, packaging and documentation, not the RTL algorithm.

- Windows x64, per-user NSIS installer with existing custom artwork and brand icon.
- App version 1.0.0; distinct Gen 2 identity and installation/start-menu name. Do not uninstall or overwrite Gen 1, and retain original user documents. Automatic Gen 1 data migration is not qualified.
- The owner waived separate disconnected VM acceptance for the first release. No claim of physical offline bootstrap or universal compatibility.
- The initial Setup does not redistribute the separate Microsoft Evergreen runtime installer. Both Setup and Portable require an installed WebView2 Evergreen Runtime. If absent, get it directly from Microsoft: https://developer.microsoft.com/microsoft-edge/webview2/#download-section . The app's core workspaces remain local/offline. This minimizes redistribution scope and avoids downloading software silently.
- Microsoft SDK static-loader license and notice are bundled separately from the runtime. Official distribution guidance: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution . The bundled option-ext 0.2.0 crate is exact unmodified Cargo.lock-verified MPL source; see https://www.mozilla.org/MPL/2.0/ section 3.2. DOMPurify uses the Apache-2.0 alternative. All dependency notices retained.
- Unsigned manual download only: official GitHub release, SHA-256 sidecars and source commit/tree; possible Windows reputation warnings. Never disable protection. No automated installer launch or signed-update claim.
- Build the Setup and Portable from the same executable, independently compare installed and Portable notice files, verify both smoke paths and uninstall, and record exact identities. Candidate artifact is not a public release.
- Public promotion uses a separate narrowly scoped reviewed workflow and a fresh release tag; never promote the existing historical Python draft assets. A successful build alone is not public publication.
