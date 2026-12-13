# Guarded offline release handoff — exact current candidates

This handoff is a **review kit, not an installer distribution or release approval**. It uses the two previously independently audited retained candidates, not a rebuild. #734 completed its exact two-channel byte audit; the original logs are transcribed into `release-evidence/retained-offline-byte-audit-20261214.json` with run/job/archive identities, and the staging utility compares the actual audit archive with that transcription before staging. Prior Setup identities are pinned separately from the already published Stable 1.0.0 and Beta 2. Beta 2 is a historical noncompliant package used only as an upgrade predecessor in a runtime-present disposable guest.

## 1. Stage on the trusted review host

Retrieve the exact artifacts before expiry (candidate archives expire December 27, audit archives January 12):
 
| Channel | Candidate ZIP | Independent audit ZIP | Prior Setup |
|---|---|---|---|
| Stable | [16699401987](https://github.com/mohammadrezamie/mano-studio/actions/runs/49167056246/artifacts/16699401987) | [16700555609](https://github.com/mohammadrezamie/mano-studio/actions/runs/49171673107/artifacts/16700555609) | [v1.0.0](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.0) |
| Beta | [16699645068](https://github.com/mohammadrezamie/mano-studio/actions/runs/49167139226/artifacts/16699645068) | [16700237188](https://github.com/mohammadrezamie/mano-studio/actions/runs/49171673107/artifacts/16700237188) | [v1.1.0-beta.2](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.2) |

From the exact repository checkout, with a new output directory:

```text
python -m scripts.prepare_guarded_offline_review_kit --channel stable --candidate stable-candidate.zip --audit stable-audit.zip --prior-setup stable-prior.exe --output stable-review
python -m scripts.prepare_guarded_offline_review_kit --channel beta --candidate beta-candidate.zip --audit beta-audit.zip --prior-setup beta-prior.exe --output beta-review
```

The script verifies the two archive identities, Setup bytes and prior Setup hash, then stages the untouched installers, exact independent audit JSON, known UTF-8 source/project fixtures, and a staging record. It rejects existing outputs; if an error leaves an INCOMPLETE marker, do not use that directory. It does not execute anything, accept terms, modify network settings, create a public release or authorize testing. The draft manifest deliberately fails the actual guest verifier. A reviewer must independently record production agreement review and explicit manual guest-test authorization, prepare a separate manifest using the actual pinned fields and reviewed reference, and verify its digest outside the guest. The publisher's previously recorded assent is not the end user's assent and is not public release approval.

## 2. Clean guest acceptance

Use the merged [guarded operator kit](GEN2_GUARDED_OFFLINE_OPERATOR_ACCEPTANCE.md), schema 5, on two separate disposable snapshots per channel: runtime present and genuinely absent. Stage the reviewed manifest and exact Setup, disconnect the guest vNIC externally and retain independent process observation and screenshots. No ordinary workstation, network or registry changes, silent agreement acceptance, or protection bypass. Run both native smoke orders. Keep failed reports too.

## 3. Upgrade and recovery acceptance (separate third snapshot per channel)

Prepare a third isolated runtime-present guest with the prior public Setup pinned in the staging record. Use only a standard user, approved reviewed inputs, and a disconnected vNIC for the entire observed scenario. Install the predecessor through its normal interactive route; check the registered version and app executable digest against the prior pin. Do not use the historical vulnerable Stable for untrusted files; only the supplied synthetic fixtures. Record the runtime selection, actual registry path, executable digest and network state before each step. The prior and new installers must be the exact staged bytes; do not accept terms automatically.

- Open each external RTL/ASM file and each source .mano, then perform the known CLA/HLT conversion in both directions. Open the circuit .mano, verify SUM=1 and CARRY=0. Use a separate copies directory for any explicit Save As; never overwrite the fixtures. Before upgrade set Persian, light theme, reduced transparency/motion as supported, finish/skip onboarding through the real UI, close/reopen and record actual visible settings. Record any other supported preferences individually; do not write localStorage from a test driver. Save all user-like open work before the upgrade; neither frozen candidate is being certified for automatic unsaved-draft recovery.
- Close the prior app, install the exact candidate interactively in place, personally review its terms and first-use UI, and observe the runtime skip branch. Check candidate version, installed exe and agreement notice hashes against the reviewed manifest. Record whether settings match and reopen all six external fixtures through normal UI, including the Persian filename/CRLF source. Exercise both supported native smoke orders. Test Save As in a separate directory, cancel, and confirmed overwrite with known UTF-8 content.
- For manual recovery, uninstall only Mano, leave shared WebView2 intact, reinstall the exact predecessor and verify its registered version, digest, reopen/translation and saved fixture preservation. For Beta, a separate coexistence test with Stable is required; uninstalling Beta must not change Stable installation or settings. Preserve evidence and discard each snapshot.
- Run the host-side fixture check against copies before and after each operation: `python -c "from pathlib import Path; from scripts.prepare_guarded_offline_review_kit import check_fixtures; print(check_fixtures(Path('fixtures')))"`. Record the actual returned hashes, screenshots, independent hypervisor/vNIC observations and vendor process trace. A matching fixture inventory proves only external file bytes, not internal settings or unsaved drafts. Record every unsupported or failed scenario and never mark it passed by assumption.

No guest tests, full data preservation, fresh publisher signature or release approval are claimed by this kit. Graphify Mano index a2b6e4f consulted; newer source and packaging paths verified directly. Release-evidence-only change; no UI modification or frozen source change.
