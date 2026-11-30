# Mano Studio 0.3.0-dev.1 — first development build candidate

Requested by owner 2026-11-24. This is an internal development checkpoint; source PR #9 has now merged into main, not a GitHub Release or a stable version.

- Required academic file: [rtl_translator.py](../rtl_translator.py), unchanged, standalone, marked in README.
- Main desktop: RTL/ASM, visual builder, offline examples, file workflow and three themes.
- Computer: assembler, instruction-level CPU, real-state view and memory/register inspection.
- Digital Logic: combinational presets, custom netlist and pin-aware canvas, v2 file, SVG/CSV; clocked D/JK/T/SR, 4-bit register/counter and sampled waveform view.
- Candidate gate: Windows/Ubuntu regression and actual screenshots; Windows x64 frozen portable smoke (translator, example, CPU, diagram export, clocked component), archive with SHA and dependency manifest, installer smoke and uninstall if successful.
- GitHub Actions artifact only, no release/tag, no installer publication. Build and manual visual acceptance are not confirmed yet. Unsigned; license/redistribution review required before public distribution. Instructor dialect still provisional.

Build orchestration: restored the proven simple push/PR Tests workflow. Run 45402415040 (c4884a1c2d2198700da6f4c09573e5600a0075d4) verified 266 tests on both Windows and Ubuntu, with real screenshot archives. The dependent build-job attempt again had no visible workflow run; reverted that experiment rather than block regular CI. The Windows development installer workflow is manual-only and independently runs regressions, builds and smoke-tests portable and setup artifacts. Source application smoke is now a pytest subprocess regression using the same entry point as the frozen app. Manual workflow dispatch is not exposed by the connected tool; no verified executable artifact yet. See https://github.com/mohammadrezamie/mano-studio/actions/workflows/windows-installer.yml . No public release.

Current CI recovery supersedes earlier automatic build orchestration: simple regression matrix is active; Windows installer workflow is manual-only. No executable/installer artifact verified. Run 45402779873 confirmed 267 tests each Windows/Ubuntu before bidirectional changes. See STATUS.md for latest evidence. Manual dispatch unavailable via current connector.

See BETA_PREVIEW.md for the latest acceptance definition and CONTINUE.md for live handoff. No new candidate artifact was created in the procedural identity checkpoint.


## Beta quality checkpoint: actual visual route evidence and functional pin states
Owner reaffirmed international conventions, original high-quality visuals and scientific accuracy. Added numeric 0/1 state labels at functional gate terminals in both ANSI-style and IEC-style drawings; terminal and inversion-bubble roles are separately tagged for geometry regressions (not package pin numbers). Explicit RTL/LTR dialog direction in Learning Center, Computer and Logic labs; technical editors and schematics retain LTR. Added regression for all supported gate/arity/style combinations and both-locale route/document preservation. Expanded existing CI screenshot script to render each unique learning route in English and Persian dark theme, with Learning Center images and a JSON manifest mapping all 40 catalog entries per locale to actual images, dimensions and SHA-256. Existing three-theme editor/selected lab captures retained. Capture is automated offscreen evidence, not manual visual approval or formal IEC/IEEE certification; other themes for every route, native scaling and accessibility review remain open. Latest observed cache workflow 45485766455 green, counterpart pending; other latest CI pending. No installer dispatch, publication, new dependency or translator changes.


## Post-merge visual review increment
PR #9 merged into main as 9eb19971b91af8f218988a0fb9ba294eb1155603 on 2026-11-25. Both pre-merge exact-head runs 45491944270 and 45491959562 succeeded. Post-merge main run 45511520586 succeeded on Windows and Ubuntu: 928 passed, one PytestRemovedIn10Warning each; actual desktop preview capture and upload succeeded, artifacts 14978228331 (Windows) and 14976968147 (Ubuntu). Source integration only; no installer/release or native visual acceptance.
New branch quality/beta-visual-review starts from verified main. Removed the iterator parametrize deprecation identified in logs. Added developer-only offline index.html to screenshot artifacts: all 13 chapters, side-by-side en/fa route captures, original-image links and other three-theme captures. Validate full entry/locale coverage, route identity, PNG header dimensions and SHA-256; fail capture if evidence is inconsistent. Tests authored for missing/duplicate/incorrect route, image, hash, dimensions and missing file. No screenshot pixel review or formal certification claimed; new CI pending. No runtime dependency, academic translator or packaging/release changes.


