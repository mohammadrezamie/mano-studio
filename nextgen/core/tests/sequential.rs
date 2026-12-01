use mano_core::sequential::{trace,FlipFlop,Sample,MAX_SAMPLES};
fn s(clock:bool,a:bool,b:bool)->Sample{Sample{clock,a,b}}
#[test]
fn literal_characteristic_tables(){
 for (kind,zero,one) in [
  (FlipFlop::D,[Some(false),Some(false),Some(true),Some(true)],[Some(false),Some(false),Some(true),Some(true)]),
  (FlipFlop::T,[Some(false),Some(false),Some(true),Some(true)],[Some(true),Some(true),Some(false),Some(false)]),
  (FlipFlop::Jk,[Some(false),Some(false),Some(true),Some(true)],[Some(true),Some(false),Some(true),Some(false)]),
  (FlipFlop::Sr,[Some(false),Some(false),Some(true),None],[Some(true),Some(false),Some(true),None]),
 ]{
  for (initial,expected) in [(false,zero),(true,one)]{
   for i in 0..4{
    let samples=[s(true,i&2!=0,i&1!=0)];
    let f=trace(kind,initial,&samples).unwrap()[0];
    assert_eq!(f.q,expected[i]);assert!(f.rising);
    assert_eq!(f.forbidden,kind==FlipFlop::Sr&&i==3);
   }
  }
 }
}
#[test]
fn no_level_trigger_or_falling_edge_update(){
 let samples=[s(false,true,false),s(true,true,false),s(true,false,false),s(false,false,false),s(true,false,false)];
 let f=trace(FlipFlop::D,false,&samples).unwrap();
 assert_eq!(f.iter().map(|r|r.q).collect::<Vec<_>>(),[Some(false),Some(true),Some(true),Some(true),Some(false)]);
 assert_eq!(f.iter().map(|r|r.rising).collect::<Vec<_>>(),[false,true,false,false,true]);
}
#[test]
fn forbidden_sr_is_unknown_until_valid_set_or_reset(){
 let samples=[s(true,true,true),s(true,false,true),s(false,false,true),s(true,false,false),s(false,true,false),s(true,true,false)];
 let f=trace(FlipFlop::Sr,false,&samples).unwrap();
 assert_eq!(f.iter().map(|r|r.q).collect::<Vec<_>>(),[None,None,None,None,None,Some(true)]);
 assert!(f[0].forbidden);assert!(!f[1].forbidden);
}
#[test]
fn exhaustive_short_sequences_independent_transition_oracle(){
 // All 8^4 clock/data sequences, two initial states and four devices.
 for kind in [FlipFlop::D,FlipFlop::T,FlipFlop::Jk,FlipFlop::Sr]{
  for initial in [false,true]{
   for n in 0..4096u32{
    let samples=(0..4).map(|i|{let v=(n>>(i*3))&7;s(v&4!=0,v&2!=0,v&1!=0)}).collect::<Vec<_>>();
    let f=trace(kind,initial,&samples).unwrap();
    let mut previous=false;let mut q=if initial{1i8}else{0};
    for (sample,frame) in samples.iter().zip(f){
     let edge=sample.clock&&!previous;
     if edge{
      let a=i8::from(sample.a);let b=i8::from(sample.b);
      q=match kind{
       FlipFlop::D=>a,FlipFlop::T=>q^a,
       FlipFlop::Jk=>a*(1-q)+(1-b)*q,
       FlipFlop::Sr=>match (a,b){(1,1)=>-1,(1,0)=>1,(0,1)=>0,_=>q},
      };
     }
     assert_eq!(frame.q,match q{0=>Some(false),1=>Some(true),_=>None});assert_eq!(frame.rising,edge);
     previous=sample.clock;
    }
   }
  }
 }
}
#[test]
fn limit_and_empty(){
 assert!(trace(FlipFlop::D,false,&[]).unwrap().is_empty());
 assert_eq!(trace(FlipFlop::T,false,&vec![s(false,false,false);MAX_SAMPLES]).unwrap().len(),256);
 assert_eq!(trace(FlipFlop::T,false,&vec![s(false,false,false);MAX_SAMPLES+1]).unwrap_err().code,"SEQ_LIMIT");
}
