# Gen 2 Windows preview pair preflight

Use this read-only check before designating two CI previews as one engineering
candidate. The source of a GitHub pull request build has three identities: the
PR head SHA in the service metadata, the actual checkout SHA in the build
record, and the checkout's Git tree SHA. Do not mix artifacts from different
checkouts, even if they show the same version.

## Inputs

1. Download three original Actions wrapper ZIPs: the NSIS preview, its
   packaging evidence, and the Portable preview. Do not unzip or re-zip them.
2. Fetch the original JSON for each run from GitHub REST's
   `actions/runs/{run_id}` endpoint, and the selected artifact records from
   `actions/artifacts/{artifact_id}`. Save them in one JSON object with keys
   `setup_run`, `portable_run`, `setup`, `evidence` and `portable`. Run and
   artifact selections must come from the official repository. Never accept
   substituted metadata or log text from the download source.
3. Identify each producing job from the trusted Setup and Portable run
   records (`actions/runs/{run_id}/jobs`). Download each job's independent
   original log from GitHub (`actions/jobs/{job_id}/logs`). Both logs are
   required and must independently record the same exact checkout; one log
   cannot be reused for both inputs, including byte-identical copies. Get the
   expected PR head, checkout and tree from the reviewed GitHub source record,
   never from archive metadata alone. Make those exact Git objects available
   in a trusted local clone
   before running the preflight; it does not fetch objects. Use complete SHAs.

From the repository root:

```sh
python nextgen/audit/gen2_candidate_pair.py \
  --source-repo . \
  --head PR_HEAD_SHA --checkout BUILD_CHECKOUT_SHA --tree SOURCE_TREE_SHA \
  --setup setup-wrapper.zip --evidence setup-evidence-wrapper.zip \
  --portable portable-wrapper.zip --metadata actions-metadata.json \
  --setup-log setup-job.log --portable-log portable-job.log
```

The check requires the local checkout object to contain the expected tree. A
checkout other than the exact PR head must be a two-parent PR merge with that
head as its second parent. This object check is not an attestation: the source
pins, GitHub metadata and both job logs must still come from trusted review.
Different paths and contents are necessary inputs, not proof of the remote
jobs that produced them.

The check binds both assets to the same checkout and authorized workflow
identities; reconciles wrapper hashes, CI inner checksums, and all Portable
manifest entries; and reports PE architecture and certificate-table presence.
It also ties the Setup evidence's Rust and npm lockfiles to the reviewed Git
blobs and reports their original evidence SHA-256s and Git-blob SHA-256s.
An exact byte match or a Windows checkout's complete LF-to-CRLF conversion is
required; missing or different lockfiles fail the preflight. This binds the
recorded dependency inputs, not the installed contents or a signed build.
The Setup PE is the NSIS stub, which can be x86 even when the application is
Windows x64. Certificate-table presence is not signature verification.

New Setup runs also record the installed application size and SHA-256 after
confirming it matches the application extracted from that exact NSIS installer
and completing launch, export, and uninstall tests. Tauri adds a bundle marker
before packaging Setup and restores the unbundled binary afterward, so the
unbundled Cargo output is not the reference for that comparison. The record names the exact Setup SHA-256. The pair report
checks this binding and compares the recorded executable to the Portable
archive member. An older archive without evidence reports `null`; separate
builds with different payloads report `false`, including builds whose bundle
markers differ. Add `--require-installed-app`
when selecting a pair that must contain a byte-identical application. This
checks the executable, not equality of dependencies, output folders, or runtime
state.

The output is **preview evidence, not release approval or signed provenance**.
The verifier does not run binaries or independently inspect the installed Setup
payload. The installed record comes from the hosted smoke test, not a publisher
signature or an offline acceptance run. The report does not establish
commercial redistribution rights. A final public
candidate still needs an exact release manifest and signed build evidence,
manual native Windows and offline install/migration/rollback checks, and
security and redistribution review. The old Qt staging and promotion workflows
do not accept this preview pair. Do not promote it or change the README from
this output alone. See [the release policy](../../docs/RELEASE_POLICY.md).

## Local regression checks

```sh
python -m unittest discover -s nextgen/audit -p 'test_gen2_candidate_pair.py'
```

## Explain a difference without waiving byte identity

For an already verified engineering pair, the optional `gen2_payload_delta.py` report binds a locally extracted Setup executable to the hosted installed-app digest and binds the Portable executable to its manifest digest. It compares all bytes of the x64 PE files without running them. The only recognized changes are the COFF timestamp, matching debug-entry timestamps, the 16-byte CodeView identifier (not its age or path), and the unique Tauri bundle marker when it changes from `NSS` to `UNK`. A changed layout, malformed input, digest mismatch, or unclassified difference fails the audit. Identical code sections do not make the executable files identical.

