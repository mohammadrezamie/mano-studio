# Gen 2 v1.0.0 public publication

The initial release is staged independently of the historical Python/Qt drafts.
The `Publish approved Gen 2 v1.0.0` workflow runs a read-only contract test on
its PR. Its write-enabled job runs only after a reviewed, exact-byte
`release-approvals/gen2-v1.json` enters main. No approval file is created by
this preparation PR. Do not copy historical approval or guess any hashes.

The approval must bind the successful five workflow runs, exact release
candidate artifact ID and outer SHA-256, checkout and release-target commits
with identical trees, all six asset hashes, accountable gate reviews, the
owner's separate offline-test waiver, and a disclosure-rich release note.
See `scripts/publish_gen2_v1.py` for the enforced contract. The workflow
downloads and checks every asset, portable manifest and source archive,
then creates a fresh draft, verifies remote asset digests, and publishes
only that draft. Historical drafts are untouched. Failed partial staging
requires inspection, never an overwrite or deletion. The release tag must
point to the approved source tree. No signed automatic update authorization.

After a successful public release, independently check public downloads and
update the main README and download ledger with permanent GitHub Release URLs.
Until then, do not claim v1.0.0 is downloadable as a public release.
