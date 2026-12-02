# Mano Studio — native export acceptance checklist

This checklist is separate from the automated installed-WebView smoke. The automated test exercises the same Rust export command and verifies exact bytes after disk readback in a private temporary directory; it deliberately bypasses the interactive Save dialog.

## Windows x64 manual acceptance

Run on a clean Windows 11 account with the packaged NSIS build. Record OS version, app version, commit SHA, package SHA-256, tester and date.

- [ ] Open RTL to Assembly, load a known-good source, translate, export program.asm to a user-selected folder.
- [ ] Confirm the native Windows Save dialog is owned by Mano Studio, shows the suggested filename and Assembly filter.
- [ ] Verify the actual saved filename is the expected sanitized basename plus the required extension.
- [ ] Open the saved file in a plain text editor; compare exact UTF-8 bytes with the output including one final LF.
- [ ] Switch to Assembly to RTL, translate, export program.rtl to the same folder without restarting the application.
- [ ] Verify exact UTF-8 bytes, including RTL Unicode symbols, comments, blank lines and final LF.
- [ ] Repeat ASM then RTL and RTL then ASM in the same app session; neither export may be silently blocked.
- [ ] Cancel the Save dialog; no file is created, the result remains available, and the app stays responsive.
- [ ] Save over an existing file; the OS confirmation is shown. Canceling overwrite preserves the original bytes; confirming replaces it.
- [ ] Save to a directory and filename containing Persian characters and spaces; the file opens correctly.
- [ ] Enter a filename with a missing or incorrect extension; the app explains the required extension and writes nothing. It must not silently rename a path after the OS overwrite prompt.
- [ ] Test an unwritable destination and low-disk-space simulation; show a useful error and retain the generated output.
- [ ] Confirm no network is required for either save path.
- [ ] Confirm browser preview continues to use its Blob download fallback and never calls the native command.
- [ ] Confirm exports larger than one MiB and unsupported format identifiers are rejected without writing a file.

## Automated acceptance

smoke.ps1 installs the actual NSIS setup, launches the installed WebView, uses the actual export buttons and registered Rust command, writes ASM and RTL fixtures into a fresh private temporary directory, reads them back and compares exact bytes. It runs both ASM-first/RTL-second and RTL-first order, then uninstalls the app and verifies the executable is gone.

Passing the automated test does not mark the native dialog UX checklist complete. Release qualification requires both automated evidence and recorded manual acceptance.
