# Mano Studio — interactive NSIS installer visual acceptance

This follow-up customizes the NSIS finish page only. The existing Tauri installer template continues to own installation, upgrade, registry, shortcut, silent and uninstall behavior.

- [ ] Welcome page shows the canonical Graphite Architecture sidebar and header artwork.
- [ ] Finish page title reads "Mano Studio is ready".
- [ ] Finish text describes the engineering workbench and language selection accurately.
- [ ] "Launch Mano Studio" starts the installed executable once, in the current-user context.
- [ ] "Create a desktop shortcut" creates only the requested shortcut; leaving it unchecked creates none.
- [ ] Test 100%, 125%, 150% and 200% display scaling; no clipped title, text, controls or logo.
- [ ] Test both light/dark Windows appearance and Windows high-contrast mode where applicable.
- [ ] Test fresh install, same-version reinstall, upgrade over previous version, cancel, rollback/failure and uninstall.
- [ ] Confirm silent install/uninstall used by CI does not show the interactive finish page or launch an app unexpectedly.
- [ ] Confirm no administrator prompt for current-user installation.
- [ ] Confirm offline WebView2 installer behavior and no network dependency beyond bundled runtime.
- [ ] Record installer SHA-256, commit SHA, OS build, scaling and screenshots.

The hook is not a full custom wizard. A fully custom welcome/directory/progress wizard requires a separate custom NSIS template and a larger compatibility test matrix.
