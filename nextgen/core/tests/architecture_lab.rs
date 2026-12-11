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

#[test]
fn alu_exhaustive_four_bit_and_wide_boundaries(){
 // Independent integer oracle; signed shift is computed with floor division.
 for w in [1,4,8,16]{let modulus=1u32<<w;let m=modulus-1;
 let words:Vec<u32>=if w<=4{(0..modulus).collect()}else{vec![0,1,2,m/2,m/2+1,m-1,m]};
 for &a in &words{for &b in &words{for op in 0..16u16{
 let parts=[p("A",Kind::Constant,w,Some(a as u16)),p("B",Kind::Constant,w,Some(b as u16)),p("Op",Kind::Constant,4,Some(op)),p("Y",Kind::Alu,w,None),p("Z",Kind::Probe,1,None)];
 let links=[l("A",0,"Y",0),l("B",0,"Y",1),l("Op",0,"Y",2),l("Y",2,"Z",0)];
 let signed=if a>=modulus/2{a as i32-modulus as i32}else{a as i32};
 let (v,c)=match op{0=>((a+b)%modulus,(a+b)/modulus),1=>((a+modulus-b)%modulus,u32::from(a>=b)),2=>(a&b,0),3=>(a|b,0),4=>(a^b,0),5=>(m-a,0),6=>((2*a)%modulus,2*a/modulus),7=>(a/2,a%2),8=>((signed.div_euclid(2)).rem_euclid(modulus as i32)as u32,a%2),9=>((2*a)%modulus+a/(modulus/2),a/(modulus/2)),10=>(a/2+(a%2)*(modulus/2),a%2),11=>(a,0),12=>(b,0),13=>((a+1)%modulus,(a+1)/modulus),14=>((a+m)%modulus,u32::from(a!=0)),15=>(m-(a&b),0),_=>unreachable!()};
 let f=trace(&parts,&links,0).unwrap();assert_eq!(f[0].outputs["Y"],[v as u16,c as u16,u16::from(v==0)]);assert_eq!(f[0].outputs["Z"],[u16::from(v==0)]);
 }}}
 }
}
#[test]
fn counter_decoder_ram_write_uses_pre_edge_address(){
 let parts=[p("Count",Kind::Counter,4,Some(0)),p("En",Kind::Constant,1,Some(1)),p("Reset",Kind::Constant,1,Some(0)),p("Data",Kind::Constant,8,Some(0xa5)),p("Mem",Kind::Ram,8,None),p("Decode",Kind::Decoder,4,None)];
 let links=[l("En",0,"Count",0),l("Reset",0,"Count",1),l("Count",0,"Mem",0),l("Data",0,"Mem",1),l("En",0,"Mem",2),l("Count",0,"Decode",0)];
 let f=trace(&parts,&links,32).unwrap();
 for (i,row) in f.iter().enumerate(){assert_eq!(row.outputs["Count"],[(i%16)as u16]);assert_eq!(row.outputs["Decode"],[1u16<<(i%16)]);assert_eq!(row.outputs["Mem"],[if i<16{0}else{0xa5}]);}
 let mut disabled=parts.clone();disabled[1].initial=Some(0);assert!(trace(&disabled,&links,32).unwrap().iter().all(|f|f.outputs["Mem"]==[0]&&f.outputs["Count"]==[0]));
 let mut reset=parts.clone();reset[0].initial=Some(9);reset[2].initial=Some(1);let f=trace(&reset,&links,2).unwrap();assert_eq!(f[0].outputs["Count"],[9]);assert_eq!(f[1].outputs["Count"],[0]);assert_eq!(f[1].outputs["Mem"],[0]);assert_eq!(f[2].outputs["Mem"],[0xa5]);
}
#[test]
fn shift_register_both_directions_and_hold(){
 for width in [1,4,8,16]{for serial in 0..2u16{for enable in 0..2u16{for dir in 0..2u16{
 let max=(1u32<<width)-1;let init=(max/3)as u16;
 let parts=[p("Q",Kind::ShiftRegister,width,Some(init)),p("SI",Kind::Constant,1,Some(serial)),p("En",Kind::Constant,1,Some(enable)),p("Dir",Kind::Constant,1,Some(dir))];
 let links=[l("SI",0,"Q",0),l("En",0,"Q",1),l("Dir",0,"Q",2)];
 let f=trace(&parts,&links,16).unwrap();let mut expected=u32::from(init);
 for row in f{assert_eq!(row.outputs["Q"],[expected as u16]);if enable==1{expected=if dir==0{(expected*2+u32::from(serial))%(max+1)}else{expected/2+u32::from(serial)*(max+1)/2};}}
 }}}}
}
#[test]
fn ram_data_feedback_allowed_address_feedback_rejected(){
 let parts=[p("A",Kind::Constant,4,Some(0)),p("En",Kind::Constant,1,Some(1)),p("One",Kind::Constant,4,Some(1)),p("M",Kind::Ram,4,None),p("Sum",Kind::Add,4,None)];
 let links=[l("A",0,"M",0),l("Sum",0,"M",1),l("En",0,"M",2),l("M",0,"Sum",0),l("One",0,"Sum",1)];
 let f=trace(&parts,&links,20).unwrap();for(i,row)in f.iter().enumerate(){assert_eq!(row.outputs["M"],[(i%16)as u16]);}
 let mut bad=links.clone();bad[0]=l("M",0,"M",0);assert_eq!(trace(&parts,&bad,1).unwrap_err().code,"ARCH_CYCLE");
 assert_eq!(trace(&[p("D",Kind::Decoder,8,None)],&[],0).unwrap_err().code,"ARCH_WIDTH");
}
