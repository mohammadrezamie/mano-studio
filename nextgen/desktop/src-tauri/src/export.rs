use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};

pub const MAX_EXPORT_BYTES: usize = 1_048_576;
static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

static NATIVE_DIALOG_ACTIVE: AtomicBool = AtomicBool::new(false);
const NATIVE_SAVE_BUSY: &str = "NATIVE_SAVE_BUSY";

pub struct DialogLease<'a>(&'a AtomicBool);
impl Drop for DialogLease<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

fn claim_dialog(active: &AtomicBool) -> Result<DialogLease<'_>, String> {
    active
        .compare_exchange(false, true, Ordering::Acquire, Ordering::Relaxed)
        .map(|_| DialogLease(active))
        .map_err(|_| NATIVE_SAVE_BUSY.to_string())
}

pub fn begin_export_dialog() -> Result<DialogLease<'static>, String> {
    claim_dialog(&NATIVE_DIALOG_ACTIVE)
}


struct ExportFormat {
    extension: &'static str,
    title: &'static str,
    filter: &'static str,
}

fn format_spec(value: &str) -> Result<ExportFormat, String> {
    match value {
        "asm" => Ok(ExportFormat { extension: "asm", title: "Save Mano assembly", filter: "Mano Assembly" }),
        "guided" => Ok(ExportFormat { extension: "asm", title: "Save guided Mano assembly", filter: "Guided Mano Assembly" }),
        "rtl" => Ok(ExportFormat { extension: "rtl", title: "Save Mano RTL source", filter: "Mano RTL source" }),
        "mano" => Ok(ExportFormat { extension: "mano", title: "Save Mano project", filter: "Mano project" }),
        "trace_json" => Ok(ExportFormat { extension: "json", title: "Save Mano CPU trace report", filter: "Mano trace report" }),
        "trace_csv" => Ok(ExportFormat { extension: "csv", title: "Save Mano trace table", filter: "Mano trace table" }),
        "audit_json" => Ok(ExportFormat { extension: "json", title: "Save Mano machine-word audit", filter: "Mano audit report" }),
        "audit_csv" => Ok(ExportFormat { extension: "csv", title: "Save Mano machine-word audit table", filter: "Mano audit table" }),
        _ => Err("Unsupported export format".into()),
    }
}

