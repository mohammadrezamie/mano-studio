# Gen 2 disconnected Windows installation evidence

This is an evidence-only acceptance route, not a release workflow. The hosted
WebView2 flags probe (#313) did not establish actual network isolation. Browser
loopback preflight and hosted installed smoke do not replace a disconnected
Windows 11 installation.

## Preparation

- Wait for a reviewed exact security-fixed Setup/Portable pair, including the
  Monaco DOMPurify remediation in #347. Do not use the older #342 artifacts as
  evidence of the security fix.
- Independently verify the outer GitHub artifact ZIP digest and the inner Setup
  executable SHA-256 against the exact workflow evidence, checkout and tree.
  Obtain the expected installed executable SHA-256 from the exact Setup's
  separate hosted installed review, not from Portable or from the offline
  installation being assessed.
  Transfer the reviewed ZIP and script through an offline transfer mechanism.
  Record source commit/tree separately; the Setup ZIP itself does not attest
  its source.
- Create a disposable Windows 11 x64 VM and a fresh non-administrator account.
  Take a clean snapshot. Disconnect the VM's network adapter at the hypervisor
  before starting; do not reconnect while testing. Record whether WebView2
  Runtime was already installed. An offline install over a pre-existing runtime
  does not establish offline bootstrap of a missing runtime.
- Use 64-bit Windows PowerShell under that standard account. Do not weaken
  execution policy, Windows reputation protection or certificate settings.

## Execute

Run nextgen/release-checks/verify_disconnected_setup.ps1 with the parameters
ArtifactZip (local verified ZIP), ArtifactSha256 (outer digest), SetupSha256
(inner executable digest), InstalledExecutableSha256 (independently pinned
installed executable digest), SourceCommit and SourceTree (40 hexadecimal
digits each), EvidenceDirectory (local directory for the JSON report), and the explicit
ConfirmDisposableDisconnectedVm switch.

The script refuses administrator accounts, non-Windows-11 environments, an up
network adapter, a default route or a digest mismatch. A mismatched installed
executable is rejected before either smoke process can start. It checks adapter and
route state before/after install, each native smoke process and uninstall.
No network, firewall, account or trust settings are changed. Network snapshots
are not continuous packet-level evidence; the hypervisor disconnect is a
separate tester attestation. An unavailable adapter/route query is failure, not
a reason to skip isolation. A pre-existing WebView2 runtime is not removed.

The script exercises a fresh installed WebView profile and the existing actual
native engine smoke in both export orders. A nonzero exit, timeout, PID-specific native smoke failure diagnostic, or
failed final network snapshot blocks acceptance. A zero exit code alone is
not enough. The report's completed flag must be true. Failed runs preserve
the disposable workspace; successful runs remove only their own temporary
workspace. Preserve the evidence JSON and exact build provenance; on failure,
discard the disposable VM rather than repeatedly running a partial installation.

## Frozen candidate: verified hosted package pair (5 December 2026)

Use only this exact pair for the next disconnected acceptance session. Both
packages came from checkout `389bcb41a89076433026f904a2e96bd77ffa9514`, tree
`0bb505a003b43c32c17fa365ae6854bfa3fa014f`, and all six #358 workflows passed.
The [hosted native review](https://github.com/mohammadrezamie/mano-studio/actions/runs/47553956876)
passed both normal-launch jobs; the guided input readback succeeded on attempt
one in each. This is not disconnected acceptance.

| Evidence | Exact identity |
|---|---|
| [Setup ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/47524339094/artifacts/15935495069) | `ef805303a97d423ba8f3b08b764906d13659d866549cda4ec250a5b1cd10f7b8` |
| Setup executable SHA-256 | `e5afaef5652eabf6477a3218556ac4daceac78525bd2650a91ed4bc5140e5fb8` |
| Installed executable SHA-256 | `9cbbe420f4821dd1216a647ce158c90b0de3be5510b13f00f7d2fc056ed60ae7` |
| [Portable ZIP](https://github.com/mohammadrezamie/mano-studio/actions/runs/47524339138/artifacts/15935016837) | `5677cd0944147e5db2824d0580834364f662e50bc24a5cf6824ac3eae52be2e9` |
| [Packaging evidence](https://github.com/mohammadrezamie/mano-studio/actions/runs/47524339094/artifacts/15935275677) | `f2dfa4b22a33e2aed2d6e51c0281afc3266b922fb63aff76d03e65e2551d97e0` |
| [Installed UI report](https://github.com/mohammadrezamie/mano-studio/actions/runs/47553956876/artifacts/15946089600) | `52130e94b12997991a10a21d5293be930d1679a0143ea7dc1fd87da465e6d048` |
| [Portable UI report](https://github.com/mohammadrezamie/mano-studio/actions/runs/47553956876/artifacts/15947022133) | `a1f53ba3c95f2cd1805ef737dd202ec7da7cf228badbaf3ff9feea86d11babdf` |

GitHub sign-in is required. Setup expires 8 December 2026 at 13:35:36 UTC;
Portable expires at 13:23:58 UTC that day. Verify hashes before transferring
the files into the disposable VM. If expired, do not substitute a different
build under these pins.

From the directory containing the reviewed script and renamed, unmodified
outer ZIP in the disconnected standard-user VM, run:

```powershell
.\verify_disconnected_setup.ps1 `
  -ArtifactZip '.\setup-artifact.zip' `
  -ArtifactSha256 'ef805303a97d423ba8f3b08b764906d13659d866549cda4ec250a5b1cd10f7b8' `
  -SetupSha256 'e5afaef5652eabf6477a3218556ac4daceac78525bd2650a91ed4bc5140e5fb8' `
  -InstalledExecutableSha256 '9cbbe420f4821dd1216a647ce158c90b0de3be5510b13f00f7d2fc056ed60ae7' `
  -SourceCommit '389bcb41a89076433026f904a2e96bd77ffa9514' `
  -SourceTree '0bb505a003b43c32c17fa365ae6854bfa3fa014f' `
  -EvidenceDirectory '.\acceptance-evidence' `
  -ConfirmDisposableDisconnectedVm
```

Record the runtime's initial availability separately. Preserve the resulting
report and the manual checklist below; a passing report applies only to
this exact package, not subsequent development builds.

## Separate manual evidence

On a second clean snapshot, install the same exact Setup normally, launch with
no smoke arguments, exercise English and Persian onboarding, RTL/ASM
translation, circuit import/export, the native Save dialog checklist and
uninstall. Record Windows build, package hashes, actual runtime availability,
tester and date. Use synthetic data only. Repeat migration and rollback on
separately qualified old/new packages. A missing-runtime bootstrap test requires
its own genuinely clean supported VM; do not remove system WebView2 from a real
Windows workstation.

Neither successful script execution nor prior hosted modal evidence alone
qualifies a public release. Complete publisher/redistribution and dependency
notice review under #246. No physical VM run is claimed by this draft.


## Current security-fixed December 12 candidates (supersedes historical package pins above)

Use a fresh disposable standard-user VM snapshot **for each channel** with no
installed Evergreen runtime, disconnected at the hypervisor before execution.
Do not uninstall Windows WebView2 or change the real machine's security settings.
Registry snapshots in the official Evergreen client ID under both registry hives
and views must report absent before and present after installation. These are
registry-based observations plus actual native smoke, not a continuous packet
capture or full physical disk inventory. Missing-runtime bootstrap is only marked
true after both smoke orders, uninstall and final network checks succeed, with
the explicit missing-runtime option. No manual UI or public approval is inferred.

| Channel | Exact ZIP (sign-in required) | Expiry UTC |
|---|---|---|
| Stable 1.0.1 | [16645148990](https://github.com/mohammadrezamie/mano-studio/actions/runs/49040225524/artifacts/16645148990) | 2026-12-26 23:48:36 |
| Beta 2 | [16644522670](https://github.com/mohammadrezamie/mano-studio/actions/runs/49037999888/artifacts/16644522670) | 2027-01-11 23:21:13 |

The companion wrapper pins each exact archive, versioned Setup filename, inner
Setup and installed executable SHA-256, checkout and tree from the independently
audited December evidence. It does not retrieve the archive over the network.
Copy both scripts and the unchanged ZIP to the disconnected VM; run, e.g.:

```powershell
.\verify_december_candidate_offline.ps1 -Channel stable -ArtifactZip '.\stable.zip' -EvidenceDirectory '.\stable-evidence' -ConfirmDisposableDisconnectedVm
```
Use -Channel beta on a separately restored clean snapshot with the Beta archive.
The previous expired preview is historical, not a substitute. See the official
registry detection documentation at https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#detect-if-a-webview2-runtime-is-already-installed
and the December consolidated native evidence on main. The new isolated guard
tests cover absent/present/incomplete registry observations and missing/duplicate
versioned Setup names, and parse the wrapper. Actual PowerShell CI and a real
missing-runtime VM execution are pending; no installation claim. Graphify main
a2b6e4f queried and exact source and release evidence inspected.

The first exact guard run 49107001235 stopped at PowerShell parsing because a source transformation accidentally inserted a duplicate suffix at the new filename parameter regex. The corrected file contains one parameter block and one copy of each guard, and future parser failures report line/message explicitly. No installer ran. A fresh exact guard run is required.


## Guarded agreement candidates — consolidated final acceptance path

The new review Setup deliberately refuses /S, /P and /UPDATE before installing anything. The old frozen-candidate wrapper is historical; **do not use it to qualify a changed guarded candidate.** The generic verifier now has an explicit -InteractiveAgreement route requiring an independently reviewed, exact agreement file and SHA-256 from the final package evidence, with draft markers rejected. Use the final actual artifact/Setup/installed executable/source/tree hashes and -RequireMissingRuntime. It launches only the normal Setup UI with the isolated /D destination, not any silent or assent argument. The human tester makes their own choice; cancel if they disagree. No assistant, script or CI accepts actual Microsoft terms on another person's behalf. A completed process is insufficient: separate human observation of unchecked Setup agreement and first-use gate is recorded, followed by network re-checks. Before the native 60-second smoke, a normal app launch lets the tester review the first-use screen and close it using the same fresh isolated WebView profile. The installed notice text digest must match the independent reviewed agreement; use -InstalledAgreementRelativePath only for the exact staged notices path. Both existing native smoke orders and uninstall are retained. External synthetic source/document bytes are checked at each phase; not a claim of full application settings/draft migration. No trust/network settings change.

Run only after the actual final candidate and terms are qualified for human review, on a fresh genuinely disconnected standard-user Windows 11 VM per channel. Obtain the exact final values from the consolidated build evidence, not the historical pins. The review-only draft in #701/#702 is not acceptable as the final agreement. A nonzero process exit, missing human observation, draft/incorrect agreement, missing runtime, source digest or fixture mismatch, or failed isolation snapshot stops the run. The report distinguishes human observations, actual native smoke, sampled external bytes, and publication approval (always false). Separate actual upgrade/rollback and full data preservation remain required. No physical VM run has occurred. New PowerShell mocked tests exercise both launch paths, draft/missing/hash guards, human observation and network rejection, no-argument normal launch, and synthetic fixture mismatch. Existing test results remain historical; fresh guard CI needed. Graphify consulted and exact guarded candidate Tauri config and native 60-second startup probe inspected.
