# RTL migration audit — #246

Compare pinned Gen 1 Stable `c965a65ad6b864801385a5bc31f24a0721e4e25f`, Beta `937d44afbab605fe81b94d8c8304cfe47dc6a6a1`, and the tested Gen 2 checkout. The initial 57,565-case strict corpus reported 57,562 correct Rust results, 3 valid-case rejects and no wrong/unsafe output (run 46667066315). The expanded corpus has 73,953 cases: 57,344 original memory forms, 16,384 commuted ADD/AND address forms, 192 timed/fragment variants, one full 32-form program, 15 alias/program cases and 17 negatives. Expected assembly is independent of engine responses. Semantic comparison normalizes only hexadecimal address notation and indirect marker position. Report raw assembly, source mappings, diagnostics, category-specific counts, wrong outputs, false accepts/rejects, baseline regressions and gains. A failed gate is useful evidence and must not be hidden. Timings are exploratory totals (Rust includes IPC), not a fair performance benchmark; repeat equivalent in-process workloads before making speed claims.

This is an initial migration gate, not proof of complete coverage: extend with every existing Python RTL regression, richer aliases, control qualifiers, long mixed input, diagnostics and source mapping assertions, randomized semantic tests, and guided-only effects verified by independent CPU execution. Do not treat guided extensions as strict named instructions. Owner override #246/#248: no Python/Qt, standalone academic converter or independent Gen1 preservation requirement. Baselines are diagnostic only. Production architecture is quality-first; use independent semantic tests, verified native UX, offline behavior, safe user-data migration, security/license acceptance and rollback before promotion. No public promotion based only on this workflow. The new adapter is test tooling, not a desktop runtime feature.

Sequential semicolons are accepted only in untimed/compact groups; commas remain simultaneous. Empty semicolon groups and semicolons inside timed steps reject; comments are stripped before splitting, physical line and Unicode column mapping preserved. Commuted ADD/AND support covers numeric direct/indirect and exact AC/DR timed/untimed patterns; no broader algebraic guessing, no omission of explicit carry in timed ADD.


## Current develop-head verification - 3 December 2026

This verification is intentionally triggered against the current `develop/nextgen-v2` source snapshot `52e9ae47e47bfc719572d8b94acd84c66921583a`, after PR #302. The PR that adds this section changes audit documentation only; it does not change `nextgen/core`, the parser, the compiler or the expected corpus.

The old PR #247 parity result is historical evidence from its stale source branch. Do not copy its `gate_pass=true` result to current develop. The current-head workflow must independently report:

- 73,953 independently expected cases.
- Per-engine category counts for pinned Gen 1 Stable, pinned Gen 1 Beta and current Gen 2 Rust.
- Zero regressions, zero unsafe results and zero false accepts.
- No missing valid-case outputs in the strict Rust result.
- Raw discrepancy evidence and provenance artifact.

The same gate also verifies source anchors independently of emitted Assembly.
Every instruction must have an ordered, in-bounds anchor on a nonempty
physical row. Address forms stay on row one; the long fixture remains
one-to-one; sequential semicolon instructions share their real row; and the
five spelling variants (including BOM and CRLF) retain identical anchors for
each timed fixture. Diagnostics need a nonempty code and positive coordinates.
The `source_anchors` summary records counts and bounded failure examples. It
does not claim that every contributing microoperation is mapped or certify
every diagnostic location. An invalid anchor now fails the gate even when the
Assembly is correct.

The run is the current-head parity gate, not proof of complete language coverage. It does not replace Windows/Ubuntu Rust regression, source-map and diagnostic assertions, timed/control-qualifier stress, randomized semantic mutation, or independent execution checks for guided-only lowering. Do not use this audit alone to qualify a Stable/Beta release.

### Check a Stable Portable executable's version before qualification

After extracting the Portable candidate to a scratch directory, compare its actual Windows executable's version to the reviewed checkout. This requires Python 3.11 or newer and does not launch the app:

```sh
python nextgen/audit/verify_stable_portable_identity.py \
  --source /path/to/reviewed-stable-checkout \
  --portable /path/to/extracted-portable \
  --version 1.0.0
```

Pass the exact version under review, without the leading `v`. The check agrees Cargo, Cargo.lock, the Tauri version/window and the existing Gen 2 application ID with the Stable manifest; it then checks the Portable executable's recorded size and SHA-256 and reads both fixed FileVersion and ProductVersion from the executable's Windows resource. Relabelling the manifest cannot turn an older executable into a new candidate. Preview and prerelease versions are deliberately not accepted by this Stable check.

Run the regression tests with `python -m unittest discover -s nextgen/audit -p test_verify_stable_portable_identity.py`. The executable inspection follows the Microsoft [PE format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format) and [VS_FIXEDFILEINFO](https://learn.microsoft.com/en-us/windows/win32/api/verrsrc/ns-verrsrc-vs_fixedfileinfo).

This check does not attest the source or publisher, establish Setup/Portable equality, prove native installation, upgrade or rollback, or authorize release. Those remain separate exact-candidate checks.
