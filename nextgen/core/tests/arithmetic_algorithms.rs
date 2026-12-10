use mano_core::arithmetic::{trace,Algorithm,Error};
fn signed(x:u32,n:u8)->i64{let limit=1i64<<n;if i64::from(x)>=limit/2{i64::from(x)-limit}else{i64::from(x)}}
fn check(mode:Algorithm,n:u8,x:u32,y:u32){
 let t=trace(mode,n,x,y).unwrap();let signed_mode=matches!(mode,Algorithm::Booth|Algorithm::SignedDivision);
 let (left,right)=if signed_mode{(signed(x,n),signed(y,n))}else{(i64::from(x),i64::from(y))};
 assert_eq!((t.operand_a,t.operand_b,t.width),(left,right,n));
 assert_eq!(t.steps.len(),usize::from(n));let mut a=0;let mut q=if mode==Algorithm::Booth{y}else{left.abs() as u32};let mut prev=0;
 assert_eq!(t.initial_q,q);
 for (i,s) in t.steps.iter().enumerate(){
  assert_eq!((s.cycle,s.before_a,s.before_q),(i as u8+1,a,q));
  if mode==Algorithm::Booth{
   let bit=(q%2) as u8;
   assert_eq!((s.pair,s.before_q_minus_1,s.q_minus_1),(Some(bit*2+prev),Some(prev),Some(bit)));
   let expected=a+left*(i64::from(prev)-i64::from(bit));
   assert_eq!(s.operation,match (bit,prev){(0,1)=>"add_m",(1,0)=>"sub_m",_=>"noop"});
   assert_eq!(s.trial,expected);assert_eq!(s.a,expected.div_euclid(2));assert_eq!(s.q,q/2+(expected.rem_euclid(2) as u32)*(1<<(n-1)));
   assert_eq!(s.shifted,None);assert!(!s.restored);prev=bit;
  }else{
   let divisor=right.abs();let shifted=2*a+i64::from(q/(1<<(n-1)));
   let add=mode==Algorithm::NonRestoring&&a<0;let trial=if add{shifted+divisor}else{shifted-divisor};
   let restore=mode!=Algorithm::NonRestoring&&trial<0;
   assert_eq!((s.shifted,s.trial,s.restored),(Some(shifted),trial,restore));
   assert_eq!(s.operation,if add{"add_b"}else{"sub_b"});
   assert_eq!(s.a,if restore{trial+divisor}else{trial});
   assert_eq!(s.q,(2*q)%(1<<n)+u32::from(trial>=0));
   assert_eq!((s.pair,s.before_q_minus_1,s.q_minus_1),(None,None,None));
   if mode==Algorithm::NonRestoring{assert!(-divisor<=s.a&&s.a<divisor);}else{assert!(0<=s.a&&s.a<divisor);}
  }
  a=s.a;q=s.q;
 }
 if mode==Algorithm::Booth{assert_eq!(t.product,Some(left*right));assert_eq!(t.product,Some(a*(1i64<<n)+i64::from(q)));assert_eq!((t.quotient,t.remainder,t.correction,t.overflow),(None,None,0,false));}
 else{
  assert_eq!((t.product,t.quotient,t.remainder),(None,Some(left/right),Some(left%right)));
  assert_eq!(t.correction,if mode==Algorithm::NonRestoring&&a<0{right.abs()}else{0});
  let bound=1i64<<(n-1);assert_eq!(t.overflow,mode==Algorithm::SignedDivision&&(left/right < -bound||left/right>=bound));
 }
}
#[test]
fn exhaustive_four_and_eight_bit_algorithms_match_arithmetic_and_every_register_transition(){
 let mut cases=0;
 for n in [4,8]{for x in 0..(1<<n){for y in 0..(1<<n){
  check(Algorithm::Booth,n,x,y);cases+=1;
  if y!=0{for mode in [Algorithm::Restoring,Algorithm::NonRestoring,Algorithm::SignedDivision]{check(mode,n,x,y);cases+=1;}}
 }}}
 assert_eq!(cases,262_352);
}
#[test]
fn all_16_bit_words_across_boundary_operands(){
 for x in 0..=65535u32{
  for y in [0,1,0x7fff,0x8000,0xffff]{check(Algorithm::Booth,16,x,y);if y!=0{for mode in [Algorithm::Restoring,Algorithm::NonRestoring,Algorithm::SignedDivision]{check(mode,16,x,y);}}}
 }
}
#[test]
fn twelve_bit_boundaries_and_errors(){
 for x in [0,1,2047,2048,4095]{for y in [0,1,2047,2048,4095]{check(Algorithm::Booth,12,x,y);if y!=0{for mode in [Algorithm::Restoring,Algorithm::NonRestoring,Algorithm::SignedDivision]{check(mode,12,x,y);}}}}
 for n in [0,1,5,17,255]{assert_eq!(trace(Algorithm::Booth,n,0,0),Err(Error::Width));}
 for n in [4,8,12,16]{let invalid=1<<n;assert_eq!(trace(Algorithm::Booth,n,invalid,0),Err(Error::Operand));assert_eq!(trace(Algorithm::Restoring,n,0,invalid),Err(Error::Operand));for mode in [Algorithm::Restoring,Algorithm::NonRestoring,Algorithm::SignedDivision]{assert_eq!(trace(mode,n,0,0),Err(Error::DivideByZero));}}
}