fn reserved_windows_name(stem: &str) -> bool {
    // Win32 treats a reserved device basename as reserved even when it is
    // followed by one or more extensions (for example, NUL.tar.gz).
    let basename = stem.split('.').next().unwrap_or(stem);
    let name = basename
        .trim_end_matches(|c| c == ' ' || c == '.')
        .to_ascii_uppercase();
    matches!(name.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (name.len() == 4
            && (name.starts_with("COM") || name.starts_with("LPT"))
            && matches!(name.as_bytes()[3], b'1'..=b'9'))
        || matches!(
            name.as_str(),
            "COM¹" | "COM²" | "COM³" | "LPT¹" | "LPT²" | "LPT³"
        )
}

fn safe_export_name(input: &str, extension: &str) -> Result<String, String> {
    if input.chars().count() > 256 {
        return Err("Export filename is too long".into());
    }
    let cleaned = input
        .chars()
        .map(|c| {
            // Preserve Persian ZWNJ (half-space) in suggested filenames.
            // It is a valid NTFS filename character and is common in Persian text.
            if c.is_alphanumeric() || matches!(c, '-' | '_' | '.' | ' ' | '\u{200c}') {
                c
            } else {
                '_'
            }
        })
        .collect::<String>();
    let trimmed = cleaned.trim().trim_matches('.');
    let stem = trimmed
        .rsplit_once('.')
        .map(|(value, _)| value)
        .unwrap_or(trimmed)
        .trim()
        .trim_matches('.');
    if stem.is_empty() {
        return Err("Export filename is empty after sanitization".into());
    }
    if reserved_windows_name(stem) {
        return Err("Export filename is a reserved Windows device name".into());
    }
    Ok(format!("{stem}.{extension}"))
}

fn ensure_extension(path: &mut PathBuf, extension: &str) -> Result<(), String> {
    match path.extension().and_then(|value| value.to_str()) {
        None | Some("") => {
            path.set_extension(extension);
        }
        Some(actual) if actual.eq_ignore_ascii_case(extension) => {}
        Some(_) => return Err(format!("Choose a .{extension} filename for this export")),
    }
    if path.file_name().is_none() {
        return Err("The selected export path has no filename".into());
    }
    Ok(())
}

// A full 4,096-clock trace includes snapshots and bounded device history.
// Do not expand the limit for any source or circuit project format.
const MAX_TRACE_EXPORT_BYTES: usize = 8 * MAX_EXPORT_BYTES;
fn check_export_size(bytes: usize, format: &str) -> Result<(), String> {
    let (limit, message) = match format {
        "trace_json" | "trace_csv" => (MAX_TRACE_EXPORT_BYTES, "Trace export exceeds eight MiB"),
        "audit_json" | "audit_csv" => (4 * MAX_EXPORT_BYTES, "Audit export exceeds four MiB"),
        _ => (MAX_EXPORT_BYTES, "Export exceeds one MiB"),
    };
    if bytes > limit { return Err(message.into()); }
    Ok(())
}

pub fn save_export_file(
    content: &str,
    file_name: &str,
    format: &str,
) -> Result<Option<String>, String> {
    let spec = format_spec(format)?;
    check_export_size(content.as_bytes().len(), format)?;
    let suggested = safe_export_name(file_name, spec.extension)?;
    let Some(mut destination) = show_save_dialog(&suggested, &spec)? else {
        return Ok(None);
    };
    ensure_extension(&mut destination, spec.extension)?;
    write_atomically(&destination, content.as_bytes())
        .map_err(|error| format!("Unable to save export: {error}"))?;
    Ok(Some(destination.to_string_lossy().into_owned()))
}

fn show_save_dialog(
    suggested_name: &str,
    spec: &ExportFormat,
) -> Result<Option<PathBuf>, String> {
    #[cfg(windows)]
    {
        use std::ffi::OsString;
        use std::os::windows::ffi::OsStringExt;

        #[repr(C)]
        struct OpenFileNameW {
            l_struct_size: u32,
            hwnd_owner: *mut std::ffi::c_void,
            h_instance: *mut std::ffi::c_void,
            filter: *const u16,
            custom_filter: *mut u16,
            max_cust_filter: u32,
            filter_index: u32,
            file: *mut u16,
            max_file: u32,
            file_title: *mut u16,
            max_file_title: u32,
            initial_dir: *const u16,
            title: *const u16,
            flags: u32,
            file_offset: u16,
            file_extension: u16,
            def_ext: *const u16,
            cust_data: isize,
            hook: Option<unsafe extern "system" fn(
                *mut std::ffi::c_void,
                u32,
                usize,
                isize,
            ) -> isize>,
            template_name: *const u16,
            reserved: *mut std::ffi::c_void,
            reserved_dw: u32,
            flags_ex: u32,
        }

        #[link(name = "comdlg32")]
        extern "system" {
            fn GetSaveFileNameW(ofn: *mut OpenFileNameW) -> i32;
            fn CommDlgExtendedError() -> u32;
        }
        #[link(name = "user32")]
        extern "system" {
            fn GetActiveWindow() -> *mut std::ffi::c_void;
        }

        const OFN_OVERWRITEPROMPT: u32 = 0x0000_0002;
        const OFN_HIDEREADONLY: u32 = 0x0000_0004;
        const OFN_NOCHANGEDIR: u32 = 0x0000_0008;
        const OFN_PATHMUSTEXIST: u32 = 0x0000_0800;
        const OFN_EXPLORER: u32 = 0x0008_0000;
        const OFN_ENABLESIZING: u32 = 0x0080_0000;

        fn wide(value: &str) -> Vec<u16> {
            value.encode_utf16().chain(std::iter::once(0)).collect()
        }

        let filter = wide(&format!(
            "{} (*.{})\0*.{}\0All Files (*.*)\0*.*\0",
            spec.filter, spec.extension, spec.extension
        ));
        let title = wide(spec.title);
        let extension = wide(spec.extension);
        let mut file = vec![0u16; 32_768];
        let suggested = suggested_name.encode_utf16().collect::<Vec<_>>();
        if suggested.len() + 1 > file.len() {
            return Err("Suggested export filename is too long".into());
        }
        file[..suggested.len()].copy_from_slice(&suggested);

        let mut dialog: OpenFileNameW = unsafe { std::mem::zeroed() };
        dialog.l_struct_size = std::mem::size_of::<OpenFileNameW>() as u32;
        dialog.hwnd_owner = unsafe { GetActiveWindow() };
        dialog.filter = filter.as_ptr();
        dialog.filter_index = 1;
        dialog.file = file.as_mut_ptr();
        dialog.max_file = file.len() as u32;
        dialog.title = title.as_ptr();
        dialog.flags = OFN_EXPLORER
            | OFN_OVERWRITEPROMPT
            | OFN_HIDEREADONLY
            | OFN_NOCHANGEDIR
            | OFN_PATHMUSTEXIST
            | OFN_ENABLESIZING;
        dialog.def_ext = extension.as_ptr();

        let accepted = unsafe { GetSaveFileNameW(&mut dialog) };
        if accepted == 0 {
            let code = unsafe { CommDlgExtendedError() };
            if code == 0 {
                return Ok(None);
            }
            return Err(format!("Windows Save dialog failed (0x{code:08X})"));
        }
        let length = file.iter().position(|unit| *unit == 0).unwrap_or(file.len());
        let path = OsString::from_wide(&file[..length]);
        if path.is_empty() {
            return Err("Windows Save dialog returned an empty path".into());
        }
        Ok(Some(PathBuf::from(path)))
    }
    #[cfg(not(windows))]
    {
        let _ = (suggested_name, spec);
        Err("Native Save As is currently supported on Windows x64 only".into())
    }
}

struct TempGuard {
    path: PathBuf,
    preserve_on_drop: bool,
    restore_permissions: Option<fs::Permissions>,
}

impl TempGuard {
    fn new(path: PathBuf) -> Self {
        Self {
            path,
            preserve_on_drop: false,
            restore_permissions: None,
        }
    }

    fn preserve(&mut self) {
        self.preserve_on_drop = true;
    }
}

impl Drop for TempGuard {
    fn drop(&mut self) {
        if !self.preserve_on_drop {
            let _ = fs::remove_file(&self.path);
        }
    }
}

fn create_temp_file(parent: &Path) -> io::Result<(PathBuf, File)> {
    for _ in 0..128 {
        let sequence = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
        let path = parent.join(format!(
            ".mano-studio-{}-{sequence}.tmp",
            std::process::id()
        ));
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(file) => return Ok((path, file)),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        }
    }
    Err(io::Error::new(
        io::ErrorKind::AlreadyExists,
        "Unable to allocate a unique temporary export file",
    ))
}

