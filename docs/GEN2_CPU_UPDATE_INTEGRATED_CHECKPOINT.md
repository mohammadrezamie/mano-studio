# Integrated CPU and guarded Update Center checkpoint

2026-12-09. Base Beta fe5fba2d88c31b2ec2161674886f78565d838f25, tree 0f05196a0287b98697f7f41090581ddc1248664e. Combine the exact reviewed blobs of #540 (23db55b96a44783669b468e590e41cd5b8151227, eight files), #541 (af84d99860692b541ea7568ecac9dabacdb114b9, three files), and #543 (acb63aab58238518ab048ae456f0be977cbafdfb, seven files including its #542 parent). All eighteen paths are disjoint against this common base; preserve implementation and assertions unchanged. This includes the installed Academy/source-save acceptance already merged in #534.

## Evidence at integration

- #540: general Tests 48362823161 and React 48362822845 passed; actual React job 148513708865: 91 tests passed, zero failed, including selected-clock register/flag transitions. Windows workflows still running.
- #541: Tests 48363613294, React 48363613676 and Portable 48363613371 passed. Actual React job 148516535610: 92 passed, zero failed, including successful-check timestamp and malformed-response rejection. NSIS pending.
- #542: Tests 48364167444 and Windows Rust inventory 48364167496 passed. Native packaging pending.
- #543: stacked PR targets a topic branch, so only general Tests 48365501055 was pending, not full Windows qualification. Repeat independent local Python cryptography Ed25519/BLAKE2b-512 verification of its literal fixture in this session: 42-byte Ed key, 74-byte ED signature, matching key IDs, valid payload and trusted comment accepted, altered payload and altered version comment rejected (four assertions passed). This is not a Rust or Tauri runtime test. Fresh integrated desktop Cargo tests and actual Windows acceptance are necessary.
- Graphify: scoped graph_stats and file_neighbors(updater.rs), tests_for(UpdateCenter.tsx) against indexed main 5a831bb918fbde04536b8bef31bdb709912f4f20. The indexed graph is stale relative to Beta; both paths are unresolved. Exact GitHub compare and CI logs establish current branch scope, not semantic matches from historical Python. No available index-refresh control in the connected Graphify toolset. See component evidence docs.

## Qualification

Use existing exact combined public repository workflows (general, React, Windows Rust dependency inventory, Portable, NSIS). Keep standalone PRs until this complete tree qualifies; do not merge standalone changes separately if this integration lands. Retain all signature and package gates; package_qualified and automatic_checks_enabled remain false. No key generation, new trust root, release promotion or paid service. Installed/copy evidence does not establish trusted publisher identity. A native signed upgrade and real OS Save As qualification remain separate. Only merge if every applicable combined workflow passes and base/tree is reconciled.
