# Operator-driven guarded offline acceptance (new production candidates only)

The earlier frozen-candidate kit uses silent Setup and cannot exercise the new guarded interactive installer. This separate kit runs only in an explicitly disposable, disconnected Windows x64 VM with a standard non-admin account. It does not automate legal agreement acceptance, registry modification, networking changes, WebView2 removal or production release promotion.

**No authorized manifest exists yet.** The current #701/#702 packages contain draft terms and are not permitted positive-install inputs. Before use, obtain separately reviewed production agreement and publisher distribution decision, an exact correctly versioned offline package and artifact, independently verified source/tree/Setup/exe/runtime/agreement SHA-256, actual production notice `notices/Evergreen-Agreement.txt`, and an explicit manual guest-test review record. The production agreement must be the same text as the installed notice. Keep the final candidate bytes in a permitted review location. Do not use a historical Beta tag.

The separate reviewed manifest (schema 1, scope `operator-reviewed-production-offline-guest`) must contain channel, version, candidate_head, source_tree, candidate_artifact_id, setup_sha256, exe_sha256, runtime_sha256, agreement_sha256, native_package_assertion, review_reference (exact owner review issue/PR URL), production_agreement_reviewed, manual_guest_test_authorized, publication_approved (false). A manifest is a record of prior actual authorization, not authorization inferred from booleans. Review its provenance and SHA-256 outside the guest before staging it. No example approved manifest is provided.

Use two independent snapshots for each channel: a genuinely runtime-free Windows guest and a guest with a suitable registered runtime and matching actual browser executable. Stage files first, disconnect the virtual NIC at the hypervisor, retain separate external observer evidence (snapshot identity, vNIC state, standard account, Setup detail branch, actual vendor installer process trace or equivalent independently observed evidence, first-use UI screenshots). The runner samples guest adapter/route state, registry and runtime executable hashes/modified timestamps. Unchanged snapshots alone do not prove that the vendor process did not execute; external process observation is required for the skip claim. Do not disable protections or falsify registry values.

Run the script locally in each guest (PowerShell x64, standard user) with the actual independently reviewed manifest digest and unique snapshot ID:

```powershell
.\gen2-guarded-offline-operator.ps1 -Manifest C:\review\manifest.json -ManifestSha256 <reviewed-sha256> -Setup C:\review\Setup.exe -InitialRuntime present -SnapshotId <unique-snapshot-id> -Evidence C:\review\present.json -GuestConfirmation DISPOSABLE-OFFLINE-GUEST
```

Repeat with absent and another snapshot ID. The operator reads and chooses on the actual interactive Setup and first-use pages. Decline or cancellation is not a successful acceptance. Do not select automatic app launch at Setup Finish. The tool verifies installed bytes and agreement notice, operator-reported prerequisite branch and first-use translation, native smoke in both default Assembly-first and explicit RTL-first orders, application uninstall, shared runtime preservation, and an external synthetic source fixture. If any failure occurs, retain the evidence and discard the guest snapshot.

After copying both reports out, run from repository root:

```text
python -m scripts.verify_guarded_offline_guest_pair --manifest manifest.json --present present.json --absent absent.json
```

The schema-5 verifier requires both native orders and their separate before/after network observations. It checks report consistency and identical exact candidate identity, rejects reused snapshots and runtime changes on skip/uninstall, and explicitly leaves independent process trace/hypervisor review, publisher assent and publication false. It is not proof of actual VM isolation, legal review or an actual guest test. Upgrade/rollback and full data preservation remain separate acceptance tasks. No real guest run performed by this change.

Microsoft documents the bundled standalone installer/detection/conditional execution flow: https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution#offline-deployment . That is deployment guidance, not acceptance of legal terms. Graphify Mano index a2b6e4f and exact historical kit/guard sources reviewed.

## Runtime selector hardening

The guest now checks the same two x64 installer registry views in machine-first order, with an actual executable under the corresponding machine or current-user runtime root. Alternate registry views remain part of the absence inventory, but do not prove eligibility. Reject local reparse-point ancestors and historical Stable tags; compare the registered install path using Windows case-insensitive semantics. This is a guest-side check only, not independent hypervisor or process trace evidence. No production authorization or guest run created. The reviewed installer minimum version is unset; re-review this selector if the production package sets a minimum. Graphify Mano consulted.

Guest report schema 4 now carries runtime executable scope, with the independent verifier applying the exact same machine-first selection. It rejects duplicate or malformed versions, paths and timestamps and mismatched scope, even when the report repeats the same invalid snapshot at every stage. Schema 3 reports cannot be silently upgraded. Synthetic mutation tests cover incorrect registration views, stale machine precedence, user fallback, malformed records and old schemas. No actual guest report exists yet.
