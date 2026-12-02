//! Installed WebView smoke-only disk download verification.
//! No path or expected bytes can be supplied over IPC, and no new plugin grants.
use std::{fs, path::PathBuf, sync::{Arc, Mutex}, time::{SystemTime, UNIX_EPOCH}};
use tauri::{AppHandle, Manager, webview::DownloadEvent};

#[derive(Clone)]
pub struct Probe(Arc<Inner>);
struct Inner { dir: PathBuf, rtl_only: bool, progress: Mutex<Progress> }
#[derive(Default)]
struct Progress { count: u8, pending: bool, failure: u8 }
impl Drop for Inner {
    fn drop(&mut self) { let _ = fs::remove_dir_all(&self.dir); }
}
const ASM: &str = "LDA 300\nADD 301\nSTA 302\nHLT\n";
const RTL: &str = "# LDA 300 | program address 100\nAC ← M[300]\n\n# ADD 301 | program address 101\nAC ← AC + M[301]\n\n# STA 302 | program address 102\nM[302] ← AC\n\n# HLT | program address 103\nS ← 0\n";
impl Probe {
    pub fn new(rtl_only:bool) -> std::io::Result<Self> {
        let nonce = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
        let dir = std::env::temp_dir().join(format!("mano-export-{}-{nonce}", std::process::id()));
        fs::create_dir(&dir)?;
        Ok(Self(Arc::new(Inner { dir, rtl_only, progress: Mutex::new(Progress::default()) })))
    }
    pub fn handle(&self, event: DownloadEvent<'_>) -> bool {
        let Ok(mut state) = self.0.progress.lock() else { return false; };
        let (name, expected) = match (self.0.rtl_only,state.count) {
            (false,0) => ("program.asm", ASM),
            (false,1)|(true,0) => ("program.rtl", RTL),
            _ => return false,
        };
        let target = self.0.dir.join(name);
        match event {
            DownloadEvent::Requested { url, destination } => {
                // Retain every original acceptance condition; identify the first failure.
                if state.failure!=0{return false;}
                state.failure=if state.pending { 21 } else if url.scheme()!="blob" { 22 }
                    else if destination.file_name().and_then(|n| n.to_str())!=Some(name) { 23 }
                    else if target.exists() { 24 } else { 0 };
                if state.failure!=0{return false;}
                *destination = target;
                state.pending = true;
            }
            DownloadEvent::Finished { success, path, .. } => {
                if state.failure==0 {
                    state.failure=if !state.pending { 21 } else if !success { 25 }
                        else if path.as_ref()!=Some(&target) { 26 }
                        else { match fs::read(&target) {
                            Err(_)=>27, Ok(bytes) if bytes!=expected.as_bytes()=>28, Ok(_)=>0,
                        }};
                    if state.failure==0{state.count+=1;}
                }
                state.pending = false;
            }
            _ => {}
        }
        true
    }
}
#[derive(serde::Serialize)]
pub struct DownloadStatus{count:u8,pending:bool,failure:u8,rtl_only:bool}
#[tauri::command]
pub fn download_count(app: AppHandle) -> Result<DownloadStatus, &'static str> {
    let probe = app.try_state::<Probe>().ok_or("Disk probe unavailable outside smoke mode")?;
    let state = probe.0.progress.lock().map_err(|_| "Disk probe lock failed")?;
    Ok(DownloadStatus{count:state.count,pending:state.pending,failure:state.failure,rtl_only:probe.0.rtl_only})
}
