use mano_core::io_transfer::{self,Mode,Direction,Edge};
use serde_json::{json,Value};
#[tauri::command]
pub fn trace_dma(mode:String,direction:String,start:u8,words:Vec<u16>)->Result<Value,&'static str>{
 let m=match mode.as_str(){"burst"=>Mode::Burst,"cycle_steal"=>Mode::Steal,_=>return Err("DMA_CONFIG")};
 let d=match direction.as_str(){"to_memory"=>Direction::ToMemory,"from_memory"=>Direction::FromMemory,_=>return Err("DMA_CONFIG")};
 let t=io_transfer::dma(m,d,start,&words).map_err(|_|"DMA_RANGE")?;
 let frames:Vec<_>=t.frames.iter().map(|f|json!({"cycle":f.cycle,"action":f.action,"owner":f.owner,"request":f.request,"grant":f.grant,"address":f.address,"value":f.value,"remaining":f.remaining,"irq":f.irq})).collect();
 Ok(json!({"mode":mode,"direction":direction,"start":start,"frames":frames,"memory":t.memory.as_slice(),"device":t.device}))
}
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Input{read:bool,write:Option<u16>}
#[tauri::command]
pub fn trace_fifo(capacity:usize,edges:Vec<Input>)->Result<Value,&'static str>{
 if edges.len()>256{return Err("FIFO_LIMIT");}
 let edges:Vec<_>=edges.into_iter().map(|e|Edge{read:e.read,write:e.write}).collect();
 let frames=io_transfer::fifo(capacity,&edges).map_err(|_|"FIFO_CONFIG")?;
 Ok(json!({"capacity":capacity,"frames":frames.iter().map(|f|json!({"read_value":f.read_value,"error":f.error,"read_pointer":f.read_pointer,"write_pointer":f.write_pointer,"contents":f.contents,"cells":f.cells})).collect::<Vec<_>>()}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn native_dma_and_fifo_transfer_real_words(){
 let t=trace_dma("cycle_steal".into(),"from_memory".into(),15,vec![0x1234,0,0xffff]).unwrap();
 assert_eq!(t["frames"].as_array().unwrap().len(),14);assert_eq!(t["device"],json!([0x1234,0,0xffff]));assert_eq!(t["frames"][13]["irq"],true);
 let t=trace_fifo(4,vec![Input{read:true,write:Some(9)},Input{read:false,write:Some(8)},Input{read:true,write:Some(7)}]).unwrap();
 assert_eq!(t["frames"][0]["error"],"underflow");assert_eq!(t["frames"][2]["read_value"],8);assert_eq!(t["frames"][2]["contents"],json!([7]));
 }
}
