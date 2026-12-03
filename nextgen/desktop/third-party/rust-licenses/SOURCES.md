# Rust license-text provenance

The Windows x64 Cargo inventory identified three registry crates whose published crate archives do not contain a root license/notice text file. The following upstream repository license texts are included verbatim so the desktop package can carry the declared notices.

| Cargo package | Declared license | Included file | Upstream source |
|---|---|---|---|
| `webview2-com 0.39.1` | MIT | `WebView2-RS-LICENSE.txt` | [wravery/webview2-rs, commit edc2caf886175ccaebe86078c9cfe1ae2a187328](https://github.com/wravery/webview2-rs/blob/edc2caf886175ccaebe86078c9cfe1ae2a187328/LICENSE) |
| `webview2-com-sys 0.39.1` | MIT | `WebView2-RS-LICENSE.txt` | [wravery/webview2-rs, commit edc2caf886175ccaebe86078c9cfe1ae2a187328](https://github.com/wravery/webview2-rs/blob/edc2caf886175ccaebe86078c9cfe1ae2a187328/LICENSE) |
| `alloc-stdlib 0.3.0` | BSD-3-Clause | `Dropbox-rust-alloc-no-stdlib-LICENSE.txt` | [dropbox/rust-alloc-no-stdlib, shared repository-root LICENSE at commit 0a81fd6928ea3b33c8cd484aa4575d50ffb98012](https://github.com/dropbox/rust-alloc-no-stdlib/blob/0a81fd6928ea3b33c8cd484aa4575d50ffb98012/LICENSE); the package manifest is `alloc-stdlib/Cargo.toml` at that commit |

The two local workspace packages, `mano-core` and `mano-studio-gen2`, declare MIT and use the repository-root `LICENSE`, which the existing desktop staging step already copies as `Mano-Studio-LICENSE.txt`.

These files are provenance-backed license texts, not a legal opinion or a conclusion that every license expression has been approved. The inventory separately flags slash-separated legacy license declarations for manual interpretation.


## Legacy slash-style declarations flagged for review

The exact Windows x64 graph contains five declarations that use slash separators instead of explicit SPDX operators. They are preserved unchanged in the inventory and are not automatically normalized:

- `walkdir 2.5.1` and `same-file 1.0.6`: `Unlicense/MIT`; both `COPYING` and `LICENSE-MIT` texts are present in the crate sources.
- `fnv 1.0.7`: `Apache-2.0 / MIT`; both Apache and MIT texts are present.
- `json-patch 5.0.0`: `MIT/Apache-2.0`; both MIT and Apache texts are present.
- `brotli-decompressor 6.4.1`: `BSD-3-Clause/MIT`; the crate archive contains a `LICENSE` text with the BSD-3-Clause conditions. The slash-form dual-license declaration still needs explicit upstream/legal interpretation before a public release.

The notice bundle includes the exact files available in each crate. A successful build or hash check is not a legal approval.
