//! Read-only NSIS registration evidence. Not a publisher signature, not an
//! authorization to install updates, and never an input to the network gate.
use tauri::AppHandle;

#[cfg(any(windows, test))]
#[derive(Clone, Debug, PartialEq, Eq)]
struct Record {
    name: String,
    version: String,
    binary: String,
    location: String,
    uninstall: String,
}

#[cfg(any(windows, test))]
const BINARY: &str = "mano-studio-gen2.exe";

#[cfg(any(windows, test))]
fn expected_product(identifier: &str, channel: &str) -> Option<&'static str> {
    match (identifier, channel) {
        ("io.manostudio.gen2", "stable") => Some("Mano Studio Gen2"),
        ("io.manostudio.gen2.beta", "beta") => Some("Mano Studio Gen2 Beta"),
        ("io.manostudio.gen2.preview", "preview") => Some("Mano Studio Gen2 Preview"),
        _ => None,
    }
}

// Compare only local drive paths. Do not follow a registry-supplied path,
// execute its uninstall command, or touch a remote share. Canonicalization
// of the actual running image is done separately by the OS.
#[cfg(any(windows, test))]
fn local_path(value: &str) -> Option<String> {
    let v = if value.starts_with('"') {
        value.strip_prefix('"')?.strip_suffix('"')?
    } else { value };
    let v = v.strip_prefix(r"\\?\").unwrap_or(v);
    let bytes = v.as_bytes();
    if bytes.len() < 4 || !bytes[0].is_ascii_alphabetic() || bytes[1] != b':' || bytes[2] != b'\\'
        || v[2..].contains(':') || v.contains('"') || v.contains('/') || v.contains('\0')
        || v[3..].split('\\').any(|p| p.is_empty() || p == "." || p == ".." || p.ends_with('.') || p.ends_with(' '))
    { return None; }
    Some(v.to_ascii_lowercase())
}

#[cfg(any(windows, test))]
fn classify(records: &[Record], expected: &str, version: &str, exe: &str, uninstaller_exists: bool) -> &'static str {
    if records.is_empty() { return "unregistered"; }
    // HKCU can be shared across views. Identical observations are one record;
    // conflicting observations never count as installed evidence.
    let first = &records[0];
    if records.iter().any(|r| r != first) || first.name != expected || first.version != version || first.binary != BINARY {
        return "unverified";
    }
    let Some(location) = local_path(&first.location) else { return "unverified"; };
    let Some(exe) = local_path(exe) else { return "unverified"; };
    let Some(uninstall) = local_path(&first.uninstall) else { return "unverified"; };
    if uninstall != format!(r"{location}\uninstall.exe") { return "unverified"; }
    if exe != format!(r"{location}\{BINARY}") { return "unregistered"; }
    if !uninstaller_exists { return "unverified"; }
    "nsis-registered"
}

#[cfg(windows)]
fn read_records(product: &str) -> std::io::Result<Vec<Record>> {
    use winreg::{enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WOW64_32KEY, KEY_WOW64_64KEY}, RegKey};
    let root = RegKey::predef(HKEY_CURRENT_USER);
    let key = format!(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\{product}");
    let mut records = Vec::new();
    for view in [KEY_WOW64_32KEY, KEY_WOW64_64KEY] {
        let reg = match root.open_subkey_with_flags(&key, KEY_READ | view) {
            Ok(reg) => reg,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => continue,
            Err(e) => return Err(e),
        };
        records.push(Record {
            name: reg.get_value("DisplayName")?,
            version: reg.get_value("DisplayVersion")?,
            binary: reg.get_value("MainBinaryName")?,
            location: reg.get_value("InstallLocation")?,
            uninstall: reg.get_value("UninstallString")?,
        });
    }
    Ok(records)
}

