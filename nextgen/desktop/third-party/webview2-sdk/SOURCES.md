# Microsoft WebView2 SDK native-loader notices

The Windows x64 Mano application statically links the native Microsoft WebView2
loader through the locked `webview2-com-sys 0.39.1` crate. The crate's Rust MIT
terms are separate from this Microsoft SDK component.

- Official source: [Microsoft.Web.WebView2 1.0.3800.47 on NuGet](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3800.47).
- Official package SHA-256: `56c9f26bdd07916a2d1949fb58a5c7e434dfa1173577dca879206050c4e718db`.
- `build/native/x64/WebView2LoaderStatic.lib` SHA-256:
  `89c6b872783b8f6c3cedbff618adb42082d455c615453ae10cfc753f1e8f25d8`.
  These bytes match the locked crate's x64 static loader.
- `LICENSE.txt` is the package license named in the Nuspec. `NOTICE.txt` is
  the separate official SDK notice. Both are preserved as published and staged
  with LF line endings. Their pinned SHA-256 digests are checked at build time.

This directory concerns the SDK loader only. It does not include the separate
WebView2 Evergreen Runtime installer or model its distribution terms. Setup's
embedded runtime and Portable's already-installed runtime prerequisite must
be reviewed separately. This record is not legal or release approval.