After using the existing candidate-pair verifier, obtain the two application files from the exact artifacts. A trusted archive reader that supports NSIS (for example, [7-Zip](https://www.7-zip.org/)) can list the Setup and stream its single `mano-studio-gen2.exe` entry to an empty review directory without executing the installer. Read the Portable app from its checked inner ZIP. Do not execute or substitute either binary in this procedure.

```sh
python nextgen/audit/gen2_payload_delta.py \
  --setup-app extracted-setup-app.exe \
  --portable-app extracted-portable-app.exe \
  --verified-pair verified-pair.json
```

This diagnostic does not replace the strict `--require-installed-app` identity gate, prove publisher identity, authorize public release, validate the embedded WebView2 install on an offline machine, or satisfy native interactive Save As or rollback. The optional helper requires no dependency in Mano Studio and is not part of the production runtime.

### Exact engineering observations: December 11, 2026

- [#600](https://github.com/mohammadrezamie/mano-studio/pull/600), checkout `0856b115709b4145d9ba9fd61efb4df75088219e`: the extracted Setup app matched the hosted installed-app digest. The code section was byte-identical to Portable and 27 bytes differed overall: two COFF timestamp bytes, six debug timestamp bytes, 16 CodeView identifier bytes, and three bundle-marker bytes. No unclassified difference. The files are still not byte-identical.
- [#599](https://github.com/mohammadrezamie/mano-studio/pull/599), checkout `6416527c6921a1941329d2b4a86db505fc6a4154`: the extracted Setup app also matched the hosted installed-app digest. Its code section matched Portable, but there were 73 differing bytes including 46 not classified by this audit. Manual byte inspection found differences in encoded Windows short build-path aliases; they are intentionally not allowlisted. The tool exits nonzero and preserves the need for review.
- Static archive inspection confirms a WebView2 installer is embedded in the #600 Setup. This proves it is present, not that it installs, selects the expected runtime, or allows normal use on a clean, disconnected Windows 11 computer. No offline native, publisher, or rollback gate is closed by this report.

## Source preflight before rebuilding a guarded manual Setup

Audit the intended release checkout before starting Windows packaging. The
read-only source helper binds the exact Git checkout and tree, requires the
expected Stable or Beta identity and version in both Tauri and Cargo, and
verifies the selected offline NSIS template and agreement against two
independently reviewed **source** SHA-256 pins. It rejects stock/online Setup,
mismatched channels/build versions, missing notice mapping and updater-artifact
enablement. Do not generate reference pins from the candidate under review.

```sh
python nextgen/audit/check_guarded_setup_source.py \
  --source-repo /path/to/reviewed/repository \
  --checkout REVIEWED_FULL_COMMIT --tree REVIEWED_FULL_TREE \
  --channel beta --version 1.1.0-beta.4 \
  --template-sha256 REVIEWED_TEMPLATE_SOURCE_SHA256 \
  --agreement-sha256 REVIEWED_AGREEMENT_SOURCE_SHA256
```

The version above is an example, not a release designation. The checker reads
committed blobs, not dirty files or an installer. A green report does not
verify the built payload, authenticate the publisher, transfer a prior
distribution decision, or establish consent, clean Windows acceptance,
upgrade/rollback, or public/automatic update approval. Apply artifact and
guest qualification independently, and preserve the existing public downloads
until the replacement is qualified.

## Inspect the exact built guarded Setup

The source preflight above cannot prove what was embedded. Run the separate
payload check with the exact Setup and a trusted, current 7-Zip executable that
supports NSIS. Use a disposable review workspace able to hold one temporary Setup
snapshot. One bounded listing selects the exact members; a single extraction
pass hashes them from the reader's pipe in listed archive order, separately
checking every pinned byte boundary. Members are not written to scratch.
Missing, reordered, extra, or mismatched bytes fail; a reader that stalls
or exits unsuccessfully cannot supply qualification evidence. The script starts only the archive reader,
not Setup or any embedded executable, and does not extract to member-defined
paths. It checks size and hash before passing its own temporary copy to the
archive reader, then checks the NSIS layout and streams each reviewed member
against its independently supplied size and hash.

```sh
python nextgen/audit/check_guarded_setup_payload.py \
  --setup /path/to/exact-setup.exe \
  --seven-zip /absolute/path/to/7z \
  --pins /path/to/independently-reviewed-payload-pins.json
```

The pin document is a JSON object with exactly two fields:

- `setup`: `{"bytes": NUMBER, "sha256": "LOWERCASE_FULL_SHA256"}`.
- `members`: four records of the same form keyed by exact archive paths:
  `$PLUGINSDIR/MicrosoftEdgeWebView2RuntimeInstaller.exe`,
  `mano-studio-gen2.exe`, `notices/Evergreen-Agreement.txt`, and the reviewed
  `notices/mpl-source/option-ext-VERSION.crate`.

Use an independent, checkout-specific qualification record to select the
outer Setup and executable pins, the reviewed official runtime for its pin,
and the reviewed **packaged** notice and source archive for their pins.
The source agreement hash used by the earlier checker is not the packaged
notice hash. Do not generate reference pins from the candidate under test.
A candidate with a differently packaged dependency needs an explicitly reviewed
contract rather than a relaxed name check. The SDK license alone does not
substitute for the separate agreement.

This is a static byte check, not Authenticode validation, a reproducible build,
a complete license inventory, publisher assent, or proof of the guard's
behavior. It does not show that a clean disconnected Windows machine installs
the runtime, that a previously installed runtime is skipped, or that upgrades
and rollback preserve data. Run those gates separately; this output grants no
publication or automatic update permission.

## Recheck an already published manual Setup

Use the [public guarded Setup review](GEN2_PUBLIC_SETUP_REVIEW.md) to bind the
official release and tag records to independently pinned source IDs, all five
required public files, the real four-member NSIS audit, and a separately
supplied runtime reference. This supplements, but never replaces, the native
Windows and publisher acceptance gates.
