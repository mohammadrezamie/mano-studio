//! Canonical assembly-to-RTL rendering. Source order is not execution order;
//! ORG/DEC/HEX/END are program metadata, never executable microoperations.
use crate::assembly::{assembly_body,assembly_lines,assemble_program,encode_listing,EncodeError,FIXED,MEMORY};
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
 pub layout_omitted:bool,
}
const GUIDED_ROUND_TRIP_NOTICE: &str =
 "# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation.";

// These are the fixed comments written by the forward workbench export.
const SAVED_ROUND_TRIP_NOTICES: [&str; 4] = [
 "# Round-trip notice: original operand addresses are not reproduced; resolve X before assembly.",
 "# Round-trip notice: original data words are not reproduced. Keep the original assembly.",
 "# Round-trip notice: the original memory layout is not reproduced.",
 GUIDED_ROUND_TRIP_NOTICE,
];

// Recognize the original bilingual workbench wrapper, not an arbitrary identifier
// mentioned in the middle of an assembly listing. A wrapper is not authentication.
fn has_guided_export_header(body: &str) -> bool {
 let mut lines = assembly_lines(body);
 if lines.next() != Some("# Mano Studio") ||
    !matches!(lines.next(), Some("# Guided sequence; not a single Mano instruction" | "# توالی راهنما؛ خارج از دستور مستقل مانو")) {
  return false;
 }
 matches!(lines.next(),
   Some("# MANO_SEQUENCE_BITWISE_PRESERVES_E")
   | Some("# MANO_SEQUENCE_CLEARS_E")
   | Some("# MANO_SEQUENCE_DATA_STATE_ONLY")
   | Some("# MANO_SEQUENCE_SCRATCH_WRAP16")
   | Some("# MANO_SEQUENCE_SHIFT_E")
   | Some("# MANO_SEQUENCE_STORE_CLEARS_E")
   | Some("# MANO_SEQUENCE_STORE_CLOBBERS_AC")
   | Some("# MANO_SEQUENCE_UNSIGNED_CLEARS_E")
   | Some("# MANO_SEQUENCE_UNSIGNED_PRESERVES_E")
   | Some("# MANO_SEQUENCE_UNSIGNED_SHIFT_E")
   | Some("# MANO_SEQUENCE_WRAP16"))
}

fn asm_error(e:EncodeError)->Diagnostic{diag(e.line,e.column.unwrap_or(1),e.code,e.message)}
fn append_export_note(rtl:&mut String,note:&str,line:usize)->Result<(),Diagnostic>{
 if rtl.len()+2+note.len()>1_048_576{return Err(diag(line,1,"ASM_RTL_LIMIT","Generated RTL exceeds one MiB; split the listing"));}
 rtl.push_str("\n\n");
 rtl.push_str(note);
 Ok(())
}
fn opcode(raw:&str)->String{
 let clean=assembly_body(raw);
 let text=clean.split_once([',',':']).map_or(clean,|(_,v)|v.trim());
 text.split_whitespace().next().unwrap_or("").to_ascii_uppercase()
}
/// Numeric listings retain exact addresses in compact mode. Full symbolic
/// programs are assembled with the same two-pass assembler used by the CPU.
/// Data/directives are not translated as instructions. Timed/untimed generic
/// traces retain original operands in comments only; forward matching emits X.
pub fn assembly_to_rtl(source:&str,mode:ReverseMode)->Result<ReverseTranslation,Diagnostic>{
 if source.len()>1_048_576{return Err(diag(1,1,"ASM_LIMIT","Assembly input exceeds one MiB"));}
 // Inspect the BOM-stripped view, but pass the original bytes to the assembler.
 // Each assembler already removes one initial BOM; stripping twice accepts malformed input.
 let body=source.strip_prefix('\u{feff}').unwrap_or(source);
 let symbolic=assembly_lines(body).any(|raw|{
  let c=assembly_body(raw);c.contains([',',':'])||matches!(opcode(raw).as_str(),"ORG"|"DEC"|"HEX"|"END")
 });
 let mut data_words=0;
 let input=if symbolic{
  let program=assemble_program(source).map_err(asm_error)?;
  let lines=assembly_lines(body).collect::<Vec<_>>();
  program.words.into_iter().filter_map(|w|{
   if matches!(opcode(lines[w.line-1]).as_str(),"DEC"|"HEX"){data_words+=1;None}
   else{Some((w.line,Some(w.address),w.word))}
  }).collect::<Vec<_>>()
 }else{
  encode_listing(source).map_err(asm_error)?.into_iter().map(|w|(w.line,None,w.word)).collect()
 };
 // Re-assembling a bare instruction listing starts at zero and allocates
 // consecutive words. Explanatory address comments are not ORG directives.
 let layout_differs=input.iter().enumerate().any(|(index,(_,address,_))|
  address.is_some_and(|address|usize::from(address)!=index));
 let operands_omitted=matches!(mode,ReverseMode::Timed|ReverseMode::Execution|ReverseMode::Untimed)
  && input.iter().any(|(_,_,word)|(word>>12)&7<7);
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
 let last=blocks.last().ok_or_else(||diag(1,1,"ASM_EMPTY","No executable instruction provided"))?;
 if operands_omitted{
  append_export_note(&mut rtl,"# Operand addresses are comments only: generic RTL reconverts memory operands to X. Choose Compact or Addressed output to retain exact addresses.",last.line)?;
 }
 if data_words>0||layout_differs{
  let mut omissions=Vec::new();
  if data_words>0{
   omissions.push(format!("{data_words} data word{}",if data_words==1{""}else{"s"}));
  }
  if layout_differs{omissions.push("non-default program layout".to_owned());}
  let note=format!("# Incomplete program listing: {} not reproduced. Keep the original assembly to rebuild the complete program.",omissions.join(" and "));
  append_export_note(&mut rtl,&note,last.line)?;
 }
 // Preserve exact standalone notices from earlier conversions. They describe
 // the history of the input, not omissions measured in this conversion.
 let mut inherited=[false;SAVED_ROUND_TRIP_NOTICES.len()];
 let guided = has_guided_export_header(body);
 for line in assembly_lines(body){
  if let Some(index)=SAVED_ROUND_TRIP_NOTICES.iter().position(|&note|line.trim()==note){
   inherited[index]=true;
  }
 }
 for (note,keep) in SAVED_ROUND_TRIP_NOTICES.into_iter().zip(inherited){
  if keep || (guided && note == GUIDED_ROUND_TRIP_NOTICE) {append_export_note(&mut rtl,note,last.line)?;}
 }
 Ok(ReverseTranslation{rtl,blocks,data_words,symbolic,layout_omitted:layout_differs})
}


// The metadata is an explicit declaration, not a trusted copy of assembly.
// Validate the actual RTL body independently before accepting its address.
fn address_metadata_line(source:&str)->Option<usize>{
 super::source_lines(source).position(|l|l.trim_start().starts_with("#@mano-word")).map(|i|i+1)
}
pub(super) fn has_address_metadata(source:&str)->bool{
 address_metadata_line(source).is_some()
}
pub(super) fn reject_address_metadata(source:&str)->Result<(),Diagnostic>{
 if let Some(line)=address_metadata_line(source){
  return Err(diag(line,1,"RTL_WORD_MODE","Addressed RTL requires automatic or timed mode; metadata cannot be ignored"));
 }
 Ok(())
}
// Keep ASCII-word validation separate from the physical Unicode columns used
// by the editor. Stop at the first bad character or unexpected extra token.
fn parse_address_header(raw:&str,line:usize)->Result<(u16,usize),Diagnostic>{
 const KEY:&str="#@mano-word";
 const MESSAGE:&str="Expected #@mano-word followed by exactly four hexadecimal digits";
 let visible=raw.trim_start();
 let keyword_end=raw.len()-visible.len()+KEY.len();
 let rest=&raw[keyword_end..];
 let column=|byte|raw[..byte].chars().count()+1;
 let invalid=|byte|diag(line,column(byte),"RTL_WORD_METADATA",MESSAGE);
 if rest.starts_with(|c:char|!c.is_whitespace()){return Err(invalid(keyword_end));}
 let value=rest.trim_start();
 let start=raw.len()-value.len();
 if value.is_empty(){return Err(invalid(keyword_end-1));}
 let word_end=value.find(char::is_whitespace).unwrap_or(value.len());
 let word=&value[..word_end];
 for (offset,digit) in word.char_indices(){
  if offset>=4||!digit.is_ascii_hexdigit(){return Err(invalid(start+offset));}
 }
 if word.len()!=4{return Err(invalid(start));}
 let extra=value[word_end..].trim_start();
 if !extra.is_empty(){return Err(invalid(raw.len()-extra.len()));}
 let word=u16::from_str_radix(word,16).map_err(|_|invalid(start))?;
 Ok((word,column(start)))
}
pub(super) fn translate_addressed(source:&str)->Result<Vec<super::timed::TimedInstruction>,Diagnostic>{
 if source.len()>1_048_576{return Err(diag(1,1,"RTL_LIMIT","RTL input exceeds one MiB"));}
 use super::timed::{translate_timed_body,TimedInstruction};
 fn finish(header:usize,word:u16,word_column:usize,body:&str)->Result<TimedInstruction,Diagnostic>{
  let declaration_error=||diag(header,word_column,"RTL_WORD_METADATA","Each word declaration must describe exactly one complete instruction");
  let mut items=translate_timed_body(body).map_err(|mut d|{
   // A comment-only or missing body has no offending transfer to select.
   // Keep the diagnostic on the declaration, including at the physical EOF.
   if d.code=="RTL_NO_INSTRUCTION"{d.line=header;d.column=word_column;return d;}
   d.line+=header;d
  })?;
  if items.len()!=1{return Err(declaration_error());}
  let mut item=items.remove(0);
  item.line+=header;
  // Only accept the address after the real opcode and indirect mode match.
  if item.memory{item.operand=Some(word&0xfff);}
  let encoded=encode_listing(&item.assembly()).map_err(|_|diag(header,word_column,"RTL_WORD_METADATA","Cannot encode declared instruction"))?;
  if encoded[0].word!=word{return Err(diag(header,word_column,"RTL_WORD_MISMATCH","Declared instruction word contradicts RTL opcode or indirect mode"));}
  Ok(item)
 }
 let mut output=Vec::new();let mut header:Option<(usize,u16,usize)>=None;let mut body=String::new();
 for (i,raw) in super::source_lines(source).enumerate(){
  let line=i+1;let clean=raw.trim();
  if clean.starts_with("#@mano-word"){
   if let Some((start,previous,column))=header{output.push(finish(start,previous,column,&body)?);}
   let (word,word_column)=parse_address_header(raw,line)?;
   header=Some((line,word,word_column));body.clear();
  }else if header.is_some(){body.push_str(raw);body.push('\n');}
  else if !clean.is_empty()&&!clean.starts_with('#')&&!clean.starts_with("//"){
   return Err(diag(line,1,"RTL_WORD_METADATA","Every addressed instruction requires its own preceding word declaration"));
  }
 }
 if let Some((line,word,column))=header{output.push(finish(line,word,column,&body)?);}
 if output.is_empty(){return Err(diag(1,1,"RTL_WORD_METADATA","No addressed instruction declared"));}
 Ok(output)
}
