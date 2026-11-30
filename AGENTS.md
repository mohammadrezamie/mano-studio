# Mano Studio — active agent instructions

**Current owner directive (2026-11-29):** prioritize the 2026-12-01 classroom presentation. Deliver a polished, offline Windows x64 application with RTL-to-Assembly as the obvious default workflow and one dependable Setup installer. The owner has authorized public Stable and Beta releases once their independent exact-byte gates pass; do not ask again for ordinary release authorization. Never bypass a failed security, licensing, provenance or acceptance gate.

Read these first:
1. `docs/CLASSROOM_HANDOFF.md`
2. `docs/RELEASE_POLICY.md`
3. `docs/RELEASE_GATES.md`
4. `docs/STATUS.md`
5. `docs/REPOSITORY_LAYOUT.md`

## Product priorities

- Classroom path first: open an RTL file or enter RTL, translate it, inspect understandable diagnostics, and export Assembly.
- Keep the main workspace calm, modern, readable and uncluttered. Secondary labs must not obscure the translator.
- UI and help are bilingual Persian/English. Persian shell direction is RTL; code, mnemonics and Assembly remain LTR. Persist language, theme and accessibility preferences.
- Preserve splash/About academic credits and the exact Persian instructor spelling **سیاوش اسحقی**. Do not imply endorsement beyond the documented “requested by” credit.
- Windows 10/11 x64 is the immediate classroom packaging target. Do not divert the deadline into x86/ARM64 or unrelated textbook labs.
- Full Mano curriculum coverage is a long-term roadmap; do not claim it is complete or block the classroom deliverable on unrelated chapters.

## Mandatory academic converter contract

- Root `rtl_translator.py` is the single, self-contained, readable RTL-to-ASM implementation for instructor review.
- It must use Python standard library only. No Qt, network, local package, simulator, assembler or other project-module dependency.
- Keep parsing, validation, diagnostics, result records, and CLI/file I/O in this file. Preserve the public `translate()` interface and document the provisional RTL dialect honestly.
- The application must call this same translator implementation; do not fork or duplicate conversion logic.
- Keep comments and usage examples understandable for academic defense. Ship the exact standalone file separately from the application package with SHA-256.
- Add regression tests for every supported instruction and malformed/unsupported input. Never silently translate an unsupported microoperation.

## Permanent four-lane delivery policy

Keep these independent lanes moving concurrently:

1. **Stable release:** the exact, quality-gated public Stable candidate.
2. **Beta release:** the independently verified public prerelease, normally ahead of Stable.
3. **Stable maintenance:** the next reliability/security patch on a separate maintenance branch; do not mutate a frozen Stable release.
4. **Beta development:** forward features and next-generation work on a separate development branch.

A failure in one lane does not automatically block another lane whose own gates pass. Do not wait for unrelated future features before publishing a qualified version. Never relabel old bytes as a new build.

## Release and security discipline

- Read `docs/RELEASE_POLICY.md` and `docs/RELEASE_GATES.md` before release work.
- A build or hosted smoke test is not owner acceptance, native Windows visual acceptance, legal approval, or proof of zero defects.
- Pin source commits, workflow revisions, artifact IDs and SHA-256 for every release candidate. Verify the exact Setup and Portable bytes after staging.
- Require full regression, installed payload identity, clean install/uninstall, replacement/upgrade, settings/document preservation, source/notice correspondence, dependency provenance and redistribution review.
- Obtain actual interactive Windows 10/11 acceptance for display scaling, both locales, About, resizing and the classroom RTL workflow. Record evidence; do not infer it from offscreen screenshots.
- If an installer is unsigned, say so plainly and document the Windows warning. Never tell users to disable Windows security. Manual unsigned download may be considered only after all other gates pass and applicable terms permit distribution.
- Automated in-app installation stays disabled until a trusted publisher identity, verified signature, exact asset validation and tested upgrade/recovery flow exist. No silent install, forced restart or execution of arbitrary downloads.
- Do not expose credentials, embed secrets, bypass GitHub permissions or misrepresent public-release status. A draft is not a public release.

## Offline, UX and accessibility

- Core features work offline. No login, telemetry, cloud dependency or startup/background network request.
- Only an explicit user-triggered update check may contact official GitHub release metadata. Download/install requires separate explicit consent and the trust gates above.
- Keep reduced-motion and glass-effects-off options. Respect OS reduced-motion where practical. Motion must communicate actual state, not decorate continuously.
- Maintain readable contrast, keyboard access, Persian font coverage, RTL shell/LTR code, resizable layouts and clear errors.
- Prefer shared engines and reusable components. Do not add duplicate translators, simulators or redundant windows.

## GitHub workflow and documentation

- GitHub is the source of truth. Inspect current branch heads, open PRs/issues and latest Actions evidence before changing code.
- Use isolated branches and reviewed PRs. Do not overwrite or interfere with the parallel developer agent's product branch.
- Update English documentation, issue checklists, tests, release evidence and `docs/STATUS.md` during each substantive change. Record what passed, what failed, exact source/artifact references, blockers and the next action.
- External repositories are read-only. Reuse only code/assets with compatible verified licenses and recorded provenance. Never copy secrets or unrelated deployment data.
- Do not claim background work continues after a turn, and do not invent progress percentages, acceptance or publication.
