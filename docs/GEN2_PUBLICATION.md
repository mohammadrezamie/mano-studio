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

## Exact draft recovery — 5 December 2026

Run 47569081807 uploaded all six approved files to draft ID 470656723, but GitHub returned 404 when looking up an unpublished release by tag. Independently verified all six remote asset digests, the target commit and unpublished state through its numeric ID. Resume only this explicitly pinned draft after revalidating all original evidence and its exact notes, complete uploaded asset inventory, and target. No replacement, re-upload, deletion, or rebuild. Draft lookup by numeric ID also applies to newly created drafts. The initial manual unsigned release scope is unchanged. See [Windows signing plan](WINDOWS_CODE_SIGNING.md) for a genuinely trusted publisher signature on future packages.
