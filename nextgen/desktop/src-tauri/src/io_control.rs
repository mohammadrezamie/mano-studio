use mano_core::io_control::{self,Mode,Action,IrqAction};
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum HandshakeInput{Offer{value:u8},Accept,Request,Provide{value:u8},Receive,ReleaseData,ReleaseReady}
#[tauri::command]
pub fn trace_handshake(mode:String,actions:Vec<HandshakeInput>)->Result<Value,&'static str>{
 let m=match mode.as_str(){"source"=>Mode::Source,"destination"=>Mode::Destination,_=>return Err("HANDSHAKE_MODE")};
 if actions.len()>256{return Err("IO_LIMIT");}
 let a:Vec<_>=actions.into_iter().map(|a|match a{HandshakeInput::Offer{value}=>Action::Offer(value),HandshakeInput::Accept=>Action::Accept,HandshakeInput::Request=>Action::Request,HandshakeInput::Provide{value}=>Action::Provide(value),HandshakeInput::Receive=>Action::Receive,HandshakeInput::ReleaseData=>Action::ReleaseData,HandshakeInput::ReleaseReady=>Action::ReleaseReady}).collect();
 let frames=io_control::handshake(m,&a)?;
 Ok(json!({"mode":mode,"frames":frames.iter().map(|f|json!({"valid":f.valid,"ready":f.ready,"bus":f.bus,"captured":f.captured,"phase":f.phase,"rejected":f.rejected})).collect::<Vec<_>>()}))
}
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum IrqInput{Request{device:u8},Mask{value:u8},Enable{value:bool},Ack,Eoi}
#[tauri::command]
pub fn trace_interrupts(actions:Vec<IrqInput>)->Result<Value,&'static str>{
 if actions.len()>256{return Err("IO_LIMIT");}
 let a:Vec<_>=actions.into_iter().map(|a|match a{IrqInput::Request{device}=>IrqAction::Request(device),IrqInput::Mask{value}=>IrqAction::Mask(value),IrqInput::Enable{value}=>IrqAction::Enable(value),IrqInput::Ack=>IrqAction::Ack,IrqInput::Eoi=>IrqAction::Eoi}).collect();
 let frames=io_control::interrupts(&a)?;
 Ok(json!({"frames":frames.iter().map(|f|json!({"pending":f.pending,"mask":f.mask,"enabled":f.enabled,"service":f.service,"eligible":f.selection.eligible,"winner":f.selection.winner,"vector":f.selection.vector,"grants":f.selection.grants,"ack":f.ack,"ended":f.ended,"rejected":f.rejected})).collect::<Vec<_>>()}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn native_handshake_and_priority_controller(){
 let h=trace_handshake("destination".into(),vec![HandshakeInput::Request,HandshakeInput::Provide{value:0xab},HandshakeInput::Receive,HandshakeInput::ReleaseData]).unwrap();
 assert_eq!(h["frames"][2]["captured"],171);assert_eq!(h["frames"][3]["valid"],false);
 let p=trace_interrupts(vec![IrqInput::Request{device:3},IrqInput::Ack,IrqInput::Request{device:1},IrqInput::Ack,IrqInput::Eoi]).unwrap();
 assert_eq!(p["frames"][3]["service"],json!([3,1]));assert_eq!(p["frames"][4]["service"],json!([3]));
 }
}
