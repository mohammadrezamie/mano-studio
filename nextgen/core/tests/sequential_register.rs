use mano_core::sequential::{register_trace,RegisterKind,RegisterSample};
fn s(clock:bool)->RegisterSample{RegisterSample{clock,reset:false,load:false,enable:true,data:0,serial:false,down:false}}
#[test]
fn literal_count_wrap_hold_and_priority(){
 let mut samples=[s(true),s(true),s(false),s(true),s(false),s(true),s(false),s(true)];
 samples[3].down=true;samples[5].load=true;samples[5].data=7;samples[5].enable=false;
 samples[7].reset=true;samples[7].load=true;samples[7].data=5;
 let f=register_trace(RegisterKind::Counter,3,7,&samples).unwrap();
 assert_eq!(f.iter().map(|f|f.value).collect::<Vec<_>>(),[0,0,0,7,7,7,7,0]);
 assert_eq!(f.iter().map(|f|f.rising).collect::<Vec<_>>(),[true,false,false,true,false,true,false,true]);
}
#[test]
fn every_word_in_every_width_and_serial_bit(){
 for width in 1..=16{
  let max=(1u32<<width)-1;
  for x in 0..=max{
   for serial in [false,true]{
    let mut sample=s(true);sample.serial=serial;sample.down=serial;
    let a=register_trace(RegisterKind::ShiftLeft,width,x as u16,&[sample]).unwrap()[0];
    let b=register_trace(RegisterKind::ShiftRight,width,x as u16,&[sample]).unwrap()[0];
    let c=register_trace(RegisterKind::Counter,width,x as u16,&[sample]).unwrap()[0];
    assert_eq!(u32::from(a.value),(2*x+serial as u32)%(max+1));
    assert_eq!(a.shifted_out,Some(x>max/2));
    assert_eq!(u32::from(b.value),x/2+if serial{(max+1)/2}else{0});
    assert_eq!(b.shifted_out,Some(x%2==1));
    assert_eq!(u32::from(c.value),if serial{(x+max)%(max+1)}else{(x+1)%(max+1)});
    assert_eq!(c.shifted_out,None);
   }
  }
 }
}
#[test]
fn reset_load_enable_and_clock_controls(){
 for kind in [RegisterKind::Counter,RegisterKind::ShiftLeft,RegisterKind::ShiftRight]{
  for mask in 0..16{
   let sample=RegisterSample{clock:mask&1!=0,reset:mask&2!=0,load:mask&4!=0,enable:mask&8!=0,data:9,serial:true,down:false};
   let frame=register_trace(kind,4,6,&[sample]).unwrap()[0];
   let expected=if !sample.clock{6}else if sample.reset{0}else if sample.load{9}else if !sample.enable{6}else{match kind{RegisterKind::Counter=>7,RegisterKind::ShiftLeft=>13,RegisterKind::ShiftRight=>11}};
   assert_eq!(frame.value,expected);
  }
 }
}
#[test]
fn bad_width_values_and_limit(){
 for width in [0,17,255]{assert_eq!(register_trace(RegisterKind::Counter,width,0,&[]).unwrap_err().code,"REG_WIDTH");}
 assert_eq!(register_trace(RegisterKind::Counter,4,16,&[]).unwrap_err().code,"REG_VALUE");
 let mut sample=s(false);sample.data=16;
 assert_eq!(register_trace(RegisterKind::Counter,4,0,&[sample]).unwrap_err().code,"REG_VALUE");
 assert_eq!(register_trace(RegisterKind::Counter,16,0,&vec![s(false);257]).unwrap_err().code,"SEQ_LIMIT");
}
