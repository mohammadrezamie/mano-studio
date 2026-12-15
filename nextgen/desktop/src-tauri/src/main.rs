#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, State};
mod cpu;
mod arithmetic;
mod cache;
mod export;
mod export_probe;
mod updater;
mod package_evidence;
mod karnaugh;
mod databus;
mod multiprocessor;
mod cpu_dma;
mod architecture;
mod microprogram;
mod memory;
mod virtual_memory;
mod io_transfer;
mod io_control;

#[derive(serde::Deserialize)]
struct CircuitNode {
    id: String,
    #[serde(rename = "type")]
    kind: String,
    value: Option<u8>,
    arity: Option<usize>,
}
#[derive(serde::Deserialize)]
struct CircuitWire { from: String, to: String, pin: usize }
#[derive(serde::Serialize)]
struct CircuitFault { code: String, detail: String }
fn circuit_model(nodes: Vec<CircuitNode>, wires: Vec<CircuitWire>) -> Result<(Vec<mano_core::Node>,Vec<mano_core::Wire>), CircuitFault> {
    if nodes.len() > mano_core::MAX_NODES || wires.len() > mano_core::MAX_WIRES {
        return Err(CircuitFault { code: "LIMIT".into(), detail: "Circuit exceeds model limits".into() });
    }
    let nodes=nodes.into_iter().map(|n| {
        let gate=mano_core::Gate::parse(&n.kind).ok_or_else(|| CircuitFault {code:"GATE_TYPE".into(),detail:n.kind.clone()})?;
        Ok(mano_core::Node{id:n.id,gate,value:n.value,arity:n.arity})
    }).collect::<Result<Vec<_>,CircuitFault>>()?;
    let wires=wires.into_iter().map(|w|mano_core::Wire{from:w.from,to:w.to,pin:w.pin}).collect::<Vec<_>>();
    Ok((nodes,wires))
}
#[tauri::command]
fn simulate_circuit(nodes: Vec<CircuitNode>, wires: Vec<CircuitWire>) -> Result<std::collections::BTreeMap<String, Option<u8>>, CircuitFault> {
    let (nodes,wires)=circuit_model(nodes,wires)?;
    mano_core::simulate(&nodes,&wires).map_err(|e|CircuitFault{code:e.code.into(),detail:e.detail})
}
#[derive(serde::Deserialize)]
struct CaptureSample{clock:bool,inputs:std::collections::BTreeMap<String,u8>}
#[derive(serde::Serialize)]
struct CaptureOutput{clock:bool,d:bool,q:bool,rising:bool}
#[tauri::command]
fn capture_circuit(nodes:Vec<CircuitNode>,wires:Vec<CircuitWire>,net:String,initial:bool,samples:Vec<CaptureSample>)->Result<Vec<CaptureOutput>,CircuitFault>{
 if samples.len()>mano_core::sequential::MAX_SAMPLES{return Err(CircuitFault{code:"COMPOSE_LIMIT".into(),detail:"Too many samples".into()});}
 let(nodes,wires)=circuit_model(nodes,wires)?;
 let samples=samples.into_iter().map(|s|mano_core::composition::InputSample{clock:s.clock,inputs:s.inputs}).collect::<Vec<_>>();
 mano_core::composition::capture(&nodes,&wires,&net,initial,&samples).map(|frames|frames.into_iter().map(|f|CaptureOutput{clock:f.clock,d:f.d,q:f.q,rising:f.rising}).collect()).map_err(|e|CircuitFault{code:e.code.into(),detail:e.detail})
}
#[derive(serde::Serialize)]
struct TableRow { inputs:Vec<u8>, outputs:Vec<Option<u8>> }
#[derive(serde::Serialize)]
struct CircuitTable { inputs:Vec<String>, probes:Vec<String>, rows:Vec<TableRow> }
#[tauri::command]
fn circuit_truth_table(nodes:Vec<CircuitNode>,wires:Vec<CircuitWire>)->Result<CircuitTable,CircuitFault>{
    let (nodes,wires)=circuit_model(nodes,wires)?;
    let table=mano_core::truth::truth_table(&nodes,&wires).map_err(|e|CircuitFault{code:e.code.into(),detail:e.detail})?;
    Ok(CircuitTable{inputs:table.inputs,probes:table.probes,rows:table.rows.into_iter().map(|r|TableRow{inputs:r.inputs,outputs:r.outputs}).collect()})
}

