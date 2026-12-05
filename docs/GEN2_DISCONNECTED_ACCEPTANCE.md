# Gen 2 disconnected Windows installation evidence

This is an evidence-only acceptance route, not a release workflow. The hosted
WebView2 flags probe (#313) did not establish actual network isolation. Browser
loopback preflight and hosted installed smoke do not replace a disconnected
Windows 11 installation.

## Preparation

- Wait for a reviewed exact security-fixed Setup/Portable pair, including the
  Monaco DOMPurify remediation in #347. Do not use the older #342 artifacts as
  evidence of the security fix.
- Independently verify the outer GitHub artifact ZIP digest and the inner Setup
  executable SHA-256 against the exact workflow evidence, checkout and tree.
  Obtain the expected installed executable SHA-256 from the exact Setup's
  separate hosted installed review, not from Portable or from the offline
  installation being assessed.
  Transfer the reviewed ZIP and script through an offline transfer mechanism.
  Record source commit/tree separately; the Setup ZIP itself does not attest
  its source.
- Create a disposable Windows 11 x64 VM and a fresh non-administrator account.
  Take a clean snapshot. Disconnect the VM's network adapter at the hypervisor
  before starting; do not reconnect while testing. Record whether WebView2
  Runtime was already installed. An offline install over a pre-existing runtime
  does not establish offline bootstrap of a missing runtime.
- Use 64-bit Windows PowerShell under that standard account. Do not weaken
  execution policy, Windows reputation protection or certificate settings.

## Execute

Run nextgen/release-checks/verify_disconnected_setup.ps1 with the parameters
ArtifactZip (local verified ZIP), ArtifactSha256 (outer digest), SetupSha256
(inner executable digest), InstalledExecutableSha256 (independently pinned
installed executable digest), SourceCommit and SourceTree (40 hexadecimal
digits each), EvidenceDirectory (local directory for the JSON report), and the explicit
ConfirmDisposableDisconnectedVm switch.

The script refuses administrator accounts, non-Windows-11 environments, an up
network adapter, a default route or a digest mismatch. A mismatched installed
executable is rejected before either smoke process can start. It checks adapter and
route state before/after install, each native smoke process and uninstall.
No network, firewall, account or trust settings are changed. Network snapshots
are not continuous packet-level evidence; the hypervisor disconnect is a
separate tester attestation. An unavailable adapter/route query is failure, not
a reason to skip isolation. A pre-existing WebView2 runtime is not removed.

The script exercises a fresh installed WebView profile and the existing actual
native engine smoke in both export orders. A nonzero exit, timeout, PID-specific native smoke failure diagnostic, or
failed final network snapshot blocks acceptance. A zero exit code alone is
not enough. The report's completed flag must be true. Failed runs preserve
the disposable workspace; successful runs remove only their own temporary
workspace. Preserve the evidence JSON and exact build provenance; on failure,
discard the disposable VM rather than repeatedly running a partial installation.

## Separate manual evidence

On a second clean snapshot, install the same exact Setup normally, launch with
no smoke arguments, exercise English and Persian onboarding, RTL/ASM
translation, circuit import/export, the native Save dialog checklist and
uninstall. Record Windows build, package hashes, actual runtime availability,
tester and date. Use synthetic data only. Repeat migration and rollback on
separately qualified old/new packages. A missing-runtime bootstrap test requires
its own genuinely clean supported VM; do not remove system WebView2 from a real
Windows workstation.

Neither successful script execution nor prior hosted modal evidence alone
qualifies a public release. Complete publisher/redistribution and dependency
notice review under #246. No physical VM run is claimed by this draft.
