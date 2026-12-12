# Stable 1.0.0 → 1.0.1 hosted upgrade probe

Review-only, stacked on candidate #483. The public v1.0.0 Setup asset (ID 838249024, release ID 470656723) was checked through GitHub Releases metadata: 304235295 bytes, SHA-256 9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0. Use only those exact previous bytes and the SHA-256 of the separately qualified candidate Setup.

On a disposable hosted Windows runner, after obtaining both exact installers:
```powershell
./nextgen/desktop/stable_upgrade_probe.ps1 -PreviousSetup $previous -CandidateSetup $candidate -CandidateSha256 $verifiedCandidateHash -CandidateExeSha256 $verifiedExeHash -Evidence $reportPath
```

The probe installs the previous release, checks Windows fixed executable versions and native smoke, installs the candidate over the same installation without uninstalling first, checks the new executable version and native smoke, verifies an external saved RTL document's bytes, and uninstalls. It is not a clean disconnected VM test, a missing-WebView2 test, a real user-profile settings migration test, or a rollback/recovery test. The existing editor session draft uses sessionStorage and is documented as tab-reload recovery only, not durable document storage; do not claim unsaved drafts survive a process restart. The script does not read or modify a real user's existing installation and is intended only for a disposable hosted runner. No release approval, signature or automated install eligibility is implied.

This branch does not alter the currently running candidate workflow. The probe has not yet been executed; wire it to exact candidate artifacts after review and retain its report with source/asset provenance. No public asset changes.

## Exact artifact workflow

The label-triggered read-only workflow is bound to PR #484, same-repository QA branch, candidate run 47992151246 / head 050b4740 and source tree 73f2d8a7. It refuses to run against unfinished/failed or expired artifacts, requires candidate qualification and checksum consistency, and checks the upgraded installed executable against the exact qualified Setup/Portable pair. The runner must identify itself as GitHub-hosted Windows. After candidate success, apply the existing `track: stable` label to #484 to run this isolated probe (remove/reapply for a new trigger if necessary). Do not apply before success. This is hosted upgrade evidence only; no promotion or automatic installation permission.

## Candidate failure and replacement — 2026-12-08

The initial run 47992151246 failed at the exact MIT license mapping for the new desktop version; no executable artifact was produced. #483 fixes the mapping without relaxing license checks. The workflow now pins replacement run 47993234202, head 6ae12de4714e43e82c1cda9814b70c14a0644546 and tree eb0be212a07b6d2a352014300e8c99f5a33a4737. Do not trigger until the replacement build succeeds. The previous push-event workflow record 47993025794 failed without any jobs; it is not an executed upgrade test. The intended label event still requires confirmation.

## Activation repair — 2026-12-09

Run 47993234202 succeeded and produced exact candidate artifact 16138399067 (archive SHA-256 d87afeaf51c077034a5934509e5374b97ead5874f3c55c6a269a29adba9882fc). The label is present on #484, but no label-event job was observable. The workflow now also accepts ordinary PR synchronize/open/reopen events and checks the existing label and all same-repository/candidate guards. Rebuild the corrupted PowerShell parameter declaration from the original single-copy script and check PowerShell parser errors before artifact download. This does not rebuild or modify the qualified candidate. Actual hosted upgrade evidence remains pending.

## Remediated candidate requalification

Exact security-maintenance head `3a75c796d972e60a9c43f4604350f97c568194df` passed all three applicable workflows including run 49040225524. Artifact 16645148990, SHA-256 `1013c2139447363c752f6bb506e38bde04e0700f0bdc060f71cd4605e05cc800`, source tree `a4955f35a93b4422ff44e768e7018fa68a9bfa61`. Rebind the existing isolated probe to these bytes; retain original review history. Verify downloaded archive digest independently, both package checksum sidecars, corresponding source, Portable file inventory and exact prior and new executable hashes. No old successful result reused. Hosted explicit-directory upgrade only; no full default-profile settings, rollback, clean disconnected or automated installation acceptance. Graphify consulted, index 6b8da4b. Public files unchanged.
