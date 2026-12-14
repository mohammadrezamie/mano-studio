# Gen 2 repository transition

## Source of truth and active lanes

| Lane | Branch / tag | Role |
|---|---|---|
| Public Stable | [`v1.0.1`](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.1) | Current full offline manual Setup; GitHub Latest |
| Stable maintenance | `release/gen2-stable-v1` | Next 1.0.x corrections, independent package qualification |
| Public Beta | [`v1.1.0-beta.3`](https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.1.0-beta.3) | Current full offline manual prerelease; separate Windows install identity |
| Forward Beta | `develop/nextgen-v2` | Next Beta functionality and integration |
| Main | `main` | Public entry point, active Gen 2 source and common governance |

Current public assets, SHA-256 values and outstanding exact-package acceptance are maintained in [Verified downloads](DOWNLOADS.md). Historical tags are immutable. Current manual publication does not activate signed automatic installation or waive the offline installer design.

The initial main import uses the exact published Gen 2 subtree from stable merge `2f645f859bea6196cbb38902e6513737203d9e2a` (tree `685a382e5ec754c77f4b456be2e21e8e4243e27f`). It does not import unqualified forward changes or overwrite release automation. The public tag is unchanged. The existing develop branch has concurrent changes; reconcile the frozen candidate and current develop before qualifying Beta, rather than resetting or force-pushing either branch. No Python/Qt product releases or feature development are required.

## Cleanup order

1. Make Gen 2 visible on main and add its own Rust/workbench CI. Put the public Stable download first; reduce historical Python prominence.
2. Identify outstanding dependencies on legacy root packages, Python UI, installer, tests and docs. Preserve the old root snapshot and links; migrate the historical four-artifact monitor and classroom fallback before relocating files.
3. Move legacy-only source and tests into an archival location or retain them on an archival branch. Remove obsolete workflows from active triggers only after their replacements are validated. Keep license/provenance and independent golden fixtures. Python audit tooling is not the legacy desktop runtime.
4. Reconcile current forward work and the tested stable fixes into a single Beta integration PR. Use independent engine and native package tests, then publish Beta as a prerelease with its own identity and release notes.
5. Keep next Stable patch fixes isolated; merge reviewed shared improvements without overwriting existing branches. Sign future packages once a trusted provider accepts the project.

No destructive history rewrite, deletion of published releases, unverified public Beta claim or broad automatic merge. The owner explicitly approved retirement of the two never-published Python drafts; this exception does not authorize deletion of public releases. Close superseded PRs only after comparing their unique changes and recording where they landed. Keep current release download links valid.

## Completed release retirement

The owner-approved unpublished Python drafts 460598745 and 460607136 (146 assets) were deleted successfully in [run 47572247297](https://github.com/mohammadrezamie/mano-studio/actions/runs/47572247297). The exact prior inventory is preserved in [historical metadata](archive/legacy-release-retirement.json). Public Gen 2 release 470656723 and its six assets and immutable tag were verified unchanged. The one-shot retirement workflow is removed from active main after success. No legacy source history is deleted; see [archive/gen1-python-qt](https://github.com/mohammadrezamie/mano-studio/tree/archive/gen1-python-qt). The public Stable logo is still the shipped v1.0.0 asset; the refined IC/M orbit is shipped in v1.1.0-beta.1.

## Historical initial public Beta publication (6 December 2026)

[Publication run 47613499627](https://github.com/mohammadrezamie/mano-studio/actions/runs/47613499627) succeeded. Public prerelease 470929760 was published at 05:32 UTC on 6 December 2026, with the six exact approved assets and immutable tag. Stable 470656723 was Latest at that checkpoint; the current Latest is v1.0.1. The frozen Beta source is distinct from the advancing develop branch. The public download check follows both official Release asset inventories, not obsolete temporary Gen 1 artifacts. No signed or automatic update capability is claimed.

## Current public delivery checkpoint — 14 December 2026

[Publication and byte readback](https://github.com/mohammadrezamie/mano-studio/actions/runs/49176363746) succeeded for both restored full offline Setup packages, Stable 1.0.1 and Beta 3. The earlier internal Stable candidate and compact Beta 2 are historical evidence, not current recommended downloads. All current public assets are unsigned manual downloads; actual disconnected install/launch, runtime-present skip, upgrade, coexistence, rollback and complete settings/data preservation of these exact restored packages remain unverified. Automatic installation remains disabled. Follow the [binding owner release policy](RELEASE_POLICY.md) and [current download ledger](DOWNLOADS.md), including exact-byte, redistribution and trust boundaries. Preserve the independent Stable/forward Beta lanes, group routine improvements, and do not hold explicit owner-authorized manual publication for additional ordinary tests where the recorded risk acceptance applies.
