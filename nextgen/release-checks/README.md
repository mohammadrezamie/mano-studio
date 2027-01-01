# Windows classroom WebView2 egress-denial evidence

This is a hosted acceptance probe of pre-existing candidate bytes, not a build
or a release job. It runs the exact already-verified #301 Portable artifact with
a fresh WebView2 profile. The Chromium HTTP proxy is an exclusively bound
loopback port with no listening service, public DNS resolution is denied, and
the probe checks that the target WebView process actually received the test
flags before accepting the native smoke result. Local Tauri IPC remains
available. These flags are never shipped or applied to user installations.

The embedded smoke drives the real React and Rust RTL/assembly paths and
checks native exported bytes. It bypasses interactive Save dialogs by design.
This is not a disconnected Windows installation, an operating-system-level
egress firewall, a clean-profile migration/rollback test, an authenticity
check, or Stable approval. It depends on system WebView2 already being present
on the hosted Windows runner. No production user data or credentials are used.

The workflow pins a same-repository candidate run and exact inner Portable
SHA-256, actual checkout, and tree. Before its Actions artifact expires, retain
the successful run as evidence. For another candidate, independently verify
the new pair with the [candidate-pair preflight](../audit/GEN2_CANDIDATE_PAIR.md)
and update the explicit run/digest/source pins; do not substitute an
unverified or expired artifact.

[Microsoft guidance on temporary WebView2 testing flags](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/webview-features-flags)
