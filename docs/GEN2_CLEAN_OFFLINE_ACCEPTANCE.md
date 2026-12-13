# Clean disconnected Windows acceptance kit (review only)

Both frozen December candidates passed hosted native install/upgrade/uninstall, Persian export, sampled preference preservation and manual recovery. A machine with WebView2 already installed cannot qualify missing-runtime bootstrap. This kit is **not yet executed in a clean guest**. Never run on a physical host or ordinary workstation; do not uninstall WebView2, edit its registry, disable security software, or disconnect the host's network.

Use two independent disposable Windows x64 VM snapshots, one per channel, with no registered/runtime files, no prior Mano Studio installation, and a standard non-elevated guest account. Windows 11 normally includes the runtime; use an appropriate clean Windows image with legitimate licensing. Stage the reviewed candidate Setup and script before disconnecting; download only from the repository's exact candidate Actions artifacts (Stable run 49040225524/artifact 16645148990; Beta run 49037999888/artifact 16644522670). Keep the guest virtual network adapter disconnected at the hypervisor throughout. The conservative read-only guest checks reject active adapters/default routes, known runtime registry versions and residual directories. These are supporting observations, not proof of hypervisor isolation; the operator must independently record the snapshot and disconnected vNIC before/after. Do not spoof registry values or override WebView2.

Example, from the disposable guest only:

```powershell
.\gen2-clean-offline-acceptance.ps1 -Channel stable -Setup C:\review\candidate.exe -Evidence C:\review\stable-offline.json -GuestConfirmation DISPOSABLE-OFFLINE-GUEST
```

Repeat with beta in a separate clean snapshot. Preserve the resulting JSON, including failure, outside the guest before discarding it. The script runs only exact frozen Setup and verifies the registered executable hash before native smoke and app uninstall. It never uninstalls the shared runtime or changes network settings and makes no web requests. The guest script rejects elevated tokens and tokens containing the Administrators group SID, including filtered administrator tokens. This is a token observation, not an independent account-membership audit; record actual account type separately. No automatic update, redistribution or publication approval. Review report and operator evidence before accepting the offline gate. If conservative checks reject a legitimate guest, record the reason rather than bypassing them.

Official Microsoft detection and offline deployment reference: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#detect-if-a-webview2-runtime-is-already-installed . The official deployment instructions describe bundling the standalone installer, but applicable Evergreen download-dialog terms are separately pending. Graphify 25a8c28 main-only consulted; exact December candidate hashes and native test command checked. This kit is not a request to modify the user's actual laptop.

## Independent report checks and channel-specific native smoke

The frozen Stable source implements only --smoke-test, while Beta supports the additional --smoke-expect-package=nsis-registered assertion. The script now uses the correct invocation in each lane and records the actual installed executable hash, registered version, positive runtime registry versions and exact external fixture hashes. The native package assertion is expected only in Beta. The common external fixture is literal UTF-8 AC <- 0. Review both guest JSONs with `python scripts/verify_gen2_clean_offline_reports.py --stable stable-offline.json --beta beta-offline.json`. This checks internal consistency and exact candidate identity, not proof of actual VM isolation or standard account membership; its output explicitly leaves those reviews and release approval false. Synthetic mutation tests are included, never presented as a real guest test. First syntax review 49049633921 succeeded. Graphify 92ff61d consulted; Microsoft registry detection and exact candidate source checked again. Separate current official license review #677 remains open.

The focused report tests passed 49051601312, but general pytest collection 49051601302 failed on both operating systems because the test imported its sibling as a top-level module. Use a package-qualified import and invoke unittest from the repository root, preserving all assertions. This is a test harness correction, not new guest evidence.

## Schema 2 — evidence boundaries and exact guest provenance

The current kit supersedes the older expired December 5 preview runbook (#348); use the exact two candidate inputs above, each in a separate clean guest. The report now pins the candidate source tree and artifact ID in addition to the candidate head and Setup/installed executable SHA-256. It records the guest manufacturer/model and eight ordered read-only network observations (preflight, immediately before/after install, native smoke and uninstall, and final completion). A nonzero adapter or default-route count fails the run. The report verifier rejects missing, reordered, nonzero or non-integer observations, wrong provenance, unrecognized guest identity and obsolete schema 1. It still cannot independently prove hypervisor isolation, actual account membership, or the absence of all network traffic. Do not edit the report to make it pass. Preserve failed reports as well as operator evidence. No real guest run, runtime mutation, release or installer approval is performed by the synthetic checks.

## Frozen archive retrieval and independent preflight — 13 December 2026

Both exact artifact records were read back from their successful candidate workflows on 13 December. They are review artifacts, not public Releases; GitHub authentication may be required.

| Channel | Exact artifact | Archive bytes | GitHub expiry (UTC) |
|---|---|---:|---|
| Stable | [16645148990](https://github.com/mohammadrezamie/mano-studio/actions/runs/49040225524/artifacts/16645148990) | 311694821 | 2026-12-26 23:48:36 |
| Beta | [16644522670](https://github.com/mohammadrezamie/mano-studio/actions/runs/49037999888/artifacts/16644522670) | 312745393 | 2027-01-11 23:21:13 |

Both were non-expired at observation. Preserve the exact original outer archives before expiry in an authorized private review location, not a public mirror. Verify on a trusted review machine from the repository root:

```text
python -m scripts.verify_gen2_frozen_archives --stable stable-artifact.zip --beta beta-artifact.zip
````

This streams the pinned archive length/digest, requires each exact named Setup and Portable member and verifies each pinned inner digest, without extracting or running any file. The outer archive identity is checked again after member inspection. A re-zipped directory is not the original artifact and must be rejected. The output is integrity evidence, not authenticity, independent guest evidence, legal clearance or release permission. Only then stage the exact Setup for the disposable guest test described above. Keep the original archive and report; never substitute a rebuild when an artifact expires. Synthetic unit tests exercise duplicate, missing, wrong and empty members, and outer identity failures; they do not prove a real archive was read in this turn.

Microsoft's current deployment documentation still describes offline standalone bundling (https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution and https://learn.microsoft.com/microsoft-edge/webview2/concepts/platform-components). This is not a substitute for the applicable first-party license text; #677 remains blocked. Graphify 23ac478 main index consulted for the existing offline report verifier; exact candidate workflows, API artifact metadata and historical independently recorded digests reviewed. No UI change is warranted for this release-evidence-only package.
