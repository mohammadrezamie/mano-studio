# Independent Beta 2 review-artifact verification

Companion to #620, based on 9d96b8eea07efb487550ca82ed4748b6be148435. The exact Beta identity and upgrade workflow was running when this was prepared; archive contract and locked React build had passed, Windows build and upgrade/rollback were not yet qualified. Do not replace that candidate or treat an in-progress job as success.

The new offline verifier reads the unmodified Actions artifact wrapper, actual GitHub API run/artifact records, real job log and a trusted local Git clone. It binds the reviewed head, explicit merge base, exact checkout/tree and recorded source; checks the outer GitHub digest, bounded archive inventory, duplicate JSON keys, exact Setup/Portable checksums, PE architectures, matching installed executable bytes, prerequisite text and nested Rust/npm license inventories. Required hosted gates and explicit missing gates must retain their exact Boolean values. This is an unsigned engineering review, not cryptographic publisher authentication, independent execution of the reported Windows checks, or public approval.

Run from repository root with Python 3.13 (standard library only):

```sh
python nextgen/audit/gen2_beta2_review.py --source-repo . \
  --artifact review.zip --metadata api-records.json --job-log review.log \
  --base FULL_BASE_SHA --head FULL_HEAD_SHA --checkout FULL_CHECKOUT_SHA --tree FULL_TREE_SHA
python -m unittest discover -s nextgen/audit -p 'test_gen2_beta2_review.py'
```

Metadata is a JSON object with `run` and `artifact` values containing the actual GitHub API objects, not reconstructed success claims. Save the original Actions ZIP (not a re-zipped directory), fetch the exact tested Git merge object and head into the trusted clone, and use the exact hosted job log. A different checkout/merge base, expired artifact, mismatched digest, missing notice, false hosted gate or inflated approval claim fails closed. No files are extracted, executed, published or modified by the verifier. Synthetic tests exercise valid records and adversarial mutations; they are not actual release evidence. Graphify was queried; its main index is stale relative to Beta, so exact branch source was inspected. No additional dependencies or public release changes.


## Independent source-notice binding and direct regression workflow

The verifier now checks the Rust notice index against the exact normalized Cargo.lock hash, matches npm production package paths and versions against the reviewed package-lock.json, and compares the bundled project and Microsoft SDK license/notice/provenance text with the exact source blobs (CRLF normalization only). This establishes text/inventory provenance, not Evergreen redistribution clearance. Recomputed archive hashes cannot hide stale lock records or substituted source notices. The dedicated read-only audit workflow explicitly runs the whole standard-library audit suite on Ubuntu and Windows; unlike general repository pytest, its named step supplies direct evidence that the new verifier was exercised. #620 remains untouched while its Windows qualification runs.