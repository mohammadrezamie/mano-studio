//! Canonical assembly-to-RTL rendering. Source order is not execution order;
//! ORG/DEC/HEX/END are program metadata, never executable microoperations.
use crate::assembly::{assembly_body,assembly_label_separator,assembly_lines,assemble_program,encode_listing,EncodeError,FIXED,MEMORY};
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

// Recognize the intact bilingual wrapper at the start of the listing, tolerating
// blank rows and horizontal formatting around each header row. An identifier
// elsewhere is not a wrapper, and a wrapper is not authentication.
fn has_guided_export_header(body: &str) -> bool {
 let mut lines = assembly_lines(body).map(|row| row.trim_matches([' ', '\t']))
  .skip_while(|row| row.is_empty());
 if lines.next() != Some("# Mano Studio") ||
    !matches!(lines.next(), Some("# Guided sequence; not a single Mano instruction" | "# توالی راهنما؛ خارج از دستور مستقل مانو")) {
  return false;
 }
 matches!(lines.next(),
   Some("# MANO_SEQUENCE_ROTATE_E_AC")
   | Some("# MANO_SEQUENCE_ARITHMETIC_SHIFT_E")
   | Some("# MANO_SEQUENCE_BITWISE_PRESERVES_E")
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

// Keep notice propagation independent of any particular rendering mode or
// intermediate output budget. These comments document lineage, not trust.
fn inherited_notices(body:&str)->impl Iterator<Item=&'static str>{
 let mut inherited=[false;SAVED_ROUND_TRIP_NOTICES.len()];
 let guided=has_guided_export_header(body);
 for line in assembly_lines(body){
  if let Some(index)=SAVED_ROUND_TRIP_NOTICES.iter().position(|&note|line.trim()==note){
   inherited[index]=true;
  }
 }
 SAVED_ROUND_TRIP_NOTICES.into_iter().zip(inherited)
  .filter_map(move |(note,keep)|(keep||(guided&&note==GUIDED_ROUND_TRIP_NOTICE)).then_some(note))
}

fn decode_named(word:u16,line:usize)->Result<(&'static str,Option<u16>,bool),Diagnostic>{
 let op=(word>>12)&7;
 if op<7{return Ok((MEMORY[op as usize],Some(word&0xfff),word&0x8000!=0));}
 let name=FIXED.iter().find(|(_,code)|*code==word).map(|(name,_)|*name)
  .ok_or_else(||diag(line,1,"ASM_OPCODE","Unnamed instruction word"))?;
 Ok((name,None,false))
}

fn named_assembly(name:&str,operand:Option<u16>,indirect:bool)->String{
 operand.map_or_else(||name.to_owned(),|a|format!("{name} {}{a:03X}",if indirect{"I "}else{""}))
}

fn asm_error(e:EncodeError)->Diagnostic{diag(e.line,e.column.unwrap_or(1),e.code,e.message)}
fn append_export_note(rtl:&mut String,note:&str,line:usize)->Result<(),Diagnostic>{
 if rtl.len()+2+note.len()>1_048_576{return Err(diag(line,1,"ASM_RTL_LIMIT","Generated RTL exceeds one MiB; split the listing"));}
 rtl.push_str("\n\n");
 rtl.push_str(note);
 Ok(())
}
pub(super) fn opcode(raw:&str)->String{
 let clean=assembly_body(raw);
 let text=assembly_label_separator(clean).map_or(clean,|at|clean[at+1..].trim());
 text.split_whitespace().next().unwrap_or("").to_ascii_uppercase()
}
pub(super) struct ParsedAssembly<'a>{
 pub words:Vec<(usize,Option<u16>,u16)>,
 pub data_words:usize,
 pub symbolic:bool,
 pub layout_omitted:bool,
 body:&'a str,
}
/// Parse and classify once, independently of any generated RTL size or mode.
pub(super) fn parse_assembly_for_rtl(source:&str)->Result<ParsedAssembly<'_>,Diagnostic>{
 if source.len()>1_048_576{return Err(diag(1,1,"ASM_LIMIT","Assembly input exceeds one MiB"));}
 // Inspect the BOM-stripped view, but pass the original bytes to the assembler.
 // Each assembler already removes one initial BOM; stripping twice accepts malformed input.
 let body=source.strip_prefix('\u{feff}').unwrap_or(source);
 let symbolic=assembly_lines(body).any(|raw|{
  let c=assembly_body(raw);assembly_label_separator(c).is_some()||matches!(opcode(raw).as_str(),"ORG"|"DEC"|"HEX"|"END")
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
 Ok(ParsedAssembly{words:input,data_words,symbolic,layout_omitted:layout_differs,body})
}
/// Numeric listings retain exact addresses in compact mode. Full symbolic
/// programs are assembled with the same two-pass assembler used by the CPU.
/// Data/directives are not translated as instructions. Timed/untimed generic
/// traces retain original operands in comments only; forward matching emits X.
pub fn assembly_to_rtl(source:&str,mode:ReverseMode)->Result<ReverseTranslation,Diagnostic>{
 render_parsed_assembly(&parse_assembly_for_rtl(source)?,mode)
}
pub(super) fn render_parsed_assembly(parsed:&ParsedAssembly<'_>,mode:ReverseMode)->Result<ReverseTranslation,Diagnostic>{
 let ParsedAssembly{words:input,data_words,symbolic,layout_omitted:layout_differs,body}=parsed;
 let (data_words,symbolic,layout_differs)=(*data_words,*symbolic,*layout_differs);
 let operands_omitted=matches!(mode,ReverseMode::Timed|ReverseMode::Execution|ReverseMode::Untimed)
  && input.iter().any(|(_,_,word)|(word>>12)&7<7);
 let mut blocks=Vec::new();let mut rtl=String::new();
 for &(line,address,word) in input{
  let (name,operand,indirect)=decode_named(word,line)?;
  let assembly=named_assembly(name,operand,indirect);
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
 for note in inherited_notices(body){append_export_note(&mut rtl,note,last.line)?;}
 Ok(ReverseTranslation{rtl,blocks,data_words,symbolic,layout_omitted:layout_differs})
}


// The metadata is an explicit declaration, not a trusted copy of assembly.
// Validate the actual RTL body independently before accepting its address.
fn metadata_position(source:&str,keyword:&str)->Option<(usize,usize)>{
 super::source_lines(source).enumerate().find_map(|(index,raw)|{
  let visible=raw.trim_start();
  visible.starts_with(keyword).then(||(index+1,raw[..raw.len()-visible.len()].chars().count()+1))
 })
}
pub(super) fn has_address_metadata(source:&str)->bool{
 metadata_position(source,"#@mano-word").is_some()
}
pub(super) fn reject_address_metadata(source:&str)->Result<(),Diagnostic>{
 reject_program_metadata(source)?;
 if let Some((line,column))=metadata_position(source,"#@mano-word"){
  return Err(diag(line,column,"RTL_WORD_MODE","Addressed RTL requires automatic or timed mode; metadata cannot be ignored"));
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
  let items=translate_timed_body(body).map_err(|mut d|{
   // A comment-only or missing body has no offending transfer to select.
   // Keep the diagnostic on the declaration, including at the physical EOF.
   if d.code=="RTL_NO_INSTRUCTION"{d.line=header;d.column=word_column;return d;}
   d.line+=header;d
  })?;
  if let Some(extra)=items.get(1){
   let (line,column)=extra.start;
   return Err(diag(header+line,column,"RTL_WORD_METADATA","Each word declaration must describe exactly one complete instruction"));
  }
  let mut item=items.into_iter().next().expect("successful timed body is nonempty").instruction;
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

 
/// Explicit full-program interchange. The non-comment header deliberately
/// cannot be mistaken for an ordinary instruction-only RTL listing.
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct ProgramRtl{
 pub rtl:String,pub lines:Vec<usize>,pub entry:u16,pub words:usize,pub data_words:usize,
 /// (physical source row, inclusive first and last emitted instruction rows).
 pub origins:Vec<(usize,usize,usize)>,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct ProgramAssembly{
 pub assembly:String,pub lines:Vec<usize>,pub entry:u16,pub words:usize,pub data_words:usize,
 pub origins:Vec<(usize,usize,usize)>,
}
const PROGRAM_HEADER:&str="MANO-PROGRAM 1";
const PROGRAM_LIMIT:usize=1_048_576;
/// Locate the first full-program header candidate by physical row and scalar column.
pub fn program_rtl_header_position(source:&str)->Option<(usize,usize)>{
 metadata_position(source,"MANO-PROGRAM")
}
pub fn is_program_rtl(source:&str)->bool{
 program_rtl_header_position(source).is_some()
}
pub(super) fn reject_program_metadata(source:&str)->Result<(),Diagnostic>{
 if let Some((line,column))=program_rtl_header_position(source){
  return Err(diag(line,column,"RTL_PROGRAM_MODE","Use the full-program RTL compiler; instruction-only modes cannot preserve program layout"));
 }
 Ok(())
}
fn program_error(line:usize,message:&'static str)->Diagnostic{diag(line,1,"RTL_PROGRAM_METADATA",message)}
// Columns are Unicode scalar positions on the physical row, before trimming.
fn program_field_column(code: &str, field: usize) -> usize {
 let mut token = false;
 code.chars().enumerate().filter_map(|(offset, ch)| {
  let starts = !token && !ch.is_whitespace();
  token = !ch.is_whitespace();
  starts.then_some(offset + 1)
 }).nth(field).unwrap_or_else(|| code.trim_end().chars().count() + 1)
}
fn program_hex(s: &str, digits: usize, line: usize, column: usize) -> Result<u16, Diagnostic> {
 let width_error = |offset| diag(line, column + offset, "RTL_PROGRAM_METADATA",
  "Program address or word must have exactly the declared hexadecimal width");
 for (offset, ch) in s.chars().enumerate() {
  if offset >= digits || !ch.is_ascii_hexdigit() { return Err(width_error(offset)); }
 }
 if s.len() != digits { return Err(width_error(s.len())); }
 u16::from_str_radix(s, 16).map_err(|_| diag(line, column, "RTL_PROGRAM_METADATA", "Invalid program address or word"))
}
/// Preserve every allocated word, its kind, and the first instruction entry.
/// Comments and label spellings are not part of the executable image.
pub fn assembly_to_program_rtl(source:&str)->Result<ProgramRtl,Diagnostic>{
 use std::fmt::Write;
 let program=assemble_program(source).map_err(asm_error)?;
 let body=source.strip_prefix('\u{feff}').unwrap_or(source);
 let source_lines=assembly_lines(body).collect::<Vec<_>>();
 let mut text=format!("{PROGRAM_HEADER}\nENTRY {:03X}\n",program.entry);
 let mut next_row=3;
 for notice in inherited_notices(body){writeln!(text,"{notice}").unwrap();next_row+=1;}
 let mut lines=Vec::new();let mut origins=Vec::new();let mut data_words=0;
 for w in &program.words{
  if matches!(opcode(source_lines[w.line-1]).as_str(),"DEC"|"HEX"){
   writeln!(text,"\nDATA {:03X} {:04X}",w.address,w.word).unwrap();data_words+=1;next_row+=2;
  }else{
   let (name,_,indirect)=decode_named(w.word,w.line)?;
   let steps=canonical_microsteps(name,indirect,true,true)
    .ok_or_else(||diag(w.line,1,"ASM_OPCODE","No canonical microoperation definition"))?;
   // Render the actual image once. WORD already specifies both address and
   // machine word; a second addressed listing or address comment is redundant.
   writeln!(text,"\nWORD {:03X} {:04X}\n# {name}{}",w.address,w.word,if indirect{" I"}else{""}).unwrap();
   let start=next_row+1;let end=start+1+steps.len();
   for step in steps{writeln!(text,"{step}").unwrap();}
   lines.push(w.line);origins.push((w.line,start,end));next_row=end+1;
  }
  if text.len()+12>PROGRAM_LIMIT{return Err(diag(w.line,1,"ASM_RTL_LIMIT","Generated program RTL exceeds one MiB; split the listing"));}
 }
 text.push_str("END-PROGRAM");
 Ok(ProgramRtl{rtl:text,lines,entry:program.entry,words:program.words.len(),data_words,origins})
}
/// Compile the explicit program interchange format. No metadata can silently
/// bypass instruction matching, duplicate addresses, or a contradictory entry.
pub fn rtl_program_to_assembly(source:&str)->Result<ProgramAssembly,Diagnostic>{
 use std::{collections::BTreeSet,fmt::Write};
 if source.len()>PROGRAM_LIMIT{return Err(diag(1,1,"RTL_LIMIT","RTL input exceeds one MiB"));}
 let body=source.strip_prefix('\u{feff}').unwrap_or(source);
 let mut header=false;let mut ended=false;let mut entry=None;
 struct DraftWord { line:usize, column:usize, address:u16, word:u16, body:String }
 let mut pending:Option<DraftWord>=None;
 let mut words:Vec<(usize,u16,u16,bool,String)>=Vec::new();
 let mut used=BTreeSet::new();let mut notices=BTreeSet::new();
 fn finish(pending:&mut Option<DraftWord>,words:&mut Vec<(usize,u16,u16,bool,String)>)->Result<(),Diagnostic>{
  if let Some(DraftWord{line,column,address,word,body})=pending.take(){
   let item=translate_addressed(&format!("#@mano-word {word:04X}\n{body}")).map_err(|mut d|{
    d.line+=line-1;
    // The synthetic metadata row is not visible to the user. Source
    // diagnostics in the actual timed body retain their original columns.
    if d.line==line{d.column=column;}
    d
   })?;
   if item.len()!=1{return Err(diag(line,column,"RTL_PROGRAM_METADATA","Each WORD must describe one complete instruction"));}
   words.push((line,address,word,true,item[0].assembly()));
  }
  Ok(())
 }
 for (i,raw) in super::physical_rows(body).enumerate(){
  let line=i+1;let trimmed=raw.trim();
  if trimmed.starts_with("#@mano-word"){return Err(diag(line,program_field_column(raw,0),"RTL_PROGRAM_METADATA","Nested word declarations are not allowed in program RTL"));}
  if trimmed.starts_with('#')||trimmed.starts_with("//"){
   if SAVED_ROUND_TRIP_NOTICES.contains(&trimmed){notices.insert(trimmed);}
   if let Some(draft)=pending.as_mut(){writeln!(draft.body,"{raw}").unwrap();}
   continue;
  }
  // Match the timed RTL comment boundary without changing the saved raw row.
  let code=raw.split('#').next().unwrap_or("").split("//").next().unwrap_or("");
  if let Some(at)=code.find('\u{feff}'){return Err(super::misplaced_bom(line,code[..at].chars().count()+1));}
  let clean=code.trim();
  if clean.is_empty(){if let Some(draft)=pending.as_mut(){draft.body.push('\n');}continue;}
  let tokens=clean.split_whitespace().collect::<Vec<_>>();
  let at=|field|program_field_column(code,field);
  if ended{return Err(diag(line,at(0),"RTL_PROGRAM_METADATA","Unexpected source after END-PROGRAM"));}
  if !header{
   if tokens.as_slice()!=["MANO-PROGRAM","1"]{
    let problem=match tokens.as_slice(){
     ["MANO-PROGRAM","1",_,..]=>2,
     ["MANO-PROGRAM",..]=>1,
     _=>0,
    };
    return Err(diag(line,at(problem),"RTL_PROGRAM_METADATA","Expected MANO-PROGRAM 1 header"));
   }
   header=true;continue;
  }
  match tokens.as_slice(){
   ["ENTRY",address] if entry.is_none()&&words.is_empty()&&pending.is_none()=>{
    entry=Some((program_hex(address,3,line,at(1))?,line,at(1)));
   }
   [kind @ ("WORD"|"DATA"),address,word]=>{
    if entry.is_none(){return Err(program_error(line,"Declare ENTRY before allocating words"));}
    finish(&mut pending,&mut words)?;
    let address=program_hex(address,3,line,at(1))?;let word=program_hex(word,4,line,at(2))?;
    if !used.insert(address){return Err(diag(line,at(1),"RTL_PROGRAM_OVERLAP","Program memory address is allocated more than once"));}
    if *kind=="WORD"{pending=Some(DraftWord{line,column:at(2),address,word,body:String::new()});}
    else{words.push((line,address,word,false,format!("HEX {word:04X}")));}
   }
   ["END-PROGRAM"]=>{finish(&mut pending,&mut words)?;ended=true;}
   _ if matches!(tokens.first().copied(),Some("ENTRY"|"WORD"|"DATA"|"END-PROGRAM"|"MANO-PROGRAM"))=>{
    let fields = match tokens[0] {
     "ENTRY" | "MANO-PROGRAM" => 2,
     "WORD" | "DATA" => 3,
     _ => 1,
    };
    let column = if tokens.len() != fields {
     at(tokens.len().min(fields))
    } else { at(0) };
    return Err(diag(line,column,"RTL_PROGRAM_METADATA","Invalid, duplicate or misplaced program directive"));
   }
   _=>if let Some(draft)=pending.as_mut(){
    writeln!(draft.body,"{raw}").unwrap();
   }else{return Err(program_error(line,"Microoperations require a preceding WORD declaration"));}
  }
 }
 if !ended{return Err(program_error(super::physical_rows(body).count().max(1),"Missing END-PROGRAM"));}
 let (entry,entry_line,entry_column)=entry.ok_or_else(||program_error(1,"Missing ENTRY"))?;
 let first=words.iter().find(|w|w.3).ok_or_else(||program_error(1,"Program needs an executable instruction"))?;
 if first.1!=entry{return Err(diag(entry_line,entry_column,"RTL_PROGRAM_ENTRY","ENTRY must match the first executable WORD in source order"));}
 let mut assembly=String::new();let mut next=None;let mut lines=Vec::new();let mut data_words=0;
 let mut next_row=1;let mut origins=Vec::new();
 for (line,address,_,instruction,text) in &words{
  if next!=Some(usize::from(*address)){writeln!(assembly,"ORG {address:03X}").unwrap();next_row+=1;}
  writeln!(assembly,"{text}").unwrap();
  next=Some(usize::from(*address)+1);
  if *instruction{lines.push(*line);origins.push((*line,next_row,next_row));}else{data_words+=1;}
  next_row+=1;
 }
 assembly.push_str("END");
 for notice in SAVED_ROUND_TRIP_NOTICES{if notices.contains(notice){writeln!(assembly,"\n{notice}").unwrap();}}
 // Confirm the emitted Assembly with the actual symbolic assembler, not
 // another independent encoder that could mask layout or entry mistakes.
 let rebuilt=assemble_program(&assembly).map_err(asm_error)?;
 if rebuilt.entry!=entry||rebuilt.words.len()!=words.len()||
  !rebuilt.words.iter().zip(&words).all(|(a,b)|a.address==b.1&&a.word==b.2){
  return Err(program_error(1,"Reassembled image differs from the declared program"));
 }
 Ok(ProgramAssembly{assembly,lines,entry,words:words.len(),data_words,origins})
}