fn verify_saved_bytes(destination: &Path, bytes: &[u8]) -> io::Result<()> {
    let saved = fs::read(destination)?;
    if saved.len() != bytes.len() || saved.as_slice() != bytes {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Saved export failed byte-for-byte verification",
        ));
    }
    Ok(())
}

fn restore_after_failure(
    backup: &mut TempGuard,
    destination: &Path,
    original_error: io::Error,
) -> io::Error {
    let destination_exists = match fs::symlink_metadata(destination) {
        Ok(metadata) if metadata.file_type().is_file() => true,
        Ok(_) => {
            backup.preserve();
            return io::Error::new(
                original_error.kind(),
                format!(
                    "{original_error}; rollback blocked because the destination is not a regular file; original data retained at {}",
                    backup.path.display()
                ),
            );
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => false,
        Err(rollback_error) => {
            backup.preserve();
            return io::Error::new(
                original_error.kind(),
                format!(
                    "{original_error}; rollback status could not be checked: {rollback_error}; original data retained at {}",
                    backup.path.display()
                ),
            );
        }
    };

    if let Some(permissions) = backup.restore_permissions.clone() {
        if let Err(permission_error) = fs::set_permissions(&backup.path, permissions) {
            backup.preserve();
            return io::Error::new(
                original_error.kind(),
                format!(
                    "{original_error}; rollback could not restore backup permissions: {permission_error}; original data retained at {}",
                    backup.path.display()
                ),
            );
        }
    }

    match replace_atomically(&backup.path, destination, destination_exists) {
        Ok(()) => original_error,
        Err(rollback_error) => {
            backup.preserve();
            io::Error::new(
                original_error.kind(),
                format!(
                    "{original_error}; automatic rollback failed: {rollback_error}; original data retained at {}",
                    backup.path.display()
                ),
            )
        }
    }
}

pub(crate) fn write_atomically(destination: &Path, bytes: &[u8]) -> io::Result<()> {
    write_atomically_with(
        destination,
        bytes,
        |file, payload| {
            file.write_all(payload)?;
            file.flush()?;
            file.sync_all()
        },
        verify_saved_bytes,
    )
}

fn write_atomically_with<W, V>(
    destination: &Path,
    bytes: &[u8],
    write_temporary: W,
    verify: V,
) -> io::Result<()>
where
    W: FnOnce(&mut File, &[u8]) -> io::Result<()>,
    V: FnOnce(&Path, &[u8]) -> io::Result<()>,
{
    let parent = destination
        .parent()
        .filter(|value| !value.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    let (temporary_path, mut file) = create_temp_file(parent)?;
    let temporary_guard = TempGuard::new(temporary_path.clone());

    write_temporary(&mut file, bytes)?;
    drop(file);

    let destination_metadata = match fs::symlink_metadata(destination) {
        Ok(metadata) if metadata.file_type().is_file() => Some(metadata),
        Ok(_) => {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "The selected destination is not a regular file",
            ));
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => None,
        Err(error) => return Err(error),
    };
    let destination_exists = destination_metadata.is_some();

    // Keep a same-directory rollback copy before replacing an existing file.
    // If the post-replacement readback fails, the previous bytes can be restored.
    let mut backup_guard = if let Some(metadata) = destination_metadata.as_ref() {
        let (backup_path, mut backup_file) = create_temp_file(parent)?;
        let mut guard = TempGuard::new(backup_path.clone());
        guard.restore_permissions = Some(metadata.permissions());
        let mut original = File::open(destination)?;
        let copied = io::copy(&mut original, &mut backup_file)?;
        if copied != metadata.len() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Could not create a complete rollback copy of the existing export",
            ));
        }
        backup_file.flush()?;
        backup_file.sync_all()?;
        drop(backup_file);
        Some(guard)
    } else {
        None
    };

    if let Err(error) = replace_atomically(&temporary_path, destination, destination_exists) {
        if let Some(backup) = backup_guard.as_mut() {
            return Err(restore_after_failure(backup, destination, error));
        }
        return Err(error);
    }

    if let Err(error) = verify(destination, bytes) {
        if let Some(backup) = backup_guard.as_mut() {
            return Err(restore_after_failure(backup, destination, error));
        }
        if let Err(remove_error) = fs::remove_file(destination) {
            return Err(io::Error::new(
                error.kind(),
                format!("{error}; could not remove the unverified new export: {remove_error}"),
            ));
        }
        return Err(error);
    }

    drop(backup_guard);
    drop(temporary_guard);
    Ok(())
}

