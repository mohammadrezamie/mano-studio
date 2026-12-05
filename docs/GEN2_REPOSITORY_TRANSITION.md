# Gen 2 repository transition

## Source of truth and active lanes

| Lane | Branch / tag | Role |
|---|---|---|
| Public Stable | `v1.0.0` | Immutable published source, public downloads |
| Stable maintenance | `release/gen2-stable-v1` | Next 1.0.x corrections, independent package qualification |
| Forward Beta | `develop/nextgen-v2` | Next 1.1.0-beta.1 functionality and integration, then public prerelease |
| Main | `main` | Public entry point, active Gen 2 source and common governance |

The initial main import uses the exact published Gen 2 subtree from stable merge `2f645f859bea6196cbb38902e6513737203d9e2a` (tree `685a382e5ec754c77f4b456be2e21e8e4243e27f`). It does not import unqualified forward changes or overwrite release automation. The public tag is unchanged. The existing develop branch has concurrent changes; reconcile the frozen candidate and current develop before qualifying Beta, rather than resetting or force-pushing either branch. No Python/Qt product releases or feature development are required.

## Cleanup order

1. Make Gen 2 visible on main and add its own Rust/workbench CI. Put the public Stable download first; reduce historical Python prominence.
2. Identify outstanding dependencies on legacy root packages, Python UI, installer, tests and docs. Preserve the old root snapshot and links; migrate the historical four-artifact monitor and classroom fallback before relocating files.
3. Move legacy-only source and tests into an archival location or retain them on an archival branch. Remove obsolete workflows from active triggers only after their replacements are validated. Keep license/provenance and independent golden fixtures. Python audit tooling is not the legacy desktop runtime.
4. Reconcile current forward work and the tested stable fixes into a single Beta integration PR. Use independent engine and native package tests, then publish Beta as a prerelease with its own identity and release notes.
5. Keep next Stable patch fixes isolated; merge reviewed shared improvements without overwriting existing branches. Sign future packages once a trusted provider accepts the project.

No destructive history rewrite, old release deletion, unverified public Beta claim or broad automatic merge. Close superseded PRs only after comparing their unique changes and recording where they landed. Keep current release download links valid.
