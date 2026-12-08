# Stable 1.0.1 — isolated review candidate

This candidate is based on the merged compact ISZ maintenance repair (#474) and pending packaging/identity tools (#475). The proposed patch number 1.0.1 is chosen for the next Gen 2 Stable maintenance candidate; it is not a public release or tag. Version metadata is synchronized only for the desktop package, its Cargo.lock root entry and Tauri main window, preserving the existing Gen 2 identifier and dependencies.

The new same-repository branch-guarded Windows workflow retains the initial Stable exact-pair build and offline WebView2 configuration, checks source/license evidence, builds NSIS, runs real installed and Portable smoke, checks installed executable/Portable equality, and verifies actual executable FileVersion and ProductVersion against source and manifest. It emits version-specific candidate artifacts and hashes with `public_release_approved=false`. The historical v1.0.0 workflow remains unchanged. No write permission or publishing step.

Before release: integrate #475 and independently verify this exact combined tree; inspect actual Setup/Portable evidence, upstream runtime and redistribution notices, disconnected standard-user clean installation with missing WebView2, upgrade from public v1.0.0 with draft/settings preservation, recovery and uninstall. Review authenticity and unsigned warning policy, candidate provenance, hashes and separate promotion workflow. No automatic update eligibility is claimed. The candidate must not replace the frozen public 1.0.0 assets.

## First candidate build failure — 2026-12-08

Run 47992151246 passed core tests but stopped before packaging with `No license text or pinned override for ('mano-studio-gen2', '1.0.1')`. Add the exact version-specific MIT repository-root license mapping, retain all existing registry and missing-license gates, and regress exact SHA-256, incorrect declaration and unreviewed future version rejection. No blanket fallback. Fresh Windows build required; no release candidate artifact from the failed run. Upgrade review #484 must be rebound to a successful replacement run and exact source tree before triggering.
