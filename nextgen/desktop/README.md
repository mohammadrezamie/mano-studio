# Gen 2 desktop packaging preview — 0.2.0

This candidate stages the verified React/TypeScript/Vite workbench, not the older standalone browser prototype. The native Tauri 2.13.0 shell invokes the real Rust combinational engine via typed local IPC. The browser-only workbench remains independently testable. The installed smoke requires actual React DOM, six half-adder wires, displayed Rust-derived SUM/CARRY and an additional nonzero native IPC result. The application ID is unchanged within Gen 2 and remains distinct from Gen 1. Upgrade compatibility is not yet verified.

Windows x64 NSIS current-user install embeds the offline WebView2 installer. No remote scripts, CDN, updater or filesystem/shell/network plugin grants. Build from nextgen/workbench using npm ci then npm run build; from nextgen/desktop run node stage-assets.mjs and npx --yes @tauri-apps/cli@2.12.6 build --bundles nsis -- --locked. CI uses committed npm/Cargo locks and records exact metadata, build and setup hashes, frontend production dependency license notices and installation evidence. Lockfiles were reconstructed from exact successful 0.2.0 job output, reviewed for registry sources/checksums and committed; fresh locked CI must verify compatibility. This is not a full reproducibility or security audit. The bundled frontend notices are not full native dependency/legal clearance. Clean offline VM, upgrade, native DPI/accessibility, visual acceptance and signed public release remain open. No completed RTL/CPU or full course claim.

## Native RTL UI candidate

The independent RTL/ASM route uses the bounded native shorthand and timed APIs through typed IPC, with explicit modes, UTF-8 local file import, examples, no stale/partial output, actionable diagnostics and export only on success. Browser preview disables conversion; no fake engine. Installed smoke must exercise real React controls and successful shorthand/timed output plus invalid-input recovery. Initial textarea editor is intentionally dependency-free; Monaco, mixed/multistep untimed parsing, exact Python parity and export/native acceptance remain separate gates.

The installed WebView smoke also converts a decoder-qualified sequence with
Persian and Arabic-Indic bit indices, then rejects a localized strict constant
and selects its exact character without leaving partial output or export
enabled. It also checks precise selection and repair of a malformed timing or
instruction-bit prefix following a valid microstep on the same line. The same
installed path checks that malformed timed and untimed execution traces select
their divergent group, suppress the previous output and export, and convert
again after repair. The installed handoff check cancels once without changing
the Computer draft, then confirms without running. An explicit trace must halt
after eight clocks for the translated CLA and HLT, and the fixture is restored
for the remaining tests. The installed smoke also exercises the file-input
handler with in-memory fixtures: an oversized marked file must preserve the
draft and output, while an exactly 1 MiB UTF-8 RTL payload with a single leading
BOM must open only after confirmation and convert through local Rust IPC.
This is not a native file-picker or Save As dialog, clean-machine upgrade, or publisher
authenticity check.
