# Stable 1.0.0 → 1.0.1 hosted upgrade probe

Review-only, stacked on candidate #483. The public v1.0.0 Setup asset (ID 838249024, release ID 470656723) was checked through GitHub Releases metadata: 304235295 bytes, SHA-256 9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0. Use only those exact previous bytes and the SHA-256 of the separately qualified candidate Setup.

On a disposable hosted Windows runner, after obtaining both exact installers:
```powershell
./nextgen/desktop/stable_upgrade_probe.ps1 -PreviousSetup $previous -CandidateSetup $candidate -CandidateSha256 $verifiedCandidateHash -Evidence $reportPath
```

The probe installs the previous release, checks Windows fixed executable versions and native smoke, installs the candidate over the same installation without uninstalling first, checks the new executable version and native smoke, verifies an external saved RTL document's bytes, and uninstalls. It is not a clean disconnected VM test, a missing-WebView2 test, a real user-profile settings migration test, or a rollback/recovery test. The existing editor session draft uses sessionStorage and is documented as tab-reload recovery only, not durable document storage; do not claim unsaved drafts survive a process restart. The script does not read or modify a real user's existing installation and is intended only for a disposable hosted runner. No release approval, signature or automated install eligibility is implied.

This branch does not alter the currently running candidate workflow. The probe has not yet been executed; wire it to exact candidate artifacts after review and retain its report with source/asset provenance. No public asset changes.
