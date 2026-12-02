#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;
mod cpu;
mod export_probe;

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
fn circuit_model(nodes: Vec<CircuitNode>, wires: Vec<CircuitWire>) -> Result<(Vec<mano_core::Node>,Vec<mano_core::Wire>), CircuitFault> {
    if nodes.len() > mano_core::MAX_NODES || wires.len() > mano_core::MAX_WIRES {
        return Err(CircuitFault { code: "LIMIT".into(), detail: "Circuit exceeds model limits".into() });
    }
    let nodes=nodes.into_iter().map(|n| {
        let gate=mano_core::Gate::parse(&n.kind).ok_or_else(|| CircuitFault {code:"GATE_TYPE".into(),detail:n.kind.clone()})?;
        Ok(mano_core::Node{id:n.id,gate,value:n.value})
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
#[derive(serde::Serialize)]
struct RtlDiagnostic { line: usize, column: usize, code: String, message: String }
#[derive(serde::Serialize)]
struct RtlOutput { assembly: String, lines: Vec<usize>, guidance: Option<String> }

#[tauri::command]
fn translate_rtl(source: String, mode: String) -> Result<RtlOutput, RtlDiagnostic> {
    use mano_core::rtl::{translate_shorthand, translate_timed, translate_untimed, translate_auto};
    let mut guidance=None;
    let mapped = match mode.as_str() {
        "guided" => mano_core::rtl::translate_guided(&source).map(|result| { guidance=result.guidance.map(str::to_owned); result.lines.into_iter().map(|i|(i.assembly,i.line)).collect::<Vec<_>>() }),
        "shorthand" => translate_shorthand(&source).map(|items| items.iter().map(|i|(i.assembly(),i.line)).collect::<Vec<_>>()),
        "timed" => translate_timed(&source).map(|items| items.iter().map(|i|(i.assembly(),i.line)).collect::<Vec<_>>()),
        "untimed" => translate_untimed(&source).map(|items| items.into_iter().map(|i|(i.assembly,i.line)).collect::<Vec<_>>()),
        "auto" => translate_auto(&source).map(|items| items.into_iter().map(|i|(i.assembly,i.line)).collect::<Vec<_>>()),
        _ => return Err(RtlDiagnostic { line: 1, column: 1, code:"RTL_MODE".into(), message:"Unknown translator mode".into() }),
    }.map_err(|d|RtlDiagnostic{line:d.line,column:d.column,code:d.code.into(),message:d.message.into()})?;
    Ok(RtlOutput { assembly: mapped.iter().map(|(s,_)|s.as_str()).collect::<Vec<_>>().join("\n"), lines: mapped.iter().map(|(_,l)|*l).collect(), guidance })
}

#[derive(serde::Serialize)]
struct ReverseOutput {rtl:String,lines:Vec<usize>,data_words:usize,symbolic:bool}
#[tauri::command]
fn translate_assembly(source:String,mode:String)->Result<ReverseOutput,RtlDiagnostic>{
 use mano_core::rtl::{assembly_to_rtl,ReverseMode};
 let mode=ReverseMode::parse(&mode).ok_or_else(||RtlDiagnostic{line:1,column:1,code:"RTL_MODE".into(),message:"Unknown reverse translator mode".into()})?;
 let result=assembly_to_rtl(&source,mode).map_err(|d|RtlDiagnostic{line:d.line,column:d.column,code:d.code.into(),message:d.message.into()})?;
 Ok(ReverseOutput{rtl:result.rtl,lines:result.blocks.iter().map(|b|b.line).collect(),data_words:result.data_words,symbolic:result.symbolic})
}
#[tauri::command]
fn smoke_enabled(probe: State<'_, StartupProbe>) -> bool { probe.enabled }

fn safe_export_name(input:&str,extension:&str)->Result<String,String>{
    if input.len()>256{return Err("Export filename is too long".into());}
    let cleaned=input.chars().filter(|c|c.is_alphanumeric()||matches!(c,'-'|'_'|'.'|' ')).collect::<String>();
    let trimmed=cleaned.trim().trim_matches('.').to_string();
    let stem=trimmed.rsplit_once('.').map(|(s,_)|s).unwrap_or(&trimmed).trim().trim_matches('.').to_string();
    if stem.is_empty(){return Err("Export filename is empty after sanitization".into());}
    Ok(format!("{stem}.{extension}"))
}

#[tauri::command]
async fn save_export_file(window:tauri::WebviewWindow,app:tauri::AppHandle,content:String,file_name:String,format:String)->Result<Option<String>,String>{
    if content.len()>1_048_576{return Err("Export exceeds one MiB".into());}
    let (extension,title,filter)=match format.as_str(){
        "asm"=>("asm","Save Mano assembly","Mano Assembly"),
        "guided"=>("asm","Save guided Mano assembly","Guided Mano Assembly"),
        "rtl"=>("rtl","Save Mano RTL source","Mano RTL source"),
        _=>return Err("Unsupported export format".into()),
    };
    let safe_name=safe_export_name(&file_name,extension)?;
    if app.state::<StartupProbe>().enabled{
        let probe=app.try_state::<export_probe::Probe>().ok_or("Native export probe unavailable")?;
        return probe.save(&format,&content,&safe_name).map(Some);
    }
    let Some(selected)=window.dialog().file().set_parent(&window).set_title(title).set_file_name(safe_name).add_filter(filter,&[extension]).blocking_save_file() else{return Ok(None);};
    let mut path=selected.into_path().map_err(|e|format!("Invalid save path: {e}"))?;
    if !path.extension().and_then(|v|v.to_str()).is_some_and(|v|v.eq_ignore_ascii_case(extension)){
        return Err(format!("Please choose a filename ending in .{extension}; no file was written"));
    }
    std::fs::write(&path,content.as_bytes()).map_err(|e|format!("Unable to write export: {e}"))?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
fn export_count(app:tauri::AppHandle)->Result<export_probe::Status,String>{
    let probe=app.try_state::<export_probe::Probe>().ok_or("Export count is available only in smoke mode")?;
    probe.status()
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

// Smoke-only bounded exit status: production calls cannot terminate the app.
#[tauri::command]
fn frontend_failed(app: tauri::AppHandle, probe: State<'_, StartupProbe>, stage:u8) {
    if probe.enabled && (10..=40).contains(&stage) && !probe.completed.swap(true, Ordering::SeqCst) {
        app.exit(i32::from(stage));
    }
}
fn main() {
    let args=std::env::args().skip(1).collect::<Vec<_>>();
    let enabled=args.iter().any(|arg|arg=="--smoke-test");
    let rtl_only=enabled&&args.iter().any(|arg|arg=="--smoke-rtl-first");
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(StartupProbe { enabled, completed: AtomicBool::new(false) })
        .invoke_handler(tauri::generate_handler![frontend_ready, frontend_failed, simulate_circuit, capture_circuit, circuit_truth_table, trace_flip_flop, trace_register, translate_rtl, translate_assembly, smoke_enabled, save_export_file, export_count, cpu::trace_cpu])
        .setup(move |app| {
            if enabled {
                app.manage(export_probe::Probe::new(rtl_only)?);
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