#[cfg(windows)]
fn replace_atomically(temporary: &Path, destination: &Path, exists: bool) -> io::Result<()> {
    use std::os::windows::ffi::OsStrExt;
    use std::ptr::{null, null_mut};

    #[link(name = "kernel32")]
    extern "system" {
        fn MoveFileExW(existing: *const u16, new: *const u16, flags: u32) -> i32;
        fn ReplaceFileW(
            replaced: *const u16,
            replacement: *const u16,
            backup: *const u16,
            flags: u32,
            exclude: *mut std::ffi::c_void,
            reserved: *mut std::ffi::c_void,
        ) -> i32;
    }

    const MOVEFILE_WRITE_THROUGH: u32 = 0x0000_0008;
    fn wide(path: &Path) -> Vec<u16> {
        path.as_os_str()
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    let temporary_wide = wide(temporary);
    let destination_wide = wide(destination);

    if exists {
        let replaced = unsafe {
            ReplaceFileW(
                destination_wide.as_ptr(),
                temporary_wide.as_ptr(),
                null(),
                0,
                null_mut(),
                null_mut(),
            )
        };
        if replaced != 0 {
            return Ok(());
        }
        let original_error = io::Error::last_os_error();
        if matches!(
            fs::symlink_metadata(destination),
            Err(error) if error.kind() == io::ErrorKind::NotFound
        ) {
            let moved = unsafe {
                MoveFileExW(
                    temporary_wide.as_ptr(),
                    destination_wide.as_ptr(),
                    MOVEFILE_WRITE_THROUGH,
                )
            };
            if moved != 0 {
                return Ok(());
            }
            return Err(io::Error::last_os_error());
        }
        return Err(original_error);
    }

    let moved = unsafe {
        MoveFileExW(
            temporary_wide.as_ptr(),
            destination_wide.as_ptr(),
            MOVEFILE_WRITE_THROUGH,
        )
    };
    if moved != 0 {
        Ok(())
    } else {
        Err(io::Error::last_os_error())
    }
}

#[cfg(not(windows))]
fn replace_atomically(temporary: &Path, destination: &Path, exists: bool) -> io::Result<()> {
    if exists {
        fs::rename(temporary, destination)
    } else {
        // hard_link is an atomic create-new operation: a concurrent destination is never replaced.
        fs::hard_link(temporary, destination)?;
        let _ = fs::remove_file(temporary);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn native_save_lease_rejects_competing_call_and_releases_on_drop() {
        let active = AtomicBool::new(false);
        let first = claim_dialog(&active).expect("first native save");
        std::thread::scope(|scope| {
            assert_eq!(
                scope.spawn(|| claim_dialog(&active).err()).join().unwrap().as_deref(),
                Some(NATIVE_SAVE_BUSY)
            );
        });
        assert!(active.load(Ordering::Acquire));
        drop(first);
        let retry = claim_dialog(&active).expect("retry after native completion");
        drop(retry);
        assert!(!active.load(Ordering::Acquire));
    }

    fn test_dir(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let path = std::env::temp_dir().join(format!(
            "mano-export-test-{}-{label}-{nonce}",
            std::process::id()
        ));
        fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn trace_formats_are_distinct_and_source_size_limit_is_unchanged() {
        for (format,ext) in [("trace_json","json"),("trace_csv","csv")] {
            assert_eq!(format_spec(format).unwrap().extension,ext);
            assert!(check_export_size(MAX_TRACE_EXPORT_BYTES,format).is_ok());
            assert!(check_export_size(MAX_TRACE_EXPORT_BYTES+1,format).is_err());
            assert_eq!(safe_export_name("report.txt",ext).unwrap(),format!("report.{ext}"));
        }
        for kind in ["asm","guided","rtl","mano"] {
            assert!(check_export_size(MAX_EXPORT_BYTES,kind).is_ok());
            assert!(check_export_size(MAX_EXPORT_BYTES+1,kind).is_err());
        }
        assert!(format_spec("exe").is_err());
    }
    #[test]
    fn audit_formats_use_separate_limits_and_atomic_exact_bytes() {
        let root = test_dir("audit");
        for (kind, ext, data) in [
            ("audit_json", "json", "{\"format\":\"mano-machine-word-audit\",\"matches\":false}\n"),
            ("audit_csv", "csv", "scope,key,reference_hex,rebuilt_hex\r\ninstruction-listing,1,7800,7001\r\n"),
        ] {
            let spec = format_spec(kind).unwrap();
            assert_eq!(spec.extension, ext);
            assert!(check_export_size(4 * MAX_EXPORT_BYTES, kind).is_ok());
            assert!(check_export_size(4 * MAX_EXPORT_BYTES + 1, kind).is_err());
            let name = safe_export_name("گزارش آزمون.txt", ext).unwrap();
            assert_eq!(name, format!("گزارش آزمون.{ext}"));
            let mut path = root.join(name);
            ensure_extension(&mut path, ext).unwrap();
            write_atomically(&path, b"old report").unwrap();
            write_atomically(&path, data.as_bytes()).unwrap();
            assert_eq!(fs::read(path).unwrap(), data.as_bytes());
        }
        let mut wrong = root.join("report.exe");
        assert!(ensure_extension(&mut wrong, "json").is_err());
        assert_eq!(fs::read_dir(&root).unwrap().count(), 2);
        fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn suggested_names_keep_persian_and_force_the_selected_extension() {
        assert_eq!(
            safe_export_name("تمرین نهایی.asm", "asm").unwrap(),
            "تمرین نهایی.asm"
        );
        assert_eq!(
            safe_export_name("تمرین‌نهایی.asm", "asm").unwrap(),
            "تمرین‌نهایی.asm"
        );
        assert_eq!(
            safe_export_name("C:\\temp\\program.txt", "rtl").unwrap(),
            "C__temp_program.rtl"
        );
    }

    #[test]
    fn suggested_names_reject_empty_and_all_reserved_device_basenames() {
        assert!(safe_export_name("...", "asm").is_err());

        let mut reserved = vec![
            "CON".to_owned(), "PRN".to_owned(), "AUX".to_owned(), "NUL".to_owned(),
        ];
        for number in 1..=9 {
            reserved.push(format!("COM{number}"));
            reserved.push(format!("LPT{number}"));
        }
        reserved.extend([
            "COM¹", "COM²", "COM³", "LPT¹", "LPT²", "LPT³", "com¹", "lpt³",
        ].into_iter().map(str::to_owned));

        for name in reserved {
            for candidate in [format!("{name}.asm"), format!("{name}.backup.txt")] {
                assert!(
                    safe_export_name(&candidate, "asm").is_err(),
                    "Windows device name must be rejected: {candidate}"
                );
            }
        }
        for candidate in ["NUL.tar.gz", "CON .backup.txt"] {
            assert!(
                safe_export_name(candidate, "asm").is_err(),
                "Windows device basename must be rejected before multiple extensions: {candidate}"
            );
        }

        assert_eq!(
            safe_export_name("تمرین.نسخه.نهایی.rtl", "rtl").unwrap(),
            "تمرین.نسخه.نهایی.rtl"
        );
    }

    #[test]
    fn selected_extension_is_appended_but_mismatches_are_rejected() {
        let mut path = PathBuf::from("program");
        ensure_extension(&mut path, "asm").unwrap();
        assert_eq!(path, PathBuf::from("program.asm"));
        let mut wrong = PathBuf::from("program.txt");
        assert!(ensure_extension(&mut wrong, "rtl").is_err());
        assert_eq!(wrong, PathBuf::from("program.txt"));
    }

    #[test]
    fn atomic_export_writes_exact_utf8_and_replaces_existing_file() {
        let directory = test_dir("replace");
        let destination = directory.join("program.rtl");
        let first = "AC ← 0\nS ← 0\n".as_bytes();
        let second = "AC ← AC + DR\nS ← 0\n".as_bytes();

        write_atomically(&destination, first).unwrap();
        assert_eq!(fs::read(&destination).unwrap(), first);
        write_atomically(&destination, second).unwrap();
        assert_eq!(fs::read(&destination).unwrap(), second);

        let leftovers = fs::read_dir(&directory)
            .unwrap()
            .filter_map(Result::ok)
            .filter(|entry| entry.file_name().to_string_lossy().ends_with(".tmp"))
            .count();
        assert_eq!(leftovers, 0);
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn failed_export_does_not_destroy_a_non_file_destination() {
        let directory = test_dir("directory");
        let destination = directory.join("protected.asm");
        fs::create_dir(&destination).unwrap();
        let result = write_atomically(&destination, b"new content");
        assert!(result.is_err());
        assert!(destination.is_dir());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn partial_temporary_write_failure_preserves_existing_file() {
        let directory = test_dir("partial-write");
        let destination = directory.join("protected.asm");
        fs::write(&destination, b"original bytes").unwrap();

        let result = write_atomically_with(
            &destination,
            b"replacement bytes",
            |file, payload| {
                file.write_all(&payload[..4])?;
                Err(io::Error::new(
                    io::ErrorKind::Other,
                    "injected partial temporary write failure",
                ))
            },
            verify_saved_bytes,
        );

        assert!(result.is_err());
        assert_eq!(fs::read(&destination).unwrap(), b"original bytes");
        let leftovers = fs::read_dir(&directory)
            .unwrap()
            .filter_map(Result::ok)
            .filter(|entry| entry.file_name().to_string_lossy().ends_with(".tmp"))
            .count();
        assert_eq!(leftovers, 0);
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn post_replacement_readback_failure_restores_existing_file() {
        let directory = test_dir("rollback");
        let destination = directory.join("protected.asm");
        fs::write(&destination, b"original bytes").unwrap();

        let result = write_atomically_with(
            &destination,
            b"replacement bytes",
            |file, payload| {
                file.write_all(payload)?;
                file.flush()?;
                file.sync_all()
            },
            |_path, _payload| {
                Err(io::Error::new(
                    io::ErrorKind::Other,
                    "injected post-replacement readback failure",
                ))
            },
        );

        assert!(result.is_err());
        assert_eq!(fs::read(&destination).unwrap(), b"original bytes");
        let leftovers = fs::read_dir(&directory)
            .unwrap()
            .filter_map(Result::ok)
            .filter(|entry| entry.file_name().to_string_lossy().ends_with(".tmp"))
            .count();
        assert_eq!(leftovers, 0);
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn post_replacement_readback_failure_removes_unverified_new_file() {
        let directory = test_dir("new-rollback");
        let destination = directory.join("new.asm");

        let result = write_atomically_with(
            &destination,
            b"new bytes",
            |file, payload| {
                file.write_all(payload)?;
                file.flush()?;
                file.sync_all()
            },
            |_path, _payload| {
                Err(io::Error::new(
                    io::ErrorKind::Other,
                    "injected post-replacement readback failure",
                ))
            },
        );

        assert!(result.is_err());
        assert!(!destination.exists());
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn export_limit_is_one_mib() {
        assert_eq!(MAX_EXPORT_BYTES, 1_048_576);
    }
}
