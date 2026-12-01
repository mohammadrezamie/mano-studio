# Generation 2 — experience, reuse and release-first contract

Owner clarification, 30 November 2026. The new app must be beautiful, correct, intuitive and genuinely interactive. The first-run tour is required as an offered onboarding flow, but every guidance step is skippable; independent access to engineering tools is preserved.

## Startup and onboarding

- Show a small startup splash with correct Dr. Siavash Eshaghi, Assistant Professor and faculty member, and student development team attribution. Report real initialization; do not depend on startup slowness to make credits readable. No arbitrary blocking delay on ordinary startup. On first launch, keep the welcome/credits page readable until the user advances or skips; About always makes credits accessible.
- First-run setup: select language first; apply interface direction immediately. Then Next/Back walkthrough of actual visible Tools, Labs, Learn, project files, errors and settings with spotlight anchored to real controls. Skip current step or entire tour, Finish, and replay from Help; never force the tour on subsequent launches or upgrades. Settings owns language after first run, persists selection and completion locally. No network/account. Test skip, replay, persistence, migration, keyboard/focus, reduced motion and both locales.
- User-friendliness means ordinary tasks remain understandable after skipping guidance, not removing onboarding. Preserve separate learning curriculum.

## Liquid Glass-inspired visual system

Apple's [materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials) and [Liquid Glass overview](https://developer.apple.com/documentation/technologyoverviews/liquid-glass) inform the optical hierarchy. Native Apple material is not a Windows API. Create an original Windows-compatible implementation: translucent layered navigation/control surfaces, real background blur where supported, soft edge highlights, subtle optical depth, responsive state transitions, and high-contrast opaque code, canvas and results. Avoid glass-on-glass and illegible effects. Provide reduced-transparency, reduced-motion and GPU/software fallback; validate actual screenshots on both themes, Persian/English and scaling. The current design spike is only CSS material exploration, not acceptance of the requested final look.

## Real upstream reuse

Owner clarification, 1 December 2026: research and adopt useful, compatible technology from the global open-source ecosystem. The owner's other repositories are optional sources when appropriate, not a restriction or mandatory preference. Ordinary compatible technical selections need no repeat approval. Research, adoption, and upstream contribution are distinct; external repositories remain read-only for Mano tasks. Preserve legal, security, privacy, and release gates.

Reuse compatible, useful upstream code instead of reimplementing it unnecessarily. Credit only code/assets actually imported in the adoption ledger, with source URL, exact revision/file, license, original notices, modification description, integration call site and tests. Comparison research is distinct from actual adoption and is not a contributor claim. No unlicensed code, GPL-to-MIT copying without a deliberate licensing decision, or third-party proprietary assets. First actual adoption is [PR #189](https://github.com/mohammadrezamie/mano-studio/pull/189): MIT LogicFlow wire-path module used by the interactive SVG prototype; original license preserved. It is an experimental rendering helper, not a production dependency or whole simulator.

## Release-first architecture

The first Gen 2 desktop slice must produce an installable and uninstallable artifact before broad feature work. Do not repeat the current generation's late packaging/security discovery. Tauri evaluation: pin supported Rust/Node/toolchains and dependencies; use documented [offline WebView2 installer mode](https://v2.tauri.app/distribute/windows-installer/) for the offline Setup evaluation, and separately test Portable prerequisites and runtime update ownership. Verify bundle/SBOM and exact dependency notices, provenance and checksums on the actual package. Assess security advisories, signed update trust and Windows signing/reputation separately. Start native Windows install/upgrade/uninstall, no-network launch and visual/DPI acceptance from the first candidate; public publication is only after applicable gates. Keep the known-good existing generation intact. No claim that any stack eliminates all release blockers.

## Execution

1. Verify current Stable/Beta exact candidate and durable distribution gates (#149, #181, #182).
2. Run the interactive browser prototype #189; validate actual pointer interaction, responsive UI, first-run behavior, then integrate a desktop shell and prove an offline Windows installer.
3. Establish independent golden RTL/ISA fixtures, typed contracts and actual circuit interactions before adding all labs.
4. Expand curriculum and labs only after visual and functional acceptance; maintain Stable/Beta independently.

Prototype scope: binary combinational half-adder model and SVG wire paths; not full-adder, clock/physics, final UI, full course or production installer. Browser/model CI passed and #189 merged. Native packaging experiment #191 is pending; clean offline VM, benchmark, visual acceptance and production architecture remain open.
