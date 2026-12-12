use mano_core::microprogram as m;
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Initial{car:u8,sbr:u8,ac:u16,dr:u16,ar:u16,pc:u16}
fn regs(r:m::Registers)->Value{json!({"car":r.car,"sbr":r.sbr,"ac":r.ac,"dr":r.dr,"ar":r.ar,"pc":r.pc})}
#[tauri::command]
pub fn trace_microprogram(control:Vec<(u8,u32)>,memory:Vec<(u16,u16)>,initial:Initial,steps:u16,watch:Vec<u16>)->Result<Value,&'static str>{
 let t=m::trace(&control,&memory,m::Registers{car:initial.car,sbr:initial.sbr,ac:initial.ac,dr:initial.dr,ar:initial.ar,pc:initial.pc},steps,&watch)?;
 Ok(json!({"frames":t.frames.iter().map(|f|json!({"word":f.word,"fields":[f.fields.f1,f.fields.f2,f.fields.f3,f.fields.cd,f.fields.br,f.fields.ad],"before":regs(f.before),"after":regs(f.after),"condition":f.condition,"next":match f.next{m::Next::Sequential=>"CAR+1",m::Next::Address=>"AD",m::Next::Return=>"SBR",m::Next::Map=>"MAP"},"candidates":f.candidates,"read":f.read,"write":f.write})).collect::<Vec<_>>(),"final_registers":regs(t.final_registers),"watched":t.watched,"stop":t.stop}))
}
#[cfg(test)]
mod tests{use super::*;#[test]fn native_microprogram(){let t=trace_microprogram(vec![(0,0x94001)],vec![],Initial{car:0,sbr:0,ac:7,dr:5,ar:0,pc:0},1,vec![]).unwrap();assert_eq!(t["frames"][0]["after"]["ac"],5);assert_eq!(t["frames"][0]["after"]["dr"],7);assert_eq!(t["frames"][0]["after"]["car"],1);}}

#[tauri::command]
pub fn assemble_microprogram(source:String)->Result<Value,Value>{
 m::assemble(&source).map(|a|json!({"words":a.words,"source_lines":a.source_lines})).map_err(|e|json!({"line":e.line,"code":e.code}))
}
#[cfg(test)]
mod assembler_tests{use super::*;#[test]fn ipc_assembly(){assert_eq!(assemble_microprogram("ORG 64\nPCTAR U JMP NEXT".into()).unwrap()["words"][0][1],0xc0041);let e=assemble_microprogram("NOP U JMP UNKNOWN".into()).unwrap_err();assert_eq!(e["line"],1);assert_eq!(e["code"],"MICRO_TARGET");}}
