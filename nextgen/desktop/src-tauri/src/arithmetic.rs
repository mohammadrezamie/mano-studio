//! Bounded IPC bridge for the independent Chapter 10 register algorithms.
use mano_core::arithmetic::{self,Algorithm,Error};
#[derive(serde::Serialize)]
pub struct Row{
 cycle:u8,operation:&'static str,pair:Option<u8>,before_a:i64,before_q:u32,before_q_minus_1:Option<u8>,
 shifted:Option<i64>,trial:i64,restored:bool,a:i64,q:u32,q_minus_1:Option<u8>,
}
#[derive(serde::Serialize)]
pub struct ResultView{
 algorithm:String,width:u8,operand_a:i64,operand_b:i64,initial_q:u32,steps:Vec<Row>,
 product:Option<i64>,quotient:Option<i64>,remainder:Option<i64>,correction:i64,overflow:bool,
}
#[tauri::command]
pub fn trace_arithmetic(algorithm:String,width:u8,left:u32,right:u32)->Result<ResultView,&'static str>{
 let kind=Algorithm::parse(&algorithm).ok_or("ARITHMETIC_MODE")?;
 let t=arithmetic::trace(kind,width,left,right).map_err(|e|match e{
  Error::Width=>"ARITHMETIC_WIDTH",Error::Operand=>"ARITHMETIC_OPERAND",Error::DivideByZero=>"ARITHMETIC_ZERO"
 })?;
 Ok(ResultView{algorithm,width:t.width,operand_a:t.operand_a,operand_b:t.operand_b,initial_q:t.initial_q,
  product:t.product,quotient:t.quotient,remainder:t.remainder,correction:t.correction,overflow:t.overflow,
  steps:t.steps.into_iter().map(|s|Row{cycle:s.cycle,operation:s.operation,pair:s.pair,before_a:s.before_a,
   before_q:s.before_q,before_q_minus_1:s.before_q_minus_1,shifted:s.shifted,trial:s.trial,
   restored:s.restored,a:s.a,q:s.q,q_minus_1:s.q_minus_1}).collect()})
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn native_arithmetic_command_preserves_signed_result_and_rejects_bad_inputs(){
  let result=trace_arithmetic("booth".into(),16,0x8000,0xffff).unwrap();
  assert_eq!(result.product,Some(32768));assert_eq!(result.steps.len(),16);
  let result=trace_arithmetic("signed_division".into(),8,0x80,0xff).unwrap();
  assert_eq!((result.quotient,result.remainder,result.overflow),(Some(128),Some(0),true));
  assert_eq!(trace_arithmetic("restoring".into(),8,1,0).err(),Some("ARITHMETIC_ZERO"));
  assert_eq!(trace_arithmetic("unknown".into(),8,1,1).err(),Some("ARITHMETIC_MODE"));
  assert_eq!(trace_arithmetic("booth".into(),0,1,1).err(),Some("ARITHMETIC_WIDTH"));
 }
}
