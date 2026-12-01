//! Small, bounded runtime arithmetic lowering without scratch memory.
//! All results are explicitly modulo 2^16; E is preserved for offsets and
//! overwritten by the last shift for multiplication by a power of two.
use super::{diag,expr,Diagnostic};
pub(super) fn lower(rhs:&str,line:usize,offset:usize)->Result<Option<(Vec<String>,&'static str)>,Diagnostic>{
 let lead=rhs.chars().take_while(|c|c.is_whitespace()).count();
 let s=rhs.trim_start();
 let Some(prefix)=s.get(..2) else{return Ok(None);};
 if !prefix.eq_ignore_ascii_case("AC"){return Ok(None);}
 let rest=&s[2..];
 let spaces=rest.chars().take_while(|c|c.is_whitespace()).count();
 let rest=rest.trim_start();
 let Some(op)=rest.chars().next() else{return Ok(None);};
 if !matches!(op,'+'|'-'|'−'|'*'|'×'){return Ok(None);}
 let tail=&rest[op.len_utf8()..];
 let value_offset=offset+lead+2+spaces+1;
 // An unparenthesized operand must be a single literal, not a trailing
 // expression whose precedence could change AC - 2 + 3 into AC - (2 + 3).
 let t=tail.trim();
 let literal=t.strip_prefix(['+','-','−']).unwrap_or(t);
 let parenthesized=if t.starts_with('('){
  let mut depth=0i32;let mut valid=true;
  for (i,c) in t.char_indices(){
   if c=='(' {depth+=1;}
   if c==')' {depth-=1;if depth==0&&i+c.len_utf8()!=t.len(){valid=false;}}
   if depth<0{valid=false;}
  }
  valid&&depth==0
 }else{false};
 if !parenthesized&&(literal.is_empty()||!literal.chars().all(|c|c.is_ascii_alphanumeric())){
  return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Use AC plus/minus/times one literal or a fully parenthesized constant expression"));
 }
 let value=expr::evaluate(tail,line,value_offset)?;
 let mut seq:Vec<String>=Vec::new();
 let flag=if matches!(op,'+'|'-'|'−'){
  let delta=if op=='+'{value}else{0u16.wrapping_sub(value)};
  let backward=0u16.wrapping_sub(delta);
  let cost=usize::from(delta.min(backward));
  if cost>256{return Err(diag(line,value_offset+1,"RTL_RUNTIME_LIMIT","Offset requires more than 256 increments; use an explicit memory operand with ADD instead"));}
  if delta==0{seq.extend(["CMA".into(),"CMA".into()]);}
  else if delta<=backward{seq.extend(std::iter::repeat("INC".to_owned()).take(cost));}
  else{seq.push("CMA".into());seq.extend(std::iter::repeat("INC".to_owned()).take(cost));seq.push("CMA".into());}
  "MANO_SEQUENCE_WRAP16"
 }else{
  if value==0{seq.push("CLA".into());"MANO_SEQUENCE_WRAP16"}
  else if value==1{seq.extend(["CMA".into(),"CMA".into()]);"MANO_SEQUENCE_WRAP16"}
  else{
   if !value.is_power_of_two(){return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Runtime multiplication currently requires a power of two; other factors need a separately verified algorithm"));}
   for _ in 0..value.trailing_zeros(){seq.push("CLE".into());seq.push("CIL".into());}
   "MANO_SEQUENCE_SHIFT_E"
  }
 };
 Ok(Some((seq,flag)))
}
