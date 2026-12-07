# Stable patch packaging preparation

The published v1.0.0 remains immutable. The existing stable candidate workflow is deliberately pinned to `release/gen2-v1.0.0-candidate`, with fixed 1.0.0 Setup/Portable names and qualification report. Do not treat its skipped job on #474 as successful packaging.

This change only prepares the Portable builder to accept an explicit canonical stable version and uses it consistently in the manifest and OPEN-FIRST. Existing 1.0.0 invocation remains compatible. Preview cannot claim a stable version. The version argument is not proof of executable identity; the future patch workflow must independently check the application version before passing it. No change to source/license or release approval gates.

Before producing a patch candidate: synchronize desktop Cargo.toml, lock package entry and Tauri config version/title; preserve the stable application identifier; pass the verified version explicitly to the builder; use distinct Setup/Portable filenames, qualification report and candidate branch guard; run the same offline WebView2, exact installed executable/Portable equality, notice checks, native smoke, upgrade/uninstall, hashes and security/license evidence. Never publish from the packaging job. Review the separate public promotion gate against exact patch assets. No patch version has been released by this change.
