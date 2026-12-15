# Contributing to Mano Studio

Contributions to the educational workbench are welcome. Read [AGENTS.md](AGENTS.md) for binding project rules, [the roadmap](docs/PRODUCT_MILESTONES_AND_FREE_SIGNING.md) and [the interactive product contract](docs/INTERACTIVE_PRODUCT_CONTRACT.md). Public repository documentation is English; product UI supports English and Persian. Do not add Persian text to newly generated repository images.

## Start with a useful reproducible contribution

- Try the [public classroom quick start](docs/CLASSROOM_QUICKSTART.md) or inspect an existing issue.
- Report a minimal RTL or Assembly example with expected and actual behavior, or a specific UI action with reproduction steps. Include version/channel. Avoid private information and untrusted executable attachments.
- Before a larger change, describe its intended behavior and relevant existing issue. Use the existing workspace conventions, Graphify development policy, and documented skills. Keep unrelated changes separate.
- A scientific contribution should identify the Mano instruction semantics or independent mathematical oracle, unsupported inputs, and regression cases. Do not invent opcodes, silently fabricate valid output, or claim complete textbook coverage from an example.
- For UI changes, test both languages, narrow and wide layouts, keyboard/focus behavior and data-preserving error recovery. Use real screenshots when useful, labeled by exact source.

## Development

The forward Gen 2 branch is `develop/nextgen-v2`; public Stable and Beta tags are immutable. Read the [workbench guide](nextgen/workbench/README.md) and [desktop build guide](nextgen/desktop/README.md) for the applicable checkout. For the workbench, install its locked dependencies using `npm ci` in `nextgen/workbench`, then use the committed build/test scripts. Browser previews are not installed native acceptance; native translator/simulation behavior needs appropriate Rust and Windows checks. Follow repository test and dependency policies rather than weakening checks.

Group related implementation and regressions into a meaningful pull request. Explain actual verification and remaining limitations. Respect MIT licensing and upstream notices; do not add dependencies or services that require a paid plan. Never commit secrets, signing keys or proprietary runtime binaries outside the approved distribution process. Do not alter release assets, installer approval records or enable unsigned automatic installation.

See [classroom feedback](docs/CLASSROOM_PILOT.md) for voluntary feedback. Real contributions and independent references are appreciated; stars, reviews and forks are never required.
