# Reconcile a published, guarded Windows Setup

Use this offline review after obtaining the exact public manual Setup. It
catches a mismatch across the release and tag, the independently reviewed
source objects, the selected public files, and the actual guarded Setup
contents. It does not publish or update anything.

## Required inputs

Keep the original Setup executable, its SHA-256 sidecar, the separate
`Evergreen-Agreement.txt`, the reviewed MPL corresponding-source crate, and
`qualification.json` together under their exact public asset names. Do not
substitute a ZIP, substitute Portable, re-save the notice, or regenerate the
checksum. The checksum must be one line for the exact Setup filename; LF and
CRLF are recognized, but the file's actual digest still has to match its pin.

Download and preserve the original official GitHub REST responses for the
release and direct tag ref. From a trusted local clone, have the exact tag
commit, hosted checkout and checkout tree present. This helper accepts a
direct commit tag; an annotated tag needs a separately reviewed path, not a
guessed target. It will not fetch an object or an asset.

Prepare a **separately reviewed** JSON pin document, not a digest file built
from unreviewed downloads. Use these exact keys:

| Field | Required contents |
| --- | --- |
| `schema` | `1` |
| `channel`, `version` | `stable` or `beta` and the matching complete version, without the leading `v` |
| `release_id` | Exact published GitHub release ID |
| `source_commit`, `source_checkout`, `source_tree` | Reviewed tag commit, producer checkout and its tree, all full Git IDs |
| `asset_pins` | Object keyed by the five exact required filenames; each value is the exact GitHub asset `id`, byte count `bytes` and lowercase `sha256` |
| `payload_pins` | Existing guarded Setup pin format with `setup` and four `members`, with the exact packaged paths described in the [candidate pair guide](GEN2_CANDIDATE_PAIR.md#inspect-the-exact-built-guarded-setup) |

The GitHub Setup hash must equal the independent Setup hash. The separate
agreement and MPL crate must match the pinned **packaged** members, not merely
another source copy with the same filename. The current qualification format
carries the original independent byte audit; the helper compares its
channel, source, Setup and all four member records. The publisher or approval
statements in that JSON are not used to approve any action. If a reviewed
future release changes the exact format, update the independent review contract
explicitly instead of relaxing its checks.

Obtain the separately reviewed offline runtime file independently of the Setup,
and use a trusted 7-Zip NSIS reader. The helper confirms that the provided
reference's bytes match the pinned embedded member. It cannot establish where
the reference came from or verify its Authenticode signature.

```sh
python nextgen/audit/check_public_guarded_setup.py \
  --source-repo /path/to/trusted/clone \
  --asset-dir /path/to/original/downloads \
  --release-metadata /path/to/github-release.json \
  --tag-metadata /path/to/github-direct-tag.json \
  --review-pins /path/to/independently-reviewed-pins.json \
  --runtime-reference /path/to/reviewed/vendor-runtime.exe \
  --seven-zip /absolute/path/to/7z
```

The check executes only the local Git and archive-reader tools, not Setup or
any of its members. It reads a fixed required subset of public assets and
does not qualify additional attachments. Its JSON report is static integrity
evidence, not a reproducible build, publisher identity or assent, a finding
that the checkout produced those bytes, proof of native Windows operation,
or authorization for public promotion or in-app install. Keep clean
disconnected Windows install, suitable-runtime skip, preserved user data,
upgrade/rollback, signatures and redistribution decisions separate.
