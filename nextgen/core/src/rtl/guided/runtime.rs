//! Bounded runtime arithmetic with an optional explicitly reserved scratch word.
//! All results are explicitly modulo 2^16; E is preserved for offsets and
//! overwritten by the last shift for multiplication by a power of two.
use super::{diag,expr,Diagnostic};

// Explicit extension: never choose a scratch address implicitly.
fn scratch_operand(tail:&str,line:usize,offset:usize)->Result<(&str,Option<u16>),Diagnostic>{
 let upper=tail.to_ascii_uppercase();
 let Some(at)=upper.match_indices("USING").map(|(i,_)|i).find(|&i|
  tail[..i].chars().next_back().is_some_and(char::is_whitespace)&&
  tail[i+5..].chars().next().is_some_and(char::is_whitespace)) else{return Ok((tail,None));};
 let suffix=&tail[at+5..];
 let suffix_offset=offset+tail[..at+5].chars().count();
 let tokens=super::super::canonicalize(super::super::lex(suffix,line,false).map_err(|mut d|{d.column+=suffix_offset;d})?);
 if tokens.len()!=4||tokens[0].text!="M"||tokens[1].text!="["||tokens[3].text!="]"{
  return Err(diag(line,suffix_offset+1,"RTL_SCRATCH","Use explicit USING M[address]"));
 }
 let mut token=tokens[2].clone();token.column+=suffix_offset;
 let address=super::super::address(&token,line,None)?;
 Ok((&tail[..at],Some(address)))
}
fn constant_in_ac(value:u16,seq:&mut Vec<String>){
 seq.push("CLA".into());
 if value==0{return;}
 seq.extend(["CLE".into(),"INC".into()]);
 for bit in (0..15-value.leading_zeros()).rev(){
  seq.push("CIL".into());if value&(1u16<<bit)!=0{seq.push("INC".into());}
 }
}
pub(super) fn lower(rhs:&str,line:usize,offset:usize)->Result<Option<(Vec<String>,&'static str)>,Diagnostic>{
 let lead=rhs.chars().take_while(|c|c.is_whitespace()).count();
 let s=rhs.trim_start();
 let Some(prefix)=s.get(..2) else{return Ok(None);};
 if !prefix.eq_ignore_ascii_case("AC"){return Ok(None);}
 let rest=&s[2..];
 let spaces=rest.chars().take_while(|c|c.is_whitespace()).count();
 let rest=rest.trim_start();
 let Some(op)=rest.chars().next() else{return Ok(None);};
 // Two-character logical shifts are guided-only. A lone angle bracket
 // is not a shift, and an extra bracket is rejected by the constant parser.
 let keyword=rest.get(..3).filter(|_|spaces>0&&rest[3..].chars().next().is_some_and(char::is_whitespace));
 let arithmetic=keyword.is_some_and(|word|word.eq_ignore_ascii_case("ASR"));
 let rotate_left=keyword.is_some_and(|word|word.eq_ignore_ascii_case("RCL"));
 let rotate_right=keyword.is_some_and(|word|word.eq_ignore_ascii_case("RCR"));
 let rotate=rotate_left||rotate_right;
 let shift=if rest.starts_with("<<")||rotate_left{Some(true)}else if rest.starts_with(">>")||arithmetic||rotate_right{Some(false)}else{None};
 if shift.is_none()&&!matches!(op,'+'|'-'|'−'|'*'|'×'|'/'|'÷'|'%'|'&'|'∧'|'|'|'∨'|'^'|'⊕'){return Ok(None);}
 let op_bytes=if arithmetic||rotate{3}else if shift.is_some(){2}else{op.len_utf8()};
 let tail=&rest[op_bytes..];
 let value_offset=offset+lead+2+spaces+if arithmetic||rotate{3}else if shift.is_some(){2}else{1};
 // An unparenthesized operand must be a single literal, not a trailing
 // expression whose precedence could change AC - 2 + 3 into AC - (2 + 3).
 let (tail,scratch)=scratch_operand(tail,line,value_offset)?;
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
 if !parenthesized&&(literal.is_empty()||!literal.chars().all(expr::literal_char)){
  return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Use AC arithmetic with one literal or a fully parenthesized constant expression"));
 }
 if let Some(left)=shift{
  if scratch.is_some(){return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Shifts and rotations require no scratch word"));}
  let count=expr::evaluate_signed(tail,line,value_offset)?;
  if rotate&&!(0..=17).contains(&count){
   let column=value_offset+tail.chars().take_while(|c|c.is_whitespace()).count()+1;
   return Err(diag(line,column,"RTL_ROTATE_COUNT","AC/E rotation count must be between 0 and 17"));
  }
  if !rotate&&!(0..=16).contains(&count){
   // Diagnostics use one-based character columns, not byte offsets. Point
   // at the count's first token rather than padding after the shift operator.
   let column=value_offset+tail.chars().take_while(|c|c.is_whitespace()).count()+1;
   return Err(diag(line,column,"RTL_SHIFT_COUNT","AC shift count must be between 0 and 16"));
  }
  // Use two complements for the explicit zero-count identity. Keep both
  // AC and E unchanged, without claiming a non-existent named NOP.
  if count==0{return Ok(Some((vec!["CMA".into(),"CMA".into()],"MANO_SEQUENCE_WRAP16")));}
  // Unlike logical shifts, carry rotations retain the whole 17-bit ring.
  // Emit every requested rotation, including the full 17-step revolution.
  if rotate{
   let instruction=if left{"CIL"}else{"CIR"};
   return Ok(Some((vec![instruction.to_owned();count as usize],"MANO_SEQUENCE_ROTATE_E_AC")));
  }
  // Explicit arithmetic right shift uses SPA to skip CME when AC is
  // nonnegative (including zero). Otherwise CME copies sign=1 into
  // cleared E. CIR then inserts that sign and returns the discarded bit.
  // The skip is local to this four-word sequence; no branch address or
  // scratch memory is synthesized. The expansion must execute contiguously.
  if arithmetic{
   let mut seq=Vec::with_capacity(4*count as usize);
   for _ in 0..count{seq.extend(["CLE".into(),"SPA".into(),"CME".into(),"CIR".into()]);}
   return Ok(Some((seq,"MANO_SEQUENCE_ARITHMETIC_SHIFT_E")));
  }
  // Clear E before every logical rotation. This inserts zero rather than the
  // previous carry; final E is exactly the last bit discarded from AC.
  let mut seq=Vec::with_capacity(2*count as usize);
  for _ in 0..count{seq.extend(["CLE".into(),if left{"CIL".into()}else{"CIR".into()}]);}
  return Ok(Some((seq,"MANO_SEQUENCE_SHIFT_E")));
 }
 if matches!(op,'&'|'∧'|'|'|'∨'|'^'|'⊕'){
  if scratch.is_some(){return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Bitwise constant masks require no scratch word"));}
  let mask=expr::evaluate(tail,line,value_offset)?;
  // E:AC is a 17-bit ring. At each of the first 16 right rotations,
  // the next original AC bit enters E. Modify just that bit, then
  // finish the full revolution so the original E returns unchanged.
  let mut seq=Vec::with_capacity(49);
  for bit in 0..16{
   seq.push("CIR".into());
   let set=mask&(1u16<<bit)!=0;
   match op{
    '&'|'∧' if !set=>seq.push("CLE".into()),
    '|'|'∨' if set=>seq.extend(["CLE".into(),"CME".into()]),
    '^'|'⊕' if set=>seq.push("CME".into()),
    _=>{}
   }
  }
  seq.push("CIR".into());
  return Ok(Some((seq,"MANO_SEQUENCE_BITWISE_PRESERVES_E")));
 }
 if matches!(op,'/'|'÷'|'%'){
  // Unsigned AC division and remainder. Never reinterpret negative divisors
  // as unsigned bit patterns or route division through the scratch multiplier.
  if scratch.is_some(){return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Scratch-backed division is not supported"));}
  let divisor=expr::evaluate_signed(tail,line,value_offset)?;
  if divisor==0{return Err(diag(line,value_offset+1,"RTL_DIV_ZERO","Division or remainder by zero"));}
  if !(1..=65535).contains(&divisor)||!(divisor as u16).is_power_of_two(){return Err(diag(line,value_offset+1,"RTL_DIVISOR","Unsigned runtime division or remainder requires a positive power of two from 1 to 32768"));}
  let k=(divisor as u16).trailing_zeros();
  let mut seq=Vec::new();
  if k==0{
   if op=='%'{seq.push("CLA".into());}else{seq.extend(["CMA".into(),"CMA".into()]);}
   return Ok(Some((seq,"MANO_SEQUENCE_UNSIGNED_PRESERVES_E")));
  }
  if op=='%'{
   // Discard high bits by shifting low k bits up, then back down.
   for _ in 0..16-k{seq.extend(["CLE".into(),"CIL".into()]);}
   for _ in 0..16-k{seq.extend(["CLE".into(),"CIR".into()]);}
   return Ok(Some((seq,"MANO_SEQUENCE_UNSIGNED_CLEARS_E")));
  }
  for _ in 0..k{seq.extend(["CLE".into(),"CIR".into()]);}
  return Ok(Some((seq,"MANO_SEQUENCE_UNSIGNED_SHIFT_E")));
 }
 let value=expr::evaluate(tail,line,value_offset)?;
 let mut seq:Vec<String>=Vec::new();
 if let Some(address)=scratch{
  // Caller must reserve writable scratch outside code and other live data.
  seq.push(format!("STA {address:03X}"));
  if matches!(op,'+'|'-'|'−'){
   let delta=if op=='+'{value}else{0u16.wrapping_sub(value)};
   constant_in_ac(delta,&mut seq);
   seq.push(format!("ADD {address:03X}"));
  }else if value==0{seq.push("CLA".into());}
  else{
   // Horner evaluation: double running product and add the saved input
   // on each set bit, modulo 65536.
   for bit in (0..15-value.leading_zeros()).rev(){
    seq.extend(["CLE".into(),"CIL".into()]);
    if value&(1u16<<bit)!=0{seq.push(format!("ADD {address:03X}"));}
   }
  }
  return Ok(Some((seq,"MANO_SEQUENCE_SCRATCH_WRAP16")));
 }
 let flag=if matches!(op,'+'|'-'|'−'){
  let delta=if op=='+'{value}else{0u16.wrapping_sub(value)};
  let backward=0u16.wrapping_sub(delta);
  let cost=usize::from(delta.min(backward));
  if cost>256{return Err(diag(line,value_offset+1,"RTL_RUNTIME_LIMIT","Offset requires more than 256 increments; reserve a data word using USING M[address]"));}
  if delta==0{seq.extend(["CMA".into(),"CMA".into()]);}
  else if delta<=backward{seq.extend(std::iter::repeat("INC".to_owned()).take(cost));}
  else{seq.push("CMA".into());seq.extend(std::iter::repeat("INC".to_owned()).take(cost));seq.push("CMA".into());}
  "MANO_SEQUENCE_WRAP16"
 }else{
  if value==0{seq.push("CLA".into());"MANO_SEQUENCE_WRAP16"}
  else if value==1{seq.extend(["CMA".into(),"CMA".into()]);"MANO_SEQUENCE_WRAP16"}
  else{
   if !value.is_power_of_two(){return Err(diag(line,value_offset+1,"RTL_RUNTIME_FORM","Runtime multiplication without scratch requires a power of two; reserve a data word using USING M[address]"));}
   for _ in 0..value.trailing_zeros(){seq.push("CLE".into());seq.push("CIL".into());}
   "MANO_SEQUENCE_SHIFT_E"
  }
 };
 Ok(Some((seq,flag)))
}
