//! Installed WebView smoke-only disk download verification.
//! No path or expected bytes can be supplied over IPC, and no new plugin grants.
use std::{fs, path::PathBuf, sync::{Arc, Mutex}, time::{SystemTime, UNIX_EPOCH}};
use tauri::{AppHandle, Manager, webview::DownloadEvent};

#[derive(Clone)]
pub struct Probe(Arc<Inner>);
struct Inner { dir: PathBuf, progress: Mutex<Progress> }
#[derive(Default)]
struct Progress { count: u8, pending: bool, failed: bool }
impl Drop for Inner {
    fn drop(&mut self) { let _ = fs::remove_dir_all(&self.dir); }
}
const ASM: &str = "LDA 300\nADD 301\nSTA 302\nHLT\n";
const RTL: &str = "# LDA 300 | program address 100\nAC ← M[300]\n\n# ADD 301 | program address 101\nAC ← AC + M[301]\n\n# STA 302 | program address 102\nM[302] ← AC\n\n# HLT | program address 103\nS ← 0\n";
impl Probe {
    pub fn new() -> std::io::Result<Self> {
        let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
        let dir = std::env::temp_dir().join(format!("mano-export-{}-{nonce}", std::process::id()));
        fs::create_dir(&dir)?;
        Ok(Self(Arc::new(Inner { dir, progress: Mutex::new(Progress::default()) })))
    }
    pub fn handle(&self, event: DownloadEvent<'_>) -> bool {
        let Ok(mut state) = self.0.progress.lock() else { return false; };
        let (name, expected) = match state.count {
            0 => ("program.asm", ASM),
            1 => ("program.rtl", RTL),
            _ => return false,
        };
        let target = self.0.dir.join(name);
        match event {
            DownloadEvent::Requested { url, destination } => {
                if state.failed || state.pending || url.scheme() != "blob" ||
                    destination.file_name().and_then(|n| n.to_str()) != Some(name) || target.exists() {
                    state.failed = true;
                    return false;
                }
                *destination = target;
                state.pending = true;
            }
            DownloadEvent::Finished { success, path, .. } => {
                if !state.pending || !success || path.as_ref() != Some(&target) ||
                    fs::read(&target).ok().as_deref() != Some(expected.as_bytes()) {
                    state.failed = true;
                } else {
                    state.count += 1;
                }
                state.pending = false;
            }
            _ => {}
        }
        true
    }
}
#[tauri::command]
pub fn download_count(app: AppHandle) -> Result<u8, &'static str> {
    let probe = app.try_state::<Probe>().ok_or("Disk probe unavailable outside smoke mode")?;
    let state = probe.0.progress.lock().map_err(|_| "Disk probe lock failed")?;
    if state.failed { Err("Physical download failed or bytes differed") } else { Ok(state.count) }
}
