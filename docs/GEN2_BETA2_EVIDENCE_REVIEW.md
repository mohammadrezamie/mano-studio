# Beta 2 independent release-input verification

This review-only tool is separate from the frozen Beta 2 candidate. Graphify identified the previous exact coexistence and publication scripts (index `1e1d36a`); the exact current main source and first candidate results were inspected. The new verifier accepts explicit immutable head/run/artifact identifiers, requires eight completed successful workflows, binds checkout tree and artifact digest, checks sidecars, Portable manifest and every payload byte, MPL source, installed executable digest, and honest unperformed native acceptance flags. Stable and Beta 1 are pinned to their public Setup and application digests. It stages the three installers for a later isolated upgrade/coexistence test; it does not execute them or publish anything.

Run synthetic tests from the repository root:

```sh
python -m unittest discover -s scripts -p test_verify_gen2_beta2_candidate.py
```

Only after all exact candidate workflows pass, obtain the package artifact ID from the dedicated run and invoke:

```sh
python scripts/verify_gen2_beta2_candidate.py --head <40-hex-head> --run <package-run-id> --artifact <artifact-id> --stage <new-directory>
```

Requires authenticated read-only GitHub CLI access to Actions artifacts. The staged evidence explicitly does not authorize publication or automatic install. Use only a disposable Windows environment for the three exact installers; verify Beta1 → Beta2 update in the same default Beta path, Stable unchanged, original external documents and per-channel state preservation, uninstall isolation, and rollback/recovery separately. Hosted tests do not establish disconnected missing-runtime bootstrap, interactive native file dialogs or redistribution clearance. No prior public release is modified. No scheduled or release-writing workflow is added.

## Hosted upgrade harness

The new Windows workflow is dormant until a separate review branch named `test/gen2-beta2-exact-upgrade` supplies an immutable head/run/artifact input record with publication approval false. It requires a fresh hosted Windows runner and all eight candidate checks. The harness verifies actual installer bytes again, installs Stable and Beta1 at their default paths, verifies registered application hashes and launches each, upgrades Beta1 in place to Beta2, verifies the same install path and registry identity, checks Stable before and after the upgrade, runs both Beta2 native smoke orders, checks three external fixture files byte-for-byte, and verifies Beta removal preserves Stable. It records only these results; the fixture files are not proof of actual application document editing or settings migration. Settings isolation, rollback, native modal acceptance and disconnected installation remain explicitly unperformed. No real user machine or private data is used. Workflow execution is pending verified candidate artifacts. The synthetic verifier suite passed on the first revision; repository pytest collection exposed a module import mismatch; package-aware imports now support both CLI and pytest/unittest.
