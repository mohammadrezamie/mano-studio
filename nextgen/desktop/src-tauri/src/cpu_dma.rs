use mano_core::{assembly::assemble_program,basic::{Computer,Registers},cpu_dma as dma};
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum Direction{ToMemory{words:Vec<u16>},FromMemory{count:u8}}
fn regs(r:Registers)->Value{json!({"ac":r.ac,"pc":r.pc,"sc":r.sc,"running":r.running,"e":r.e})}
#[tauri::command]
pub fn trace_cpu_dma(source:String,start:u16,mode:String,direction:Direction,schedule:Vec<String>,watch:Vec<u16>)->Result<Value,&'static str>{
 if source.len()>16384||schedule.len()>128||watch.len()>16{return Err("DMA_LIMIT");}
 let mode=match mode.as_str(){"burst"=>dma::Mode::Burst,"interleaved"=>dma::Mode::Interleaved,_=>return Err("DMA_MODE")};
 let direction=match direction{Direction::ToMemory{words}=>dma::Direction::ToMemory(words),Direction::FromMemory{count}=>dma::Direction::FromMemory(count)};
 let actions:Vec<_>=schedule.iter().map(|s|match s.as_str(){"C"=>Ok(dma::Action::Cpu),"D"=>Ok(dma::Action::Dma),_=>Err("DMA_ACTION")}).collect::<Result<_,_>>()?;
 let program=assemble_program(&source).map_err(|_|"DMA_ASSEMBLY")?;let mut machine=Computer::default();machine.load_program(&program).map_err(|_|"DMA_LOAD")?;
 let t=dma::trace(machine,&dma::Descriptor{start,direction,mode},&actions,&watch)?;
 Ok(json!({"frames":t.frames.iter().map(|f|json!({"action":if f.action==dma::Action::Cpu{"C"}else{"D"},"before":regs(f.before),"after":regs(f.after),"ticks":f.ticks.iter().map(|t|json!({"timing":t.timing,"rtl":t.rtl(),"read":t.memory_read,"write":t.memory_write})).collect::<Vec<_>>(),"transfers":f.transfers.iter().map(|t|json!({"address":t.address,"before":t.before,"value":t.value,"after":t.after,"write":t.write})).collect::<Vec<_>>(),"remaining":f.remaining,"completion":f.completion,"idle":f.idle,"watched":f.watched})).collect::<Vec<_>>(),"output":t.output,"remaining":t.remaining,"complete":t.complete,"registers":regs(t.registers),"watched":t.watched}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn native_shared_memory(){
 let t=trace_cpu_dma("ORG 100\nLDA 200\nHLT\nORG 200\nDEC 2\nEND".into(),0x200,"burst".into(),Direction::ToMemory{words:vec![9]},vec!["D".into(),"C".into()],vec![0x200]).unwrap();
 assert_eq!(t["frames"][1]["after"]["ac"],9);assert_eq!(t["frames"][1]["ticks"][4]["read"],json!([512,9]));
 }
}
