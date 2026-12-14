//! Independent encoding comparison, not execution or timing equivalence.
use super::{assembly_to_program_rtl,rtl_program_to_assembly,translate_auto,ReverseMode,Diagnostic,diag};
use super::reverse::{parse_assembly_for_rtl,render_parsed_assembly};
use crate::assembly::{assemble_program,assembly_lines,encode_listing,EncodeError};
use std::collections::{BTreeMap,BTreeSet};

#[derive(Clone,Debug,PartialEq,Eq)]
pub struct AuditError{pub stage:&'static str,pub diagnostic:Diagnostic}
fn error(stage:&'static str,diagnostic:Diagnostic)->AuditError{AuditError{stage,diagnostic}}
fn asm(stage:&'static str,d:EncodeError)->AuditError{error(stage,diag(d.line,d.column.unwrap_or(1),d.code,d.message))}
fn limit(stage:&'static str)->AuditError{error(stage,diag(1,1,"AUDIT_LIMIT","Machine-word audit supports at most 4096 words per side"))}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct AuditWord{pub word:u16,pub data:bool}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct AuditRow{pub key:usize,pub expected:Option<AuditWord>,pub actual:Option<AuditWord>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct AuditResult{
 pub program:bool,pub provided_rtl:bool,pub expected_entry:Option<u16>,pub actual_entry:Option<u16>,
 pub omitted_data:usize,pub omitted_layout:bool,pub rows:Vec<AuditRow>,
}
impl AuditResult{
 pub fn matches(&self)->bool{self.expected_entry==self.actual_entry&&self.rows.iter().all(|r|r.expected==r.actual)}
}
fn image(source:&str,stage:&'static str)->Result<(u16,BTreeMap<usize,AuditWord>),AuditError>{
 let program=assemble_program(source).map_err(|d|asm(stage,d))?;
 let body=source.strip_prefix('\u{feff}').unwrap_or(source);
 let lines=assembly_lines(body).collect::<Vec<_>>();
 let words=program.words.into_iter().map(|w|{
  let data=matches!(super::reverse::opcode(lines[w.line-1]).as_str(),"DEC"|"HEX");
  (usize::from(w.address),AuditWord{word:w.word,data})
 }).collect();
 Ok((program.entry,words))
}
fn compare(expected:BTreeMap<usize,AuditWord>,actual:BTreeMap<usize,AuditWord>)->Vec<AuditRow>{
 let keys=expected.keys().chain(actual.keys()).copied().collect::<BTreeSet<_>>();
 keys.into_iter().map(|key|AuditRow{key,expected:expected.get(&key).copied(),actual:actual.get(&key).copied()}).collect()
}
/// Forward: generate addressed RTL from the emitted Assembly, then recompile.
/// Reverse: recompile the actual displayed RTL without supplying missing addresses.
/// Compare complete allocated image/entry/data kind or instruction sequence only.
pub fn verify(assembly:&str,provided_rtl:Option<&str>,program:bool)->Result<AuditResult,AuditError>{
 if program{
  let (expected_entry,expected)=image(assembly,"reference")?;
  let generated;
  let rtl=if let Some(source)=provided_rtl{source}else{
   generated=assembly_to_program_rtl(assembly).map_err(|d|error("render",d))?.rtl;
   &generated
  };
  let rebuilt=rtl_program_to_assembly(rtl).map_err(|d|error("recompile",d))?;
  let (actual_entry,actual)=image(&rebuilt.assembly,"encode")?;
  return Ok(AuditResult{program:true,provided_rtl:provided_rtl.is_some(),expected_entry:Some(expected_entry),actual_entry:Some(actual_entry),omitted_data:0,omitted_layout:false,rows:compare(expected,actual)})
 }
 let reference=parse_assembly_for_rtl(assembly).map_err(|d|error("reference",d))?;
 if reference.words.len()>4096{return Err(limit("reference"));}
 let expected=reference.words.iter().enumerate().map(|(i,&(_,_,word))|(i+1,AuditWord{word,data:false})).collect();
 let generated;
 let rtl=if let Some(source)=provided_rtl{source}else{
  generated=render_parsed_assembly(&reference,ReverseMode::Addressed).map_err(|d|error("render",d))?.rtl;
  &generated
 };
 let rebuilt=translate_auto(rtl).map_err(|d|error("recompile",d))?;
 if rebuilt.len()>4096{return Err(limit("recompile"));}
 let listing=rebuilt.iter().map(|i|i.assembly.as_str()).collect::<Vec<_>>().join("\n");
 let encoded=encode_listing(&listing).map_err(|d|asm("encode",d))?;
 let actual=encoded.into_iter().enumerate().map(|(i,w)|(i+1,AuditWord{word:w.word,data:false})).collect();
 Ok(AuditResult{program:false,provided_rtl:provided_rtl.is_some(),expected_entry:None,actual_entry:None,omitted_data:reference.data_words,omitted_layout:reference.layout_omitted,rows:compare(expected,actual)})
}
