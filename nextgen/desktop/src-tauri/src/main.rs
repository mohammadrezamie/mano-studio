#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, State};

#[derive(serde::Deserialize)]
struct CircuitNode {
    id: String,
    #[serde(rename = "type")]
    kind: String,
    value: Option<u8>,
}
#[derive(serde::Deserialize)]
struct CircuitWire { from: String, to: String, pin: usize }
#[derive(serde::Serialize)]
struct CircuitFault { code: String, detail: String }
#[tauri::command]
fn simulate_circuit(nodes: Vec<CircuitNode>, wires: Vec<CircuitWire>) -> Result<std::collections::BTreeMap<String, Option<u8>>, CircuitFault> {
    if nodes.len() > mano_core::MAX_NODES || wires.len() > mano_core::MAX_WIRES {
        return Err(CircuitFault { code: "LIMIT".into(), detail: "Circuit exceeds model limits".into() });
    }
    let nodes=nodes.into_iter().map(|n| {
        let gate=mano_core::Gate::parse(&n.kind).ok_or_else(|| CircuitFault {code:"GATE_TYPE".into(),detail:n.kind.clone()})?;
        Ok(mano_core::Node{id:n.id,gate,value:n.value})
    }).collect::<Result<Vec<_>,CircuitFault>>()?;
    let wires=wires.into_iter().map(|w|mano_core::Wire{from:w.from,to:w.to,pin:w.pin}).collect::<Vec<_>>();
    mano_core::simulate(&nodes,&wires).map_err(|e|CircuitFault{code:e.code.into(),detail:e.detail})
}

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
        .invoke_handler(tauri::generate_handler![frontend_ready, simulate_circuit])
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
