use mano_core::architecture::*;
fn p(id:&str,kind:Kind,width:u8,initial:Option<u16>)->Part{Part{id:id.into(),kind,width,initial}}
fn l(a:&str,o:u8,b:&str,i:u8)->Link{Link{from:a.into(),output:o,to:b.into(),input:i}}
#[test]
fn exhaustive_four_bit_adder_and_flag(){
 for a in 0..16u16{for b in 0..16u16{
  let parts=[p("A",Kind::Constant,4,Some(a)),p("B",Kind::Constant,4,Some(b)),p("S",Kind::Add,4,None),p("Z",Kind::Zero,4,None),p("C",Kind::Probe,1,None)];
  let links=[l("A",0,"S",0),l("B",0,"S",1),l("S",0,"Z",0),l("S",1,"C",0)];
  let f=trace(&parts,&links,0).unwrap();assert_eq!(f[0].outputs["S"],[(a+b)%16,(a+b)/16]);assert_eq!(f[0].outputs["Z"],[u16::from((a+b)%16==0)]);assert_eq!(f[0].outputs["C"],[(a+b)/16]);
 }}
}
#[test]
fn counter_feedback_and_simultaneous_swap(){
 let parts=[p("Q",Kind::Register,4,Some(14)),p("One",Kind::Constant,4,Some(1)),p("En",Kind::Constant,1,Some(1)),p("S",Kind::Add,4,None)];
 let links=[l("Q",0,"S",0),l("One",0,"S",1),l("S",0,"Q",0),l("En",0,"Q",1)];
 let f=trace(&parts,&links,128).unwrap();for(i,row)in f.iter().enumerate(){assert_eq!(row.outputs["Q"],[((14+i)%16) as u16]);}
 let parts=[p("A",Kind::Register,16,Some(0x1234)),p("B",Kind::Register,16,Some(0xabcd)),p("En",Kind::Constant,1,Some(1))];
 let links=[l("B",0,"A",0),l("A",0,"B",0),l("En",0,"A",1),l("En",0,"B",1)];
 let f=trace(&parts,&links,4).unwrap();assert_eq!(f[1].outputs["A"],[0xabcd]);assert_eq!(f[1].outputs["B"],[0x1234]);assert_eq!(f[2],Frame{edge:2,outputs:f[0].outputs.clone()});
}
#[test]
fn mux_logic_and_disabled_register(){
 for w in [1,4,8,16]{let max=if w==16{65535}else{(1u16<<w)-1};
 for sel in 0..=1{for en in 0..=1{
 let parts=[p("A",Kind::Constant,w,Some(max)),p("B",Kind::Constant,w,Some(0)),p("Select",Kind::Constant,1,Some(sel)),p("Enable",Kind::Constant,1,Some(en)),p("M",Kind::Mux,w,None),p("N",Kind::Not,w,None),p("X",Kind::Xor,w,None),p("Y",Kind::And,w,None),p("R",Kind::Register,w,Some(max))];
 let links=[l("A",0,"M",0),l("B",0,"M",1),l("Select",0,"M",2),l("M",0,"N",0),l("N",0,"X",0),l("A",0,"X",1),l("M",0,"Y",0),l("X",0,"Y",1),l("Y",0,"R",0),l("Enable",0,"R",1)];
 let f=trace(&parts,&links,1).unwrap();let m=if sel==0{max}else{0};assert_eq!(f[0].outputs["M"],[m]);assert_eq!(f[0].outputs["N"],[max^m]);assert_eq!(f[0].outputs["X"],[m]);assert_eq!(f[1].outputs["R"],[if en==1{m}else{max}]);
 }}}
}
#[test]
fn rejects_width_ports_cycles_duplicates_and_missing_drivers(){
 let parts=[p("A",Kind::Constant,4,Some(1)),p("B",Kind::Not,4,None),p("C",Kind::Not,4,None),p("Z",Kind::Probe,1,None)];
 let code=|links:&[Link]|trace(&parts,links,0).unwrap_err().code;
 assert_eq!(code(&[l("A",0,"Z",0)]),"ARCH_WIDTH");
 assert_eq!(code(&[l("A",1,"B",0)]),"ARCH_PORT");
 assert_eq!(code(&[l("A",0,"B",0),l("A",0,"B",0)]),"ARCH_DRIVER");
 assert_eq!(code(&[l("A",0,"B",0)]),"ARCH_UNCONNECTED");
 assert_eq!(code(&[l("Z",0,"B",0)]),"ARCH_PORT");
 let cycle=[p("A",Kind::Not,4,None),p("B",Kind::Not,4,None)];
 assert_eq!(trace(&cycle,&[l("A",0,"B",0),l("B",0,"A",0)],0).unwrap_err().code,"ARCH_CYCLE");
 assert_eq!(trace(&[p("A",Kind::Constant,4,Some(16))],&[],0).unwrap_err().code,"ARCH_INITIAL");
 assert_eq!(trace(&[p("A",Kind::Constant,3,Some(0))],&[],0).unwrap_err().code,"ARCH_WIDTH");
 assert_eq!(trace(&[p("A",Kind::Constant,1,Some(0)),p("A",Kind::Constant,1,Some(0))],&[],0).unwrap_err().code,"ARCH_ID");
 assert_eq!(trace(&[p("A",Kind::Constant,1,Some(0))],&[],129).unwrap_err().code,"ARCH_LIMIT");
}
