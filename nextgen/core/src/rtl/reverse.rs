//! Canonical assembly-to-RTL rendering. Source order is not execution order;
//! ORG/DEC/HEX/END are program metadata, never executable microoperations.
use crate::assembly::{assemble_program,encode_listing,EncodeError,FIXED,MEMORY};
use super::{canonical_compact,diag,timed::canonical_microsteps,Diagnostic};
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum ReverseMode{Compact,Timed,Execution,Untimed,Addressed}
impl ReverseMode{
 pub fn parse(mode:&str)->Option<Self>{match mode{"compact"=>Some(Self::Compact),"timed"=>Some(Self::Timed),"execution"=>Some(Self::Execution),"untimed"=>Some(Self::Untimed),"addressed"=>Some(Self::Addressed),_=>None}}
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct ReverseBlock{
 pub line:usize,pub address:Option<u16>,pub word:u16,pub assembly:String,pub rtl:String,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct ReverseTranslation{
 pub rtl:String,pub blocks:Vec<ReverseBlock>,pub data_words:usize,pub symbolic:bool,
}
fn asm_error(e:EncodeError)->Diagnostic{diag(e.line,1,e.code,e.message)}
fn body(raw:&str)->&str{raw.split(['#','/',';']).next().unwrap_or("").trim()}
fn opcode(raw:&str)->String{
 let clean=body(raw);
 let text=clean.split_once([',',':']).map_or(clean,|(_,v)|v.trim());
 text.split_whitespace().next().unwrap_or("").to_ascii_uppercase()
}
/// Numeric listings retain exact addresses in compact mode. Full symbolic
/// programs are assembled with the same two-pass assembler used by the CPU.
/// Data/directives are not translated as instructions. Timed/untimed generic
/// traces retain original operands in comments only; forward matching emits X.
pub fn assembly_to_rtl(source:&str,mode:ReverseMode)->Result<ReverseTranslation,Diagnostic>{
 if source.len()>1_048_576{return Err(diag(1,1,"ASM_LIMIT","Assembly input exceeds one MiB"));}
 let source=source.strip_prefix('\u{feff}').unwrap_or(source);
 let symbolic=source.lines().any(|raw|{
  let c=body(raw);c.contains([',',':'])||matches!(opcode(raw).as_str(),"ORG"|"DEC"|"HEX"|"END")
 });
 let mut data_words=0;
 let input=if symbolic{
  let program=assemble_program(source).map_err(asm_error)?;
  let lines=source.lines().collect::<Vec<_>>();
  program.words.into_iter().filter_map(|w|{
   if matches!(opcode(lines[w.line-1]).as_str(),"DEC"|"HEX"){data_words+=1;None}
   else{Some((w.line,Some(w.address),w.word))}
  }).collect::<Vec<_>>()
 }else{
  let clean=source.lines().map(body).collect::<Vec<_>>().join("\n");
  encode_listing(&clean).map_err(asm_error)?.into_iter().map(|w|(w.line,None,w.word)).collect()
 };
 let mut blocks=Vec::new();let mut rtl=String::new();
 for (line,address,word) in input{
  let op=(word>>12)&7;
  let (name,operand,indirect)=if op<7{(MEMORY[op as usize],Some(word&0xfff),word&0x8000!=0)}
   else{(FIXED.iter().find(|(_,code)|*code==word).map(|(name,_)|*name).ok_or_else(||diag(line,1,"ASM_OPCODE","Unnamed instruction word"))?,None,false)};
  let assembly=operand.map_or_else(||name.to_owned(),|a|format!("{name} {}{a:03X}",if indirect{"I "}else{""}));
  let text=if mode==ReverseMode::Compact{
   canonical_compact(name,operand,indirect).ok_or_else(||diag(line,1,"ASM_OPCODE","No canonical RTL definition"))?
  }else{
   canonical_microsteps(name,indirect,matches!(mode,ReverseMode::Timed|ReverseMode::Addressed),mode!=ReverseMode::Untimed)
    .ok_or_else(||diag(line,1,"ASM_OPCODE","No canonical microoperation definition"))?.join("\n")
  };
  let comment=if let Some(a)=address{format!("# {assembly} | program address {a:03X}\n")}else{format!("# {assembly}\n")};
  let block=if mode==ReverseMode::Addressed{format!("#@mano-word {word:04X}\n{comment}{text}")}else{format!("{comment}{text}")};
  if rtl.len()+block.len()+2>1_048_576{return Err(diag(line,1,"ASM_RTL_LIMIT","Generated RTL exceeds one MiB; split the listing"));}
  if !rtl.is_empty(){rtl.push_str("\n\n");}rtl.push_str(&block);
  blocks.push(ReverseBlock{line,address,word,assembly,rtl:block});
 }
 if blocks.is_empty(){return Err(diag(1,1,"ASM_EMPTY","No executable instruction provided"));}
 Ok(ReverseTranslation{rtl,blocks,data_words,symbolic})
}