#[derive(serde::Deserialize)]
struct SeqSample{clock:bool,a:bool,b:bool}
#[derive(serde::Serialize)]
struct SeqFrame{clock:bool,a:bool,b:bool,q:Option<bool>,rising:bool,forbidden:bool}
#[tauri::command]
fn trace_flip_flop(kind:String,initial:bool,samples:Vec<SeqSample>)->Result<Vec<SeqFrame>,CircuitFault>{
    use mano_core::sequential::{FlipFlop,Sample,trace,MAX_SAMPLES};
    if samples.len()>MAX_SAMPLES{return Err(CircuitFault{code:"SEQ_LIMIT".into(),detail:"At most 256 samples".into()});}
    let kind=FlipFlop::parse(&kind).ok_or_else(||CircuitFault{code:"SEQ_KIND".into(),detail:"Unknown flip-flop".into()})?;
    let samples=samples.into_iter().map(|s|Sample{clock:s.clock,a:s.a,b:s.b}).collect::<Vec<_>>();
    trace(kind,initial,&samples).map(|frames|frames.into_iter().map(|f|SeqFrame{clock:f.sample.clock,a:f.sample.a,b:f.sample.b,q:f.q,rising:f.rising,forbidden:f.forbidden}).collect()).map_err(|e|CircuitFault{code:e.code.into(),detail:e.detail})
}
#[derive(serde::Deserialize)]
struct RegSample{clock:bool,reset:bool,load:bool,enable:bool,data:u16,serial:bool,down:bool}
#[derive(serde::Serialize)]
struct RegFrame{value:u16,rising:bool,shifted_out:Option<bool>}
#[tauri::command]
fn trace_register(kind:String,width:u8,initial:u16,samples:Vec<RegSample>)->Result<Vec<RegFrame>,CircuitFault>{
    use mano_core::sequential::{register_trace,RegisterKind,RegisterSample,MAX_SAMPLES};
    if samples.len()>MAX_SAMPLES{return Err(CircuitFault{code:"SEQ_LIMIT".into(),detail:"At most 256 samples".into()});}
    let kind=RegisterKind::parse(&kind).ok_or_else(||CircuitFault{code:"REG_KIND".into(),detail:"Unknown register kind".into()})?;
    let samples=samples.into_iter().map(|s|RegisterSample{clock:s.clock,reset:s.reset,load:s.load,enable:s.enable,data:s.data,serial:s.serial,down:s.down}).collect::<Vec<_>>();
    register_trace(kind,width,initial,&samples).map(|frames|frames.into_iter().map(|f|RegFrame{value:f.value,rising:f.rising,shifted_out:f.shifted_out}).collect()).map_err(|e|CircuitFault{code:e.code.into(),detail:e.detail})
}
// Exact emitted ranges: forward joins instructions with one newline;
// reverse joins blocks with two. Program mode records ranges during rendering.
fn translation_origins<'a>(items:impl Iterator<Item=(usize,&'a str)>,blank_rows:usize)->Vec<(usize,usize,usize)>{
 let mut row=1;
 items.map(|(source,text)|{
  let end=row+text.lines().count().saturating_sub(1);
  let result=(source,row,end);
  row=end+1+blank_rows;
  result
 }).collect()
}
#[cfg(test)]
mod origin_tests {
 use super::*;
 #[test]
 fn standard_and_guided_origins_match_native_output(){
  let t=translate_rtl("# note\nAC ← 0\n\nAC ← AC + 1".into(),"auto".into()).unwrap();
  assert_eq!(t.assembly,"CLA\nINC");
  assert_eq!(t.origins,vec![(2,1,1),(4,2,2)]);
  let t=translate_rtl("M[200] ← 1".into(),"guided".into()).unwrap();
  assert_eq!(t.assembly,"CLA\nINC\nSTA 200");
  assert_eq!(t.origins,vec![(1,1,1),(1,2,2),(1,3,3)]);
 }
 #[test]
 fn reverse_block_ranges_exclude_separators_and_notices(){
  for mode in ["compact","timed","execution","addressed","untimed"]{
   let t=translate_assembly("ORG 100\nLDA 200\nHLT\nORG 200\nHEX 0001\nEND".into(),mode.into()).unwrap();
   let rows=t.rtl.lines().collect::<Vec<_>>();
   assert_eq!(t.origins.len(),2);
   assert_eq!(t.origins[0].0,2);assert_eq!(t.origins[1].0,3);
   let a=t.origins[0];let b=t.origins[1];
   assert_eq!(a.1,1);assert_eq!(b.1,a.2+2);
   assert!(rows[a.1-1..a.2].iter().any(|r|r.contains("LDA 200")));
   assert!(rows[b.1-1..b.2].iter().any(|r|r.contains("HLT")));
   assert!(b.2<rows.len());assert!(rows[b.2..].iter().any(|r|r.contains("Incomplete program")));
  }
 }
}
#[derive(Debug,serde::Serialize)]
struct RtlDiagnostic { line: usize, column: usize, code: String, message: String }
#[derive(serde::Serialize)]
struct RtlOutput { assembly: String, lines: Vec<usize>, origins:Vec<(usize,usize,usize)>, guidance: Option<String>, #[serde(skip_serializing_if="Option::is_none")] program:Option<ProgramInfo> }
#[derive(serde::Serialize)]
struct ProgramInfo{entry:u16,words:usize,data_words:usize}

#[tauri::command]
fn translate_rtl(source: String, mode: String) -> Result<RtlOutput, RtlDiagnostic> {
    use mano_core::rtl::{translate_shorthand, translate_timed, translate_untimed, translate_auto};
    if let Some((line,column))=mano_core::rtl::program_rtl_header_position(&source){
        if mode!="auto"{return Err(RtlDiagnostic{line,column,code:"RTL_PROGRAM_MODE".into(),message:"Full program RTL requires automatic mode".into()});}
        let result=mano_core::rtl::rtl_program_to_assembly(&source).map_err(|d|RtlDiagnostic{line:d.line,column:d.column,code:d.code.into(),message:d.message.into()})?;
        return Ok(RtlOutput{assembly:result.assembly,lines:result.lines,origins:result.origins,guidance:None,program:Some(ProgramInfo{entry:result.entry,words:result.words,data_words:result.data_words})});
    }
    let mut guidance=None;
    let mapped = match mode.as_str() {
        "guided" => mano_core::rtl::translate_guided(&source).map(|result| { guidance=result.guidance.map(str::to_owned); result.lines.into_iter().map(|i|(i.assembly,i.line)).collect::<Vec<_>>() }),
        "shorthand" => translate_shorthand(&source).map(|items| items.iter().map(|i|(i.assembly(),i.line)).collect::<Vec<_>>()),
        "timed" => translate_timed(&source).map(|items| items.iter().map(|i|(i.assembly(),i.line)).collect::<Vec<_>>()),
        "untimed" => translate_untimed(&source).map(|items| items.into_iter().map(|i|(i.assembly,i.line)).collect::<Vec<_>>()),
        "auto" => translate_auto(&source).map(|items| items.into_iter().map(|i|(i.assembly,i.line)).collect::<Vec<_>>()),
        _ => return Err(RtlDiagnostic { line: 1, column: 1, code:"RTL_MODE".into(), message:"Unknown translator mode".into() }),
    }.map_err(|d|RtlDiagnostic{line:d.line,column:d.column,code:d.code.into(),message:d.message.into()})?;
    let origins=translation_origins(mapped.iter().map(|(text,line)|(*line,text.as_str())),0);
    Ok(RtlOutput { assembly: mapped.iter().map(|(s,_)|s.as_str()).collect::<Vec<_>>().join("\n"), lines: mapped.iter().map(|(_,l)|*l).collect(), origins, guidance,program:None })
}

#[derive(serde::Serialize)]
struct ReverseOutput {rtl:String,lines:Vec<usize>,origins:Vec<(usize,usize,usize)>,data_words:usize,symbolic:bool,layout_omitted:bool,#[serde(skip_serializing_if="Option::is_none")] program:Option<ProgramInfo>}
#[tauri::command]
fn translate_assembly(source:String,mode:String)->Result<ReverseOutput,RtlDiagnostic>{
 use mano_core::rtl::{assembly_to_rtl,ReverseMode};
 if mode=="program"{
  let result=mano_core::rtl::assembly_to_program_rtl(&source).map_err(|d|RtlDiagnostic{line:d.line,column:d.column,code:d.code.into(),message:d.message.into()})?;
  return Ok(ReverseOutput{rtl:result.rtl,lines:result.lines,origins:result.origins,data_words:0,symbolic:true,layout_omitted:false,program:Some(ProgramInfo{entry:result.entry,words:result.words,data_words:result.data_words})});
 }
 let mode=ReverseMode::parse(&mode).ok_or_else(||RtlDiagnostic{line:1,column:1,code:"RTL_MODE".into(),message:"Unknown reverse translator mode".into()})?;
 let result=assembly_to_rtl(&source,mode).map_err(|d|RtlDiagnostic{line:d.line,column:d.column,code:d.code.into(),message:d.message.into()})?;
 let origins=translation_origins(result.blocks.iter().map(|b|(b.line,b.rtl.as_str())),1);
 Ok(ReverseOutput{rtl:result.rtl,lines:result.blocks.iter().map(|b|b.line).collect(),origins,data_words:result.data_words,symbolic:result.symbolic,layout_omitted:result.layout_omitted,program:None})
}
#[tauri::command]
async fn verify_translation_words(assembly:String,rtl:Option<String>,program:bool)->Result<serde_json::Value,serde_json::Value>{
 // Keep the bounded, potentially multi-pass compiler off the UI thread.
 tauri::async_runtime::spawn_blocking(move||verify_translation_words_inner(assembly,rtl,program)).await
  .map_err(|_|serde_json::json!({"stage":"unknown","line":1,"column":1,"code":"AUDIT_INTERNAL","message":"Machine-word audit worker did not complete"}))?
}
#[cfg(test)]
mod audit_ipc_tests{
 use super::*;
 #[test]
 fn audit_ipc_reports_literals_and_blocked_operands(){
  let a=verify_translation_words_inner("CLA\nINC".into(),Some("AC ← 0\nS ← 0".into()),false).unwrap();
  assert_eq!(a["matches"],false);assert_eq!(a["rows"][1]["expected"]["word"],0x7020);
  assert_eq!(a["rows"][1]["actual"]["word"],0x7001);
  let e=verify_translation_words_inner("LDA X".into(),None,false).unwrap_err();
  assert_eq!(e["stage"],"reference");assert_eq!(e["code"],"ASM_UNRESOLVED");
 }
}
fn verify_translation_words_inner(assembly:String,rtl:Option<String>,program:bool)->Result<serde_json::Value,serde_json::Value>{
 use mano_core::rtl::audit::{verify,AuditWord};
 let value=verify(&assembly,rtl.as_deref(),program).map_err(|e|serde_json::json!({"stage":e.stage,"line":e.diagnostic.line,"column":e.diagnostic.column,"code":e.diagnostic.code,"message":e.diagnostic.message}))?;
 let word=|w:Option<AuditWord>|w.map(|w|serde_json::json!({"word":w.word,"data":w.data}));
 Ok(serde_json::json!({"program":value.program,"provided_rtl":value.provided_rtl,"matches":value.matches(),"expected_entry":value.expected_entry,"actual_entry":value.actual_entry,"omitted_data":value.omitted_data,"omitted_layout":value.omitted_layout,
  "rows":value.rows.iter().map(|r|serde_json::json!({"key":r.key,"expected":word(r.expected),"actual":word(r.actual)})).collect::<Vec<_>>() }))
}
#[tauri::command]
async fn save_export_file(
    app: tauri::AppHandle,
    content: String,
    file_name: String,
    format: String,
) -> Result<Option<String>, String> {
    let lease = export::begin_export_dialog()?;
    if app.state::<StartupProbe>().enabled {
        let probe = app
            .try_state::<export_probe::Probe>()
            .ok_or("Native export probe unavailable")?;
        return probe.save(&format, &content).map(Some);
    }

    // The common Windows dialog must be created on Tauri's UI thread. Keep the
    // IPC command async so the WebView can paint its Saving state before the
    // modal native dialog is opened.
    let (sender, receiver) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let result = export::save_export_file(&content, &file_name, &format);
        // Keep ownership through the dialog and write, even if the caller goes away.
        drop(lease);
        let _ = sender.send(result);
    })
    .map_err(|error| format!("Could not open native Save dialog: {error}"))?;
    receiver
        .recv()
        .map_err(|_| "Native Save dialog did not return a result".to_string())?
}