#[cfg(windows)]
pub fn observe(app: &AppHandle, channel: &str) -> &'static str {
    let Some(product) = expected_product(&app.config().identifier, channel) else { return "unverified"; };
    if app.config().product_name.as_deref() != Some(product) { return "unverified"; }
    let Ok(records) = read_records(product) else { return "unverified"; };
    let Ok(exe) = std::env::current_exe().and_then(std::fs::canonicalize) else { return "unverified"; };
    let Some(exe_text) = exe.to_str() else { return "unverified"; };
    if local_path(exe_text).is_none() { return "unverified"; }
    let Some(parent) = exe.parent() else { return "unverified"; };
    // Only inspect a sibling of the running executable, never a path from
    // the registry. A reparse-point uninstaller is not accepted.
    let uninstaller_exists = std::fs::symlink_metadata(parent.join("uninstall.exe"))
        .map(|m| m.is_file() && !m.file_type().is_symlink()).unwrap_or(false);
    classify(&records, product, &app.package_info().version.to_string(), exe_text, uninstaller_exists)
}

#[cfg(not(windows))]
pub fn observe(_app: &AppHandle, _channel: &str) -> &'static str { "unsupported" }

#[cfg(test)]
mod tests {
    use super::*;
    const PRODUCT: &str = "Mano Studio Gen2 Preview";
    const EXE: &str = r"C:\Apps\Mano Preview\mano-studio-gen2.exe";
    fn record() -> Record {
        Record { name: PRODUCT.into(), version: "0.2.0".into(), binary: BINARY.into(),
            location: r#""C:\Apps\Mano Preview""#.into(),
            uninstall: r#""C:\Apps\Mano Preview\uninstall.exe""#.into() }
    }
    #[test]
    fn exact_record_and_shared_registry_views() {
        let r = record();
        assert_eq!(classify(&[r.clone(), r], PRODUCT, "0.2.0", EXE, true), "nsis-registered");
    }
    #[test]
    fn copied_binary_and_missing_registration_are_not_installed() {
        assert_eq!(classify(&[], PRODUCT, "0.2.0", EXE, true), "unregistered");
        assert_eq!(classify(&[record()], PRODUCT, "0.2.0", r"D:\Portable\mano-studio-gen2.exe", true), "unregistered");
    }
    #[test]
    fn mismatches_are_not_evidence() {
        for r in [
            Record { version: "0.1.0".into(), ..record() },
            Record { name: "Mano Studio Gen2".into(), ..record() },
            Record { binary: "other.exe".into(), ..record() },
            Record { uninstall: r#""C:\Apps\Mano Preview\uninstall.exe" /S"#.into(), ..record() },
            Record { location: r"\\server\share".into(), ..record() },
            Record { location: r"C:\Apps\..\Mano Preview".into(), ..record() },
        ] { assert_eq!(classify(&[r], PRODUCT, "0.2.0", EXE, true), "unverified"); }
        assert_eq!(classify(&[record(), Record { location: r"D:\Other".into(), ..record() }], PRODUCT, "0.2.0", EXE, true), "unverified");
        assert_eq!(classify(&[record()], PRODUCT, "0.2.0", EXE, false), "unverified");
    }
    #[test]
    fn only_exact_channel_product_pairs() {
        assert_eq!(expected_product("io.manostudio.gen2", "stable"), Some("Mano Studio Gen2"));
        assert_eq!(expected_product("io.manostudio.gen2.beta", "beta"), Some("Mano Studio Gen2 Beta"));
        assert_eq!(expected_product("io.manostudio.gen2", "beta"), None);
        assert_eq!(expected_product("io.manostudio.gen2.preview", "stable"), None);
    }
    #[test]
    fn local_path_rejects_ambiguous_values() {
        for v in [r"\\server\share", r"\\?\UNC\server\share", r"C:relative", r"C:\a\..\b", r"C:\a.", r"C:\a ", r"C:\a:stream", r"C:/a"] {
            assert!(local_path(v).is_none(), "{v}");
        }
        assert_eq!(local_path(r"\\?\C:\Apps\Mano Preview"), local_path(r"c:\apps\mano preview"));
    }
}
