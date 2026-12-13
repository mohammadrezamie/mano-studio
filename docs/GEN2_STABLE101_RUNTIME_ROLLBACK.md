# Stable 1.0.1 exact runtime and manual recovery review

This review-only bundle preserves candidate head 3a75c796d972e60a9c43f4604350f97c568194df, source tree a4955f35a93b4422ff44e768e7018fa68a9bfa61, build 49040225524, artifact 16645148990. The successful production native Save As driver from #665 is unchanged. The prior successful Beta2 runtime inspection #661 supplies the exact extraction method. The candidate Setup must be unsigned as previously qualified; Microsoft runtime must have a valid Microsoft Authenticode signature and timestamp. Record whether the extracted installer is byte-identical to the independently inspected Beta2 runtime. An extracted Microsoft binary is never executed or uploaded by this identity review.

The separate installed test exercises prior Stable install, sampled Persian preference persistence, in-place candidate upgrade, actual Persian Save As/cancel/overwrite, and manual recovery by uninstalling the candidate then reinstalling the independently verified public Stable 1.0.0. Require exact registered path/version, unchanged external fixtures and exact saved native output, sampled prior preferences and complete cleanup. This is not a forced downgrade, automatic rollback, unsaved draft recovery or full migration test. No application source or frozen binary modifications.

## Distribution review checkpoint

Official Microsoft documentation checked 13 December 2026:
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#offline-deployment — documents bundling the Evergreen standalone installer with the application installer and running it if the Runtime is absent.
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/evergreen-vs-fixed-version — identifies the runtime as redistributable and the Evergreen runtime as automatically updated independently of the app.
- https://developer.microsoft.com/en-us/microsoft-edge/webview2/#download-section — identifies the architecture-specific standalone offline installer.
- https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy — points developers to the download-dialog license terms and describes runtime data collection.

This confirms the deployment model, not blanket legal clearance. The exact applicable Evergreen download-dialog terms have not been independently obtained from the first-party download dialog in this review. A Fixed Version license is not substituted. No redistribution or publication approval. No claim that WebView2 itself makes no independent network requests. Separate clean disconnected bootstrap and full data-preservation gates remain open. No signed automatic install. Graphify 27b64ac main-only index consulted and exact candidate/review source inspected. Results pending.