## Real Windows artifact review — blocking typography defect
Downloaded Windows artifact 14978228331 from verified main run 45511520586 (143 entries). Inspected actual en-dark-editor.png and fa-dark-route-logic-cache.png at native dimensions: all text is rendered as missing-glyph boxes, including English, Persian, digits and code. Therefore prior successful CI and screenshot upload do NOT establish visual readability. This is an offscreen capture defect observed on Windows; installed native UI has not been checked, so do not claim it is affected or fixed. Qt source shows Windows offscreen uses QFreeTypeFontDatabase and scans fontDir; QT_QPA_FONTDIR overrides it. References: https://codebrowser.dev/qt6/qtbase/src/plugins/platforms/offscreen/qoffscreenintegration.cpp.html ; https://codebrowser.dev/qt6/qtbase/src/gui/text/freetype/qfreetypefontdatabase.cpp.html ; https://codebrowser.dev/qt6/qtbase/src/gui/text/qplatformfontdatabase.cpp.html . Set Windows offscreen CI font directory to installed %WINDIR%/Fonts before QApplication; Linux CI explicitly installs Noto/DejaVu system fonts. Developer-only preflight validates actual shaped glyph runs for Latin, Persian and RTL/ASM operators with UI/monospace fonts, rejects glyph zero and empty runs, records font-preflight.json before capture. Added regression. No font redistribution, new runtime dependency, translator or native startup change. New exact-head verification and inspection of regenerated PNGs required before any visual gate is closed. Main remains untouched; PR #14 only.


## 2026-11-30 RTL engine audit build — verified Windows x64 candidate

PR #135 contains the standalone RTL compiler repairs, the comprehensive acceptance suite and the syntax/error reference. Final exact-head test workflow 46338514100 on commit `be37ee1ec3ad7b8d740739c687b6dd58d34d9697` passed on both Ubuntu and Windows: 1,406 passed, 0 failed, 0 skipped per OS; desktop preview capture succeeded in both jobs.

Windows development package workflow 46338507652 on the same commit passed its own 1,406-test regression, built the portable candidate and Setup installer, ran the portable smoke test, installed the generated Setup, ran the installed smoke test and uninstalled the application. Both smoke reports contain `PASS`; uninstall verified the executable was removed.

- Setup: `ManoStudio-Setup-v0.3.0-dev.1-x64.exe`
- Setup SHA-256: `8d268d147d53e28317d1dabbd5d78ebdc058d5d65372d5fa8e6b0c80865ad268`
- Portable: `ManoStudio-v0.3.0-dev.1-Windows-x64.zip`
- Portable SHA-256: `b1578635f0bcffb283fe6ab362888b58c4e1d9da5c233fed8c29073b98395e04`
- Setup artifact: https://github.com/mohammadrezamie/mano-studio/actions/runs/46338507652/artifacts/15341315925
- Portable artifact: https://github.com/mohammadrezamie/mano-studio/actions/runs/46338507652/artifacts/15340864281
- Smoke reports: https://github.com/mohammadrezamie/mano-studio/actions/runs/46338507652/artifacts/15340638372

The workflow artifacts have 14-day retention. These are unsigned development candidates, not public Releases or Stable builds. No 32-bit, macOS or Linux installer was produced. See [RTL_ENGINE_AUDIT.md](RTL_ENGINE_AUDIT.md) for the detailed root-cause report, test matrix, language aliases and limitations.
