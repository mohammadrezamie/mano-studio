# Verify a landed Gen 2 Beta Setup engineering artifact

Use this offline, read-only preflight for a normal successful **push** run of
the Windows packaging workflow on `develop/nextgen-v2`. It does not pair
artifacts from different builds. The [PR preview-pair check](GEN2_CANDIDATE_PAIR.md)
covers the separate pull-request Setup and Portable workflow.

1. From the official repository, retain the original packaging workflow run,
   the `package` job record from that exact run attempt, and both selected
   artifact records from the run's artifact list. Put the four JSON records
   into one object under `run`, `job`, `setup` and `evidence`. Obtain the job's
   original log separately. Do not rely on records supplied with the binaries.
2. Keep the two original GitHub Actions wrapper ZIPs: the Setup and its
   packaging evidence. Do not unpack or re-zip them for the preflight.
3. Independently review the landed commit and its tree on GitHub, and have
   those exact Git objects in the selected local clone. Do not supply IDs
   taken only from the package or its manifest.

```sh
python nextgen/audit/gen2_landed_setup.py \
  --source-repo . --checkout LANDED_SHA --tree SOURCE_TREE_SHA \
  --metadata github-metadata.json --setup setup-wrapper.zip \
  --evidence setup-evidence-wrapper.zip --setup-log windows-package.log
```

The check binds the same repository, branch, source tree, Windows job and run
attempt. Both artifacts must have been created during that job after its
install/launch/uninstall step. It checks wrapper and Setup hashes, the job's
recorded checkout, both build lockfiles, and the hosted installed application's
digest and size tied to that Setup. The Setup PE can be an x86 NSIS stub even
when the installed app is x64. PE certificate-table presence is not signature
verification.

**Limits:** This does not execute the installer, independently extract the
installed executable, prove the package came from a trusted publisher, prove a
Portable partner matches, or qualify a release. The hosted install differs from
clean offline Windows 11 acceptance, real interactive Save As, real migration
and rollback, and verification of final signed public downloads. Do not change
the Stable download link from this report.

Regression suite: `python -m unittest discover -s nextgen/audit -p 'test_*.py'`.
