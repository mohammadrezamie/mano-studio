# Mano Studio adaptation

Read this file before applying any rule from the upstream Unslop references. This skill is supplemental. The repository root `AGENTS.md`, current owner decisions, `docs/GEN2_PRODUCT_PLAN.md`, `docs/RELEASE_POLICY.md`, and the Mano-specific `.agents/skills/mano-quality/SKILL.md` take precedence.

## Preserve domain meaning and established contracts

- Treat upstream ban lists as prompts for review, not blind search-and-replace rules. Keep a word, symbol or punctuation mark when it is a technical term, required label, quoted source, legal notice, API identifier, test fixture, command, citation or acceptance criterion.
- Preserve established Mano terms when accurate: Mano Basic Computer, RTL, Assembly, microoperation, register, bus, ALU, control unit, CPU, fetch/decode/execute, direct/indirect addressing, symbolic operands and the named instruction set. A name such as `Engine` can be correct for a genuine domain engine; do not rename a class, module, API or file only to satisfy an upstream naming ban.
- Do not rename user-approved product names, public APIs, files, symbols or compatibility contracts without a demonstrated reason and a migration plan.
- Keep RTL/Assembly syntax, bit widths, timing labels, source dialect declarations, error codes, numeric operands and expected outputs exact. Never normalize or rewrite fixtures as a prose cleanup.

## Code, architecture and tests

- Reuse existing code paths and the current architecture. Do not add a parallel parser, translator, state manager, compatibility layer, abstraction or dependency just to satisfy a style rule.
- Do not remove validation, bounds checks, safe-path restrictions, error handling, fail-closed behavior, concurrency guards, rollback or migration protections merely because a rule calls them defensive. Trace callers and trust boundaries first.
- Keep the root classroom `rtl_translator.py` as the self-contained, standard-library-only academic defense deliverable. The Gen 2 desktop product may use the owner-approved Rust/Tauri engine; do not force the GUI to invoke Python or duplicate translation rules. Keep the Python and Rust implementations aligned through independent cross-engine parity and regression tests.
- Derive tests from the documented contract and independent expected results. Preserve golden, cross-engine, boundary, malformed-input, property and end-to-end coverage. Do not weaken, skip or delete a failing test to obtain a green run.
- Follow the repository's existing test layout. Do not relocate tests solely to match an upstream preference. Mock only genuine external or nondeterministic boundaries; test pure translation and in-memory behavior directly.
- Do not claim a behavior, test count, coverage level, security property or release state unless the exact code and evidence establish it.

## Mano UI and visual identity

- Use the selected Mano graphite, steel and bronze/gold identity and existing design tokens. Avoid unrelated generic palettes and repeated decorative treatments.
- Mano Glass is an intentional product identity. Use glass, blur, gradients and depth only where the actual interface benefits; do not remove the identity by applying a blanket ban.
- Respect the owner's finite title-color animation and one-time logo-settling requirements. Motion must stop, honor the saved animation preference, reduced-motion and forced-colors settings, and leave body text, code, RTL/Assembly and simulator values static.
- Evaluate typography and layout in the actual desktop workbench. Do not mechanically impose web-page font-size or hero-layout rules on dense editors, code panes, circuit canvases or engineering controls.
- Preserve bilingual UI, correct Persian RTL layout, LTR technical notation and readable contrast. Do not reverse technical strings manually.

## Documentation and release evidence

- Keep repository documentation, issues, PRs and source comments in English; Persian belongs in required localization resources and test fixtures.
- Preserve precise technical language, provenance, source links, legal notices, test evidence, limitations and release gates. Do not remove a word or shorten a statement if that changes the engineering meaning.
- Update `docs/STATUS.md` and `docs/CONTINUE.md` with verified results and the next step as required by the root instructions.
- This skill is developer guidance only. Do not bundle it, its references or any development resource into the desktop runtime or installer.
