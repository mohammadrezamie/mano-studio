#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, State};

struct StartupProbe {
    enabled: bool,
    completed: AtomicBool,
}

// Acknowledgment only: no filesystem, network or process-spawning API.
#[tauri::command]
fn frontend_ready(app: tauri::AppHandle, probe: State<'_, StartupProbe>) {
    if probe.enabled && !probe.completed.swap(true, Ordering::SeqCst) {
        app.exit(0);
    }
}

fn main() {
    let enabled = std::env::args().skip(1).any(|arg| arg == "--smoke-test");
    tauri::Builder::default()
        .manage(StartupProbe { enabled, completed: AtomicBool::new(false) })
        .invoke_handler(tauri::generate_handler![frontend_ready])
        .setup(move |app| {
            if enabled {
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(30));
                    if !handle.state::<StartupProbe>().completed.load(Ordering::SeqCst) {
                        handle.exit(2);
                    }
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Mano Studio desktop startup failed");
}
