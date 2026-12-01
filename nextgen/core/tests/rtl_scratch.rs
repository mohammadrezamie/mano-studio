use mano_core::{assembly::encode_listing,basic::Computer,rtl::{translate_auto,translate_guided}};
fn words(source:&str)->Vec<u16>{
 let result=translate_guided(source).unwrap_or_else(|d|panic!("{source}: {d:?}"));
 assert_eq!(result.guidance,Some("MANO_SEQUENCE_SCRATCH_WRAP16"));
 assert!(result.lines.len()<=49);
 let listing=result.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
 encode_listing(&listing).unwrap().into_iter().map(|w|w.word).collect()
}
#[test]
fn every_factor_and_offset_bit_pattern(){
 // Every 16-bit operand, each with several boundary input values.
 // Independent arithmetic, actual emitted machine words.
 for k in 0..=u16::MAX{
  for (operator,kind) in [("+",0),("-",1),("*",2)]{
   let source=format!("AC ← AC {operator} 0x{k:04X} USING M[FFF]");
   let code=words(&source);
   let mut cpu=Computer::default();cpu.load_words(0x100,&code).unwrap();
   for x in [0u16,1,0x8000,0x5555,0xffff]{
    cpu.set_pc(0x100).unwrap();cpu.ac=x;cpu.e=x&1!=0;cpu.memory[0xfff]=0x1234;
    for _ in &code{cpu.step().unwrap();}
    let expected=match kind{0=>x.wrapping_add(k),1=>x.wrapping_sub(k),_=>x.wrapping_mul(k)};
    assert_eq!(cpu.ac,expected,"{source} input {x}");
    assert_eq!(cpu.memory[0xfff],x);
    assert_eq!(cpu.pc(),0x100+code.len() as u16);
   }
  }
 }
}
#[test]
fn selected_runtime_factors_exhaust_all_initial_ac_states(){
 for factor in [3u16,13,257,0xffff]{
  let code=words(&format!("AC ← AC × {factor} USING M[300]"));
  let mut cpu=Computer::default();cpu.load_words(0x100,&code).unwrap();
  for x in 0..=u16::MAX{
   for e in [false,true]{
    cpu.set_pc(0x100).unwrap();cpu.ac=x;cpu.e=e;
    for _ in &code{cpu.step().unwrap();}
    assert_eq!(cpu.ac,x.wrapping_mul(factor));
    assert_eq!(cpu.memory[0x300],x);
   }
  }
 }
}
#[test]
fn explicit_scratch_is_required_and_invalid_addresses_rejected(){
 for source in ["AC ← AC * 13","AC ← AC + 1000","AC ← AC * 13 USING M[1000]","AC ← AC * 13 USING M[AR]","AC ← AC * 13 USING M[300] junk","AC ← AC * 13 USING M[300] USING M[301]","AC ← AC * 13 USING M[M[300]]","AC ← AC * (2 + 3) USING M[300] junk"]{
  assert!(translate_guided(source).is_err(),"{source}");
 }
 assert!(translate_auto("AC ← AC * 13 USING M[300]").is_err());
 let code=words("ac := ac × (0o10 + 0b101) using m[0x300]");
 assert_eq!(code[0],0x3300);
}
