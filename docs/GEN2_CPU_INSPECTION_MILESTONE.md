# Integrated CPU inspection and native arithmetic qualification

2026-12-09. Current Beta fe5fba2d88c31b2ec2161674886f78565d838f25 / tree 0f05196a0287b98697f7f41090581ddc1248664e contains the exact tested #534 installed Academy and source-save acceptance. Preserve it. Integrate exact disjoint blobs from #538 (45d484c9c87976beeb085dc0b100b9bce319347a, five files) and #539 (d4cc935201399b9ad9676e6ee3ea79e7997d0b0e, two files), with no edits to their implementation or assertions. Compare all three against shared base f23ecf8667502d78f7181da573f03d9858261636; all ten paths are distinct.

Independent evidence:
- #534: all four workflows passed; merged exact tree; 91/91 Workbench and 21 desktop Rust tests.
- #538: React 48359083794, 91/91 tests; general Tests 48359083799 and Portable 48359083747 succeeded. Standalone NSIS 48359083677 still running at integration checkpoint.
- #539: Tests 48359508860, Portable 48359508926 and NSIS 48359509006 all passed. Native job 148501840535 explicitly reports academy_add_programs_match_actual_native_trace and academy_add_trace_does_not_claim_completion_when_truncated successful. Four literal arithmetic cases and fifteen truncated limits; desktop suite 21 passed, zero failed on this standalone branch.

Graphify: scoped graph_stats, impact(trace_cpu) and tests_for(CpuPanel) at indexed main 5a831bb918fbde04536b8bef31bdb709912f4f20. The indexed native boundary identifies cpu.rs Trace/Fault; linked-test coverage is absent and does not include latest Beta. Direct GitHub compare, exact blob SHAs, and actual CI logs are authoritative for integration. See the two component-specific evidence docs. Fresh combined CI is required; do not infer combined success from standalone runs. Keep standalone PRs until the integrated change is qualified. No new dependencies, runtime network access, signing changes, version bump or public release.
