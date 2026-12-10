use mano_core::{Gate,Node,Wire,composition::{capture,InputSample}};
fn fixture()->(Vec<Node>,Vec<Wire>){
 let nodes=[("A",Gate::Input,Some(0)),("B",Gate::Input,Some(0)),("SUM",Gate::Xor,None),("CARRY",Gate::And,None)].into_iter().map(|(id,gate,value)|Node{id:id.into(),gate,value,arity:None}).collect();
 let wires=[("A","SUM",0),("B","SUM",1),("A","CARRY",0),("B","CARRY",1)].into_iter().map(|(from,to,pin)|Wire{from:from.into(),to:to.into(),pin}).collect();
 (nodes,wires)
}
fn row(a:u8,b:u8,clock:bool)->InputSample{InputSample{clock,inputs:[("A".into(),a),("B".into(),b)].into()}}
#[test]
fn literal_cross_chapter_trace(){
 let(n,w)=fixture();let s=[row(0,1,false),row(0,1,true),row(1,1,true),row(1,1,false),row(1,1,true)];
 let f=capture(&n,&w,"SUM",false,&s).unwrap();
 assert_eq!(f.iter().map(|x|(x.d,x.q,x.rising)).collect::<Vec<_>>(),[(true,false,false),(true,true,true),(false,true,false),(false,true,false),(false,false,true)]);
 let c=capture(&n,&w,"CARRY",false,&s).unwrap();
 assert_eq!(c.iter().map(|x|x.q).collect::<Vec<_>>(),[false,false,false,false,true]);
}
#[test]
fn exhaustive_four_sample_traces(){
 let(n,w)=fixture();
 // All 8^4 input/clock sequences, both initial states and both output nets.
 // Independent literal truth tables and edge reference.
 for pattern in 0..4096u32{
  let samples=(0..4).map(|i|{let v=(pattern>>(3*i))&7;row(((v>>2)&1)as u8,((v>>1)&1)as u8,v&1!=0)}).collect::<Vec<_>>();
  for (net,truth) in [("SUM",[false,true,true,false]),("CARRY",[false,false,false,true])]{
   for initial in [false,true]{
    let f=capture(&n,&w,net,initial,&samples).unwrap();let(mut q,mut clk)=(initial,false);
    assert_eq!(f.len(),samples.len());
    for (x,s) in f.iter().zip(&samples){let d=truth[(s.inputs["A"]*2+s.inputs["B"])as usize];let rising=!clk&&s.clock;if rising{q=d;}assert_eq!((x.d,x.q,x.rising,x.clock),(d,q,rising,s.clock));clk=s.clock;}
   }
  }
 }
}
#[test]
fn reject_bad_connections_and_unknowns(){
 let(n,w)=fixture();let s=[row(0,1,true)];
 assert_eq!(capture(&n,&w,"absent",false,&s).unwrap_err().code,"COMPOSE_NET");
 assert_eq!(capture(&n,&[], "SUM",false,&s).unwrap_err().code,"COMPOSE_UNKNOWN");
 assert_eq!(capture(&n,&w,"SUM",false,&[row(2,0,true)]).unwrap_err().code,"INPUT_VALUE");
 let mut missing=row(0,0,false);missing.inputs.remove("B");
 assert_eq!(capture(&n,&w,"SUM",false,&[missing]).unwrap_err().code,"COMPOSE_INPUTS");
 assert_eq!(capture(&n,&w,"SUM",false,&vec![row(0,0,false);257]).unwrap_err().code,"COMPOSE_LIMIT");
}
