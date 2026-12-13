# Independent retained offline candidate byte audit

Release-critical companion to #719, #732 and #733. Both builds completed, but their public release gates are still open. Keep the exact existing artifacts; do not rebuild merely to obtain a new review. The new read-only workflow verifies the archived ZIP length and SHA-256, exact five-file inventory and review-only notice, source checkout/tree and branch head equivalence, actual Setup length/digest, producer reports, all 18 synthetic decisions, and the independently extracted offline WebView2, application, agreement and MPL source member hashes. The already reviewed vendor signer is recorded in the source evidence, not freshly revalidated by this script. No Setup or extracted executable is launched. The only retained output is an audit JSON, not an installer or a guest-test authorization.

Source pins are from the successful package job logs and actual GitHub artifact metadata; the PR head vs CI checkout comparisons had no changed files. Exact pin set: Stable 1.0.1 and Beta 1.1.0-beta.3. Archives expire December 27, 2026. A missing, changed, or expired artifact fails closed. No archive rehash or embedded extraction has yet been confirmed at authoring time.

Run the dedicated PR workflow or, from a trusted checkout with authorized GitHub CLI access and trusted installed 7-Zip, use:

```text
python -m unittest scripts.test_audit_retained_offline_candidate
python -m scripts.audit_retained_offline_candidate --channel stable --seven <trusted-7z-path> --output stable-audit.json
python -m scripts.audit_retained_offline_candidate --channel beta --seven <trusted-7z-path> --output beta-audit.json
```

Even a successful audit does not establish a fresh signature validation, actual end-user assent, positive offline installation, skip/install process observations, data preservation, upgrade/rollback, or public/automatic installation approval. The separate independently reviewed guest manifest and operator-controlled two-state acceptance remain necessary. Do not install these review candidates on an ordinary workstation.

Graphify Mano index a2b6e4f consulted (older main index; offline candidate-pair verification context was available but the current retained-candidate packaging and guarded review required exact GitHub source). This audit is intentionally release-only and does not change UX or product files.
