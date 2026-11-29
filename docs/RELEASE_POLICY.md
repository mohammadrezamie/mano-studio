# Mano Studio release policy

**Effective owner directive: 2026-11-29.** The owner authorizes public Stable and Beta releases when each channel's own exact-byte gates pass. Do not request repeated approval for ordinary releases. Never bypass unresolved safety, security, provenance, licensing or acceptance requirements.

## 1. Four concurrent delivery lanes

Maintain all four independently:

| Lane | Purpose |
|---|---|
| Stable release | Publish the verified Stable candidate |
| Beta release | Publish the verified forward prerelease, normally ahead of Stable |
| Stable maintenance | Develop and verify the next Stable patch without mutating frozen release bytes |
| Beta development | Continue next-generation features on a separate development branch |

A blocked Beta does not block a qualified Stable, and vice versa. Do not delay a qualified release for unrelated future features. Do not relabel historical binaries as new builds.

## 2. Immediate classroom scope

The 2026-12-01 presentation target is a polished, simple, offline Windows 10/11 x64 application with RTL-to-Assembly as the default experience. The core deliverable for academic defense is root `rtl_translator.py`: a self-contained, readable, standard-library-only converter. The application must call that same file's `translate()` implementation.

The main workflow must support RTL input, clear diagnostics, valid Assembly output and file export. Secondary Mano labs are optional and must not overwhelm the primary workspace. Do not claim full textbook coverage or zero defects. The exact Persian instructor spelling is **سیاوش اسحقی**.

## 3. Per-channel release gates

Each channel must independently satisfy all applicable checks before publication:

1. **Exact source:** identify immutable product source commit and workflow revision.
2. **Regression:** full suite, zero unexpected skips/failures, and evidence tied to that exact source.
3. **Packages:** Setup and Portable generated from the same verified frozen payload.
4. **Installed behavior:** exact installed payload identity, smoke test, clean install/uninstall and no unexpected leftovers.
5. **Upgrade/replacement:** test the exact candidate Setup against the preceding channel version; verify version metadata, settings and user documents are preserved, and rollback/failure behavior is understood.
6. **Academic artifact:** compare the packaged converter byte-for-byte with the root source; publish `rtl_translator.py` separately with checksum.
7. **Corresponding source and notices:** provide the source and build instructions for distributed LGPL/GPL components as applicable; record all bundled runtime licenses and notice hashes.
8. **Native provenance and redistribution:** identify exact origin of every bundled native binary and verify redistribution terms. Authenticode signatures alone are not permission to redistribute.
9. **Visual acceptance:** inspect Persian/English UI, About/credits, editor, export, resizing and supported display scaling on an actual Windows desktop. Offscreen captures and hosted smoke are evidence, not a substitute.
10. **Release integrity:** stage only the approved exact bytes; independently recheck SHA-256 and public release metadata/download links after publication.

The detailed, current per-channel checklist is `docs/RELEASE_GATES.md`. The authoritative checkpoint and run links are in `docs/STATUS.md`.

## 4. Dependency, licensing and platform rules

- The current package is Windows x64. Document the supported Windows baseline accurately; do not claim x86 or ARM64 support without a separate build and acceptance.
- Windows API-set contracts and UCRT are host-provided on the supported Windows baseline; do not ship app-local copies unnecessarily. Test the package after removing them.
- Microsoft Visual C++ runtime files such as `MSVCP140.dll`, `MSVCP140_1.dll` and `MSVCP140_2.dll` require exact source and applicable redistribution-term review. A Microsoft signature is not sufficient. Do not publish while this gate is open.
- Keep Qt/PySide corresponding source, build recipes, CPython distribution/source license distinction, libffi license and third-party notices explicit and hash-verified.
- No unlicensed copying from external repositories. External repositories are read-only.

## 5. Manual download versus automated in-app installation

These are separate trust decisions.

### Manual public download

A manual-download Setup may be considered without Authenticode signing only if all other release gates pass, applicable redistribution terms permit it, the exact hashes and build provenance are published, and release notes prominently disclose that the installer is unsigned and may trigger Windows reputation warnings. Never tell users to disable SmartScreen, Defender or other security controls. A SHA-256 checksum proves byte integrity only relative to the published checksum; it does not independently authenticate the publisher.

### Automated in-app installation

Keep automated installation disabled until all of the following exist:

- Trusted publisher identity and verified Authenticode signature (or an independently provisioned equivalent trust root).
- Official GitHub asset URL, expected channel/version/platform, length and SHA-256 checks.
- Explicit user consent to install, prompt to save work, safe staging, and tested upgrade/failure recovery.
- Preservation of settings and user documents; no silent execution, forced restart or downgrade.

The app remains offline by default. Only an explicit user-triggered update check may contact official GitHub release metadata. Checking, downloading and installing are separate actions; no startup/background request and no telemetry.

## 6. Release procedure

1. Build from the pinned source and record the exact workflow/run/artifact IDs.
2. Run the complete verification suite and independent installed replacement/upgrade acceptance.
3. Resolve source, notice, provenance and redistribution review.
4. Complete native Windows visual acceptance.
5. Upload exact approved Setup, Portable, checksums, standalone converter, corresponding-source bundle, notices and release notes to the correct draft.
6. Re-download or otherwise independently verify staged asset digests. Remove superseded review-only assets only after the replacement is verified.
7. Publish Stable as a normal release and Beta as a prerelease, independently.
8. Verify the public release metadata, tags and actual download URLs. Update `README.md`, `docs/STATUS.md`, issues and this release record with the verified links.

A GitHub Actions upload to a draft is not publication. Never claim a release is public until the public release metadata and downloads are independently verified.