#[tauri::command]
fn export_count(app: tauri::AppHandle) -> Result<export_probe::Status, String> {
    let probe = app
        .try_state::<export_probe::Probe>()
        .ok_or("Export count is available only in smoke mode")?;
    probe.status()
}

#[tauri::command]
fn smoke_enabled(probe: State<'_, StartupProbe>) -> bool { probe.enabled }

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

// Smoke-only bounded exit status: production calls cannot terminate the app.
#[tauri::command]
fn frontend_failed(app: tauri::AppHandle, probe: State<'_, StartupProbe>, stage:u8, message:String) {
    if probe.enabled && (10..=98).contains(&stage) && !probe.completed.swap(true, Ordering::SeqCst) {
        // Preserve the actual WebView/Tauri exception for CI diagnosis. This
        // bounded, PID-scoped file exists only in explicit smoke-test mode.
        let detail = message.chars().take(4_000).collect::<String>();
        let diagnostic = std::env::temp_dir().join(format!(
            "mano-studio-smoke-failure-{}.txt",
            std::process::id()
        ));
        let _ = std::fs::write(diagnostic, format!("stage={stage}\n{detail}"));
        app.exit(i32::from(stage));
    }
}
fn main() {
    let args = std::env::args().skip(1).collect::<Vec<_>>();
    let enabled = args.iter().any(|arg| arg == "--smoke-test");
    let rtl_first = enabled && args.iter().any(|arg| arg == "--smoke-rtl-first");
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().pubkey(updater::embedded_public_key()).build())
        .manage(StartupProbe { enabled, completed: AtomicBool::new(false) })
        .manage(updater::UpdateRuntimeState::default())
        .manage(cpu::DebugRuntime::default())
        .invoke_handler(tauri::generate_handler![frontend_ready, frontend_failed, simulate_circuit, capture_circuit, circuit_truth_table, trace_flip_flop, trace_register, translate_rtl, translate_assembly, verify_translation_words, smoke_enabled, save_export_file, export_count, updater::update_center_status, updater::check_for_update, updater::install_update, updater::cancel_update, cpu::trace_cpu, cpu::cpu_debug_start, cpu::cpu_debug_advance, cpu::cpu_debug_watch, cpu::cpu_debug_device, arithmetic::trace_arithmetic, cache::trace_cache, cache::replay_cpu_cache, karnaugh::minimize_karnaugh, memory::trace_memory, memory::search_cam, virtual_memory::trace_virtual_memory, io_transfer::trace_dma, io_transfer::trace_fifo, io_control::trace_handshake, io_control::trace_interrupts, databus::replay_databus, multiprocessor::trace_fabric, multiprocessor::trace_synchronization, multiprocessor::trace_coherence, cpu_dma::trace_cpu_dma, architecture::trace_architecture, microprogram::trace_microprogram, microprogram::assemble_microprogram])
        .setup(move |app| {
            if enabled {
                if let Some(expected) = args.iter().find_map(|arg| arg.strip_prefix("--smoke-expect-package=")) {
                    let actual = package_evidence::observe(app.handle(), updater::installed_channel());
                    if actual != expected {
                        return Err(std::io::Error::other(format!("Package evidence: expected {expected}, got {actual}")).into());
                    }
                    println!("Package evidence verified: {actual}");
                }
                app.manage(export_probe::Probe::new(rtl_first)?);
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(60));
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
