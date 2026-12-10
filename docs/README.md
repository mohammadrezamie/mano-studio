# Documentation index

**Mandatory current product contract:** [Interactive academy, simulation, bidirectional engine and release readiness](INTERACTIVE_PRODUCT_CONTRACT.md). All agents must read this before development.

Start with the [public README](../README.md). This guide separates current instructions from evidence and earlier project records.

## Start here

| What you want to do | Where to go |
|---|---|
| Try a build or get its source | [Download center](DOWNLOADS.md) for review downloads, expiry, checksums and source fallbacks. [GitHub Releases](https://github.com/mohammadrezamie/mano-studio/releases) is the permanent home of any qualified public release. |
| Review or teach with Mano Studio | [Gen 2 classroom review](INSTRUCTOR_REVIEW.md), [runnable examples](../examples/), [RTL notation](RTL.md) and the [translator reference](TRANSLATOR.md). The same review guide links the original standalone Python converter separately. |
| Contribute to the current work | Read the [repository guidance](../AGENTS.md), [layout](REPOSITORY_LAYOUT.md) and [documentation policy](DOCUMENTATION_POLICY.md); then check the [Gen 2 workstream](https://github.com/mohammadrezamie/mano-studio/issues/246) before opening a parallel change. |

## Build and release evidence

- **Generation 2 Rust/Tauri is the public Stable and active development line.** See the [Gen 2 source and packaging guide](https://github.com/mohammadrezamie/mano-studio/blob/develop/nextgen-v2/nextgen/desktop/README.md), the [Windows no-install preview build](https://github.com/mohammadrezamie/mano-studio/pull/309) and the [Setup + Portable evidence guide](https://github.com/mohammadrezamie/mano-studio/blob/4bd455e4c91860b12c39d5c04961283ec3baf9b1/nextgen/audit/GEN2_CANDIDATE_PAIR.md). Hosted preview checks are not an independent clean Windows test or a release approval. The Portable preview requires WebView2 already installed.
- **Generation 1 Python/Qt is retained for historical review and fallback.** The current app does not require Python or Qt. See the [Download center](DOWNLOADS.md) for historical records. Keep original project files: automated migration is not qualified.
- **Release criteria:** [Release policy](RELEASE_POLICY.md), [Quality gates](QUALITY_GATES.md), [Windows readiness](WINDOWS_READINESS.md) and the [native Save As acceptance record](https://github.com/mohammadrezamie/mano-studio/pull/301). Check the [current workstream](https://github.com/mohammadrezamie/mano-studio/issues/246) rather than interpreting a historical checkpoint as an approval.

## Reference and archives

| Area | Read |
|---|---|
| Translator source | [Standalone Python converter](../rtl_translator.py), [classroom translator walkthrough](RTL_TRANSLATOR_CLASSROOM_FA.md) and [RTL audit](RTL_ENGINE_AUDIT.md) |
| Experience and architecture | [Gen 2 UX and release-first requirements](GEN2_EXPERIENCE.md), [architecture decision](NEXTGEN_ARCHITECTURE.md), [foundation reset](FOUNDATION_RESET.md), [product research](PRODUCT_RESEARCH.md) and [roadmap](ROADMAP.md) |
| Curriculum | [Course plan](CURRICULUM_PLAN.md), [coverage ledger](CURRICULUM_COVERAGE.md), [exercises](EXERCISES.md) and [references](REFERENCES.md) |
| Developer reference | [Checkpoint](CONTINUE.md), [status](STATUS.md), [maintainability](MAINTAINABILITY.md) and [team credits](../CONTRIBUTORS.md) |
| Technical reference | [Simulator](SIMULATOR.md), [logic](LOGIC_LAB.md), [microprogram](MICROPROGRAM.md), [CPU](CPU_ORGANIZATION.md), [pipeline](PIPELINE.md), [cache](CACHE.md), [virtual memory](VIRTUAL_MEMORY.md), [I/O](IO_ORGANIZATION.md), [serial](SERIAL_IO.md), [multiprocessors](MULTIPROCESSORS.md) and [schematics](SCHEMATIC_STANDARD.md) |
| Earlier design records | [Project](PROJECT.md), [UI](UI_DESIGN.md), [UX](UX_PLAN.md), [design system](DESIGN_SYSTEM.md), [animation](ANIMATION_GUIDE.md), [brand](BRAND_SYSTEM.md), [stack](TECH_STACK.md), [Learning Center](LEARNING_CENTER.md) and [Beta preview](BETA_PREVIEW.md) |
| Earlier delivery records | [Classroom handoff](CLASSROOM_HANDOFF.md), [November delivery plan](PROJECT_DELIVERY_PLAN_FA.md), [Workbench evidence](WORKBENCH_RELEASE_EVIDENCE.md), [candidate procedure](BUILD_CANDIDATE.md) and [OpenSSL review](OPENSSL_ADVISORY_REVIEW.md) |

Historical documents preserve evidence, not current claims. Technical contracts remain applicable unless explicitly superseded. Publish repository documentation in English and keep the application interface bilingual.
