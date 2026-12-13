use mano_core::architecture::{trace,Kind,Part,Link};
fn graph(initial:u16,increment:u16,enabled:bool)->(Vec<Part>,Vec<Link>){
 let mut parts=vec![Part{id:"Enable_C".into(),kind:Kind::Constant,width:1,initial:Some(1)},
Part{id:"Reset_C".into(),kind:Kind::Constant,width:1,initial:Some(0)},
Part{id:"Operand_C".into(),kind:Kind::Constant,width:16,initial:Some(1)},
Part{id:"Operation_C".into(),kind:Kind::Constant,width:4,initial:Some(0)},
Part{id:"Acc_Q".into(),kind:Kind::Register,width:16,initial:Some(65534)},
Part{id:"Acc_ALU".into(),kind:Kind::Alu,width:16,initial:None},
Part{id:"Addr_Q".into(),kind:Kind::Counter,width:4,initial:Some(0)},
Part{id:"Bank_RAM".into(),kind:Kind::Ram,width:16,initial:None},
Part{id:"Bank_DEC".into(),kind:Kind::Decoder,width:4,initial:None},
Part{id:"Read_P".into(),kind:Kind::Probe,width:16,initial:None},
Part{id:"Carry_P".into(),kind:Kind::Probe,width:1,initial:None}];
 for p in &mut parts{match p.id.as_str(){"Acc_Q"=>p.initial=Some(initial),"Operand_C"=>p.initial=Some(increment),"Enable_C"=>p.initial=Some(u16::from(enabled)),_=>{}}}
 (parts,vec![Link{from:"Acc_Q".into(),output:0,to:"Acc_ALU".into(),input:0},
Link{from:"Acc_ALU".into(),output:0,to:"Acc_Q".into(),input:0},
Link{from:"Enable_C".into(),output:0,to:"Acc_Q".into(),input:1},
Link{from:"Enable_C".into(),output:0,to:"Addr_Q".into(),input:0},
Link{from:"Enable_C".into(),output:0,to:"Bank_RAM".into(),input:2},
Link{from:"Reset_C".into(),output:0,to:"Addr_Q".into(),input:1},
Link{from:"Operand_C".into(),output:0,to:"Acc_ALU".into(),input:1},
Link{from:"Operation_C".into(),output:0,to:"Acc_ALU".into(),input:2},
Link{from:"Addr_Q".into(),output:0,to:"Bank_RAM".into(),input:0},
Link{from:"Addr_Q".into(),output:0,to:"Bank_DEC".into(),input:0},
Link{from:"Acc_Q".into(),output:0,to:"Bank_RAM".into(),input:1},
Link{from:"Bank_RAM".into(),output:0,to:"Read_P".into(),input:0},
Link{from:"Acc_ALU".into(),output:1,to:"Carry_P".into(),input:0}])
}
#[test]
fn shared_clock_accumulator_ram_matches_independent_old_edge_oracle(){
 for initial in [0u16,1,0x7fff,0xfffe,0xffff]{for increment in [0u16,1,255,65535]{for enabled in [false,true]{
 let (p,l)=graph(initial,increment,enabled);
 let frames=trace(&p,&l,32).unwrap();
 let mut mem=[0u16;16];
 for edge in 0..=32usize{
 let n=if enabled{edge}else{0};
 let q=initial.wrapping_add(increment.wrapping_mul(n as u16));
 let addr=n%16;let f=&frames[edge];
 assert_eq!(f.outputs["Acc_Q"],vec![q]);assert_eq!(f.outputs["Addr_Q"],vec![addr as u16]);
 assert_eq!(f.outputs["Bank_DEC"],vec![1u16<<addr]);assert_eq!(f.outputs["Bank_RAM"],vec![mem[addr]]);assert_eq!(f.outputs["Read_P"],vec![mem[addr]]);
 let sum=u32::from(q)+u32::from(increment);assert_eq!(f.outputs["Acc_ALU"],vec![sum as u16,(sum>>16)as u16,u16::from(sum as u16==0)]);
 assert_eq!(f.outputs["Carry_P"],vec![(sum>>16)as u16]);
 if enabled{mem[addr]=q;}
 }
 }}}
}
