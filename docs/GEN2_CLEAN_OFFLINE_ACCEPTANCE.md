# Clean disconnected Windows acceptance kit (review only)

Both frozen December candidates passed hosted native install/upgrade/uninstall, Persian export, sampled preference preservation and manual recovery. A machine with WebView2 already installed cannot qualify missing-runtime bootstrap. This kit is **not yet executed in a clean guest**. Never run on a physical host or ordinary workstation; do not uninstall WebView2, edit its registry, disable security software, or disconnect the host's network.

Use two independent disposable Windows x64 VM snapshots, one per channel, with no registered/runtime files, no prior Mano Studio installation, and a standard non-elevated guest account. Windows 11 normally includes the runtime; use an appropriate clean Windows image with legitimate licensing. Stage the reviewed candidate Setup and script before disconnecting; download only from the repository's exact candidate Actions artifacts (Stable run 49040225524/artifact 16645148990; Beta run 49037999888/artifact 16644522670). Keep the guest virtual network adapter disconnected at the hypervisor throughout. The conservative read-only guest checks reject active adapters/default routes, known runtime registry versions and residual directories. These are supporting observations, not proof of hypervisor isolation; the operator must independently record the snapshot and disconnected vNIC before/after. Do not spoof registry values or override WebView2.

Example, from the disposable guest only:

```powershell
.\gen2-clean-offline-acceptance.ps1 -Channel stable -Setup C:\review\candidate.exe -Evidence C:\review\stable-offline.json -GuestConfirmation DISPOSABLE-OFFLINE-GUEST
```

Repeat with beta in a separate clean snapshot. Preserve the resulting JSON, including failure, outside the guest before discarding it. The script runs only exact frozen Setup and verifies the registered executable hash before native smoke and app uninstall. It never uninstalls the shared runtime or changes network settings and makes no web requests. Non-elevated token is not proof of standard-user membership; record actual account type separately. No automatic update, redistribution or publication approval. Review report and operator evidence before accepting the offline gate. If conservative checks reject a legitimate guest, record the reason rather than bypassing them.

Official Microsoft detection and offline deployment reference: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution#detect-if-a-webview2-runtime-is-already-installed . The official deployment instructions describe bundling the standalone installer, but applicable Evergreen download-dialog terms are separately pending. Graphify 25a8c28 main-only consulted; exact December candidate hashes and native test command checked. This kit is not a request to modify the user's actual laptop.
