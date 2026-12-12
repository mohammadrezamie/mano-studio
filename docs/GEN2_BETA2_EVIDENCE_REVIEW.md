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
