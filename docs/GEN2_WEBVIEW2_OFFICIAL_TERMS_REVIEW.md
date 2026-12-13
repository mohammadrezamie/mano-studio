# Official Evergreen license observation and review

Microsoft documents the Evergreen standalone installer deployment route. The precise download-dialog license text must still be checked for both unchanged December candidates. A third-party historical copy of the non-Fixed WebView2 license (https://scancode-licensedb.aboutcode.org/ms-edge-webview2.html) identifies conditional object-code redistribution, user/distributor terms, direct acquisition, responsibility for claims, trademarks and SmartScreen notices as items to review. It is not authoritative evidence of today's first-party terms. See https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution and https://developer.microsoft.com/en-us/microsoft-edge/webview2/.

This dedicated review-only browser workflow uses the existing locked Playwright dependency, navigates to the Microsoft page and activates only the visible standalone x64 selector in its verified context. It never clicks an acceptance control, attempts to abort executable/archive downloads, and does not distribute candidate files. It fails closed if the current Evergreen license cannot be observed. The exact observed text (if obtained) and hash are short-retention review artifacts; no license acceptance or redistribution approval is inferred. An authorized publisher must independently review the applicable conditions, user notice and agreement mechanism, acquisition provenance, and any additional obligations. An archive alone is not consent or legal clearance. No private CI, frozen binary or release changes. Graphify 0712fcd consulted.

## First official browser attempt and scoped retry

Run 49050863474 failed closed before clicking because multiple visible x64 controls were present. Evidence artifact 16648763270 records no terms observed, acceptance or download. The retry identifies exactly one actionable x64 label in an exclusive card containing the standalone heading, offline description and all three architecture labels, excluding Fixed Version and Bootstrapper. It records counts and matched context, refuses ambiguity and still never clicks a subsequent agreement control. Official page structure confirmed 2026-12-13. No redistribution clearance.


## Third observation attempt — bounded diagnostic capture

Run 49051458610 uniquely identified the standalone x64 card but did not observe the required terms; acceptance and download remained false. Microsoft Learn (https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#offline-deployment and https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy, checked 2026-12-13) confirms the offline bundling route and interactive terms dialog. This retry separates visible dialog text from frame body, observes first-party popup frames as well, normalizes whitespace for section recognition, excludes baseline text, preserves partial recognizable text and bounded frame diagnostics. Read-only request guards reject download endpoints, executable/archive paths and non-read methods; service workers disabled. No second click, no acceptance, no candidate bytes, no publication. 5 isolated text classifier assertions passed; URL guard tests require actual Node runtime and Chromium observation remains pending. A blocked request or changed official dialog must be reviewed, not treated as consent. Graphify main a2b6e4f queried; exact review source inspected.


## Owner-supplied terms received

See [clause-by-clause compliance review](GEN2_EVERGREEN_COMPLIANCE_REVIEW.md). Do not repeat automated observation solely to recover missing text. Review transcription is not independent capture, assent or publication approval. Existing frozen packaging needs a demonstrated agreement and user-notice path.
