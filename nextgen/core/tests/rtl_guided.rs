use mano_core::rtl::{translate_auto,translate_guided};
#[test]
fn standard_unchanged_and_guided_explicit(){
 for (source,expected) in [("AC ← 1","CLA\nINC"),("AC := 2","CLA\nINC\nINC"),("E <- 1","CLE\nCME")]{
  assert!(translate_auto(source).is_err());
  let result=translate_guided(source).unwrap();
  assert_eq!(result.guidance,Some("MANO_SEQUENCE_DATA_STATE_ONLY"));
  assert_eq!(result.lines.iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>().join("\n"),expected);
 }
 let result=translate_guided("AC ← 0").unwrap();
 assert_eq!(result.guidance,None);assert_eq!(result.lines[0].assembly,"CLA");
 for source in ["DR ← AC","AC ← 65536","T3: AC ← 1, SC ← 0","AC ← 1\nHLT","AC ← 1, E ← 0"]{assert!(translate_guided(source).is_err());}
}

// Independent 17-bit E:AC state executor. It does not import translator
// recognition rules, synthesis logic or a production CPU simulator.
fn execute(lines:&[mano_core::rtl::AssemblyLine],mut ac:u16,mut e:u8)->(u16,u8){
 for line in lines{
  match line.assembly.as_str(){
   "CLA"=>ac=0,"CLE"=>e=0,"CMA"=>ac=!ac,"CME"=>e^=1,
   "INC"=>ac=ac.wrapping_add(1),
   "CIL"=>{
    let wide=(u32::from(e)<<16)|u32::from(ac);
    let rotated=((wide<<1)|(wide>>16))&0x1ffff;
    ac=rotated as u16;e=(rotated>>16) as u8;
   },
   other=>panic!("Unexpected synthesized opcode {other}"),
  }
 }
 (ac,e)
}
#[test]
fn every_unsigned_16_bit_constant_is_semantically_verified(){
 for value in 0..=u16::MAX{
  let literal=match value%3{
   0=>value.to_string(),1=>format!("0x{value:04X}"),_=>format!("0b{value:016b}"),
  };
  let source=format!("AC ← {literal}");
  let result=translate_guided(&source).unwrap_or_else(|d|panic!("{source}: {d:?}"));
  assert!(result.lines.len()<=33);
  assert!(result.lines.iter().all(|l|l.line==1));
  for initial_ac in [0,1,0x8000,0x5555,0xffff]{
   for initial_e in [0,1]{
    let (ac,e)=execute(&result.lines,initial_ac,initial_e);
    assert_eq!(ac,value,"{source}, AC={initial_ac:X}, E={initial_e}");
    match result.guidance{
     Some("MANO_SEQUENCE_CLEARS_E")=>assert_eq!(e,0),
     Some("MANO_SEQUENCE_DATA_STATE_ONLY")|None=>assert_eq!(e,initial_e),
     other=>panic!("Unexpected classification {other:?}"),
    }
   }
  }
  if value>0{assert!(result.guidance.is_some());}
 }
}
#[test]
fn radix_bounds_and_strict_mode(){
 for bad in ["AC ← 65536","AC ← 0x10000","AC ← 0b10000000000000000","AC ← 0x","AC ← 0b102","AC ← -1","AC ← 1 + 2","AC ← X"]{
  assert!(translate_guided(bad).is_err(),"{bad}");
 }
 for source in ["AC ← 42","AC ← 0xFFFF","AC ← 0b1010"]{assert!(translate_auto(source).is_err());}
 for (source,want,flag) in [
  ("AC ← 0x0000",0,None),
  ("AC ← 0xffff",65535,Some("MANO_SEQUENCE_DATA_STATE_ONLY")),
  ("AC ← 0b101010",42,Some("MANO_SEQUENCE_CLEARS_E")),
 ]{
  let r=translate_guided(source).unwrap();assert_eq!(r.guidance,flag);
  assert_eq!(execute(&r.lines,0x5555,1).0,want);
 }
}
