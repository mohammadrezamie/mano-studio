use mano_core::architecture as arch;
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Part{id:String,kind:String,width:u8,initial:Option<u16>}
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Link{from:String,output:u8,to:String,input:u8}
#[tauri::command]
pub fn trace_architecture(parts:Vec<Part>,links:Vec<Link>,steps:u16)->Result<Value,Value>{
 if parts.len()>arch::MAX_PARTS||links.len()>arch::MAX_LINKS||steps>arch::MAX_STEPS{return Err(json!({"code":"ARCH_LIMIT","detail":"Bounded graph"}));}
 let parts:Vec<_>=parts.into_iter().map(|p|{let kind=arch::Kind::parse(&p.kind).ok_or_else(||json!({"code":"ARCH_KIND","detail":p.id}))?;Ok(arch::Part{id:p.id,kind,width:p.width,initial:p.initial})}).collect::<Result<_,Value>>()?;
 let links:Vec<_>=links.into_iter().map(|l|arch::Link{from:l.from,output:l.output,to:l.to,input:l.input}).collect();
 let frames=arch::trace(&parts,&links,steps).map_err(|e|json!({"code":e.code,"detail":e.detail}))?;
 Ok(json!({"frames":frames.iter().map(|f|json!({"edge":f.edge,"outputs":f.outputs})).collect::<Vec<_>>()}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn native_word_graph(){
 let parts=vec![Part{id:"A".into(),kind:"constant".into(),width:16,initial:Some(65535)},Part{id:"B".into(),kind:"constant".into(),width:16,initial:Some(1)},Part{id:"S".into(),kind:"add".into(),width:16,initial:None}];
 let links=vec![Link{from:"A".into(),output:0,to:"S".into(),input:0},Link{from:"B".into(),output:0,to:"S".into(),input:1}];
 let t=trace_architecture(parts,links,0).unwrap();assert_eq!(t["frames"][0]["outputs"]["S"],json!([0,1]));
 }
}
