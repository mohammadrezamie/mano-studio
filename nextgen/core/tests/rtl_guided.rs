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
   "CIR"=>{let wide=(u32::from(e)<<16)|u32::from(ac);let rotated=(wide>>1)|((wide&1)<<16);ac=rotated as u16;e=(rotated>>16) as u8;}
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
 for bad in ["AC ← 65536","AC ← 0x10000","AC ← 0b10000000000000000","AC ← 0x","AC ← 0b102","AC ← -32769","AC ← 1 / 0","AC ← X"]{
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

#[test]
fn literal_expression_precedence_radices_and_signed_values(){
 for (source,want) in [
  ("AC ← 25 + 13",38u16),("AC ← 2 + 3 × 4",14),
  ("AC ← (2 + 3) * 4",20),("AC ← 120 ÷ 5",24),
  ("AC ← 0o17 + 0b101 + 0xF",35),("AC ← -1",65535),
  ("AC ← −32768",32768),("AC ← -7 / 3",65534),
  ("AC ← -7 % 3",65535),("AC ← 24 / 3 / 2",4),
  ("AC ← 65536 - 1",65535),("AC ← 2 * (3 - 3)",0),
  ("  ac := +(+5) // comment",5),
 ]{
  let result=translate_guided(source).unwrap_or_else(|e|panic!("{source}: {e:?}"));
  assert!(result.guidance.is_some(),"{source}: missing warning");
  for ac in [0,0x8000,0xffff]{
   for e in [0,1]{
    let (actual,after_e)=execute(&result.lines,ac,e);
    assert_eq!(actual,want,"{source}");
    assert_eq!(after_e,if result.guidance==Some("MANO_SEQUENCE_CLEARS_E"){0}else{e});
   }
  }
  assert!(translate_auto(source).is_err(),"strict mode accepted {source}");
 }
 let e=translate_guided("E ← (4 - 3)").unwrap();
 assert_eq!(execute(&e.lines,0x1234,0),(0x1234,1));
}
#[test]
fn generated_arithmetic_expressions_4096_cases(){
 for i in 0..4096i64{
  let a=(i*17)%701;
  let b=(i*11)%97+1;
  let c=i%13+1;
  let source=format!("AC ← (0x{a:X} + 0o{b:o}) * {c} - 0b{:b}",i%127);
  let expected=(a+b)*c-i%127;
  let result=translate_guided(&source).unwrap_or_else(|d|panic!("{source}: {d:?}"));
  for (ac,e) in [(0,0),(65535,1),(0x5555,1)]{
   let (actual,after_e)=execute(&result.lines,ac,e);
   assert_eq!(actual,expected as u16,"{source}");
   assert_eq!(after_e,if result.guidance==Some("MANO_SEQUENCE_CLEARS_E"){0}else{e});
  }
 }
}
#[test]
fn expression_failures_are_precise_and_bounded(){
 for (source,code) in [
  ("AC ← 2 / (3 - 3)","RTL_DIV_ZERO"),
  ("AC ← 2 % 0","RTL_DIV_ZERO"),
  ("AC ← 65535 + 1","RTL_VALUE_RANGE"),
  ("AC ← -32769","RTL_VALUE_RANGE"),
  ("AC ← 9223372036854775807 + 1","RTL_EXPR_OVERFLOW"),
  ("AC ← 0xGG","RTL_CONSTANT"),
  ("AC ← 0o8","RTL_CONSTANT"),
  ("AC ← (2 + 3","RTL_EXPR_SYNTAX"),
  ("AC ← 1 2","RTL_EXPR_SYNTAX"),
  ("AC ← 2 * AC","RTL_EXPR_SYNTAX"),
  ("E ← 2","RTL_BIT_RANGE"),
 ]{let e=translate_guided(source).unwrap_err();assert_eq!(e.code,code,"{source}: {e:?}");}
 let nested=format!("AC ← {}1{}","(".repeat(65),")".repeat(65));
 assert_eq!(translate_guided(&nested).unwrap_err().code,"RTL_EXPR_LIMIT");
 let many=format!("AC ← {}1","1+".repeat(600));
 assert_eq!(translate_guided(&many).unwrap_err().code,"RTL_EXPR_LIMIT");
 let source="   AC ← 10 ÷ 0";
 let error=translate_guided(source).unwrap_err();
 assert_eq!(error.column,source.chars().position(|c|c=='÷').unwrap()+1);
 for source in ["AC ← 1\nAC ← 2","M[200] ← AC + 45","AC ← AC / 12","DR ← 5"]{assert!(translate_guided(source).is_err());}
}

#[test]
fn runtime_offsets_and_power_two_multiply_preserve_declared_effects(){
 for (source,delta,multiplier,flag) in [
  ("AC ← AC + 12",12u16,1u16,"MANO_SEQUENCE_WRAP16"),
  ("AC ← AC - 12",0u16.wrapping_sub(12),1,"MANO_SEQUENCE_WRAP16"),
  ("AC ← AC + (0x10 - 2)",14,1,"MANO_SEQUENCE_WRAP16"),
  ("AC ← AC + -1",65535,1,"MANO_SEQUENCE_WRAP16"),
  ("AC ← AC - 0",0,1,"MANO_SEQUENCE_WRAP16"),
  ("AC ← AC × 4",0,4,"MANO_SEQUENCE_SHIFT_E"),
  ("AC ← AC * 0x8000",0,0x8000,"MANO_SEQUENCE_SHIFT_E"),
  ("AC ← AC * 0",0,0,"MANO_SEQUENCE_WRAP16"),
 ]{
  let result=translate_guided(source).unwrap();assert_eq!(result.guidance,Some(flag));
  assert!(result.lines.len()<=258);
  for ac in 0..=u16::MAX{
   for e in [0,1]{
    let (a,carry)=execute(&result.lines,ac,e);
    assert_eq!(a,ac.wrapping_mul(multiplier).wrapping_add(delta),"{source} with {ac}");
    let expected_e=if flag=="MANO_SEQUENCE_SHIFT_E"{((u32::from(ac)*u32::from(multiplier))>>16)&1}else{u32::from(e)};
    assert_eq!(u32::from(carry),expected_e,"{source} with {ac}");
   }
  }
 }
}
#[test]
fn constant_store_runs_on_basic_cpu_and_reports_register_clobbers(){
 use mano_core::{assembly::encode_listing,basic::Computer};
 for (source,address,value,flag) in [
  ("M[200] ← 45",0x200,45,"MANO_SEQUENCE_STORE_CLEARS_E"),
  ("m(0xFFF) := -1",0xfff,65535,"MANO_SEQUENCE_STORE_CLOBBERS_AC"),
  ("M[000] ← (25 + 13) × 2",0,76,"MANO_SEQUENCE_STORE_CLEARS_E"),
  ("M[ABC] ← 0",0xabc,0,"MANO_SEQUENCE_STORE_CLOBBERS_AC"),
 ]{
  let result=translate_guided(source).unwrap();assert_eq!(result.guidance,Some(flag));
  let listing=result.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
  let words=encode_listing(&listing).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
  for ac in [0,0xaaaa,65535]{
   for e in [false,true]{
    let mut cpu=Computer::default();cpu.ac=ac;cpu.e=e;cpu.memory[address]=0x1234;
    cpu.load_words(0x100,&words).unwrap();cpu.set_pc(0x100).unwrap();
    for _ in &words{cpu.step().unwrap();}
    assert_eq!(cpu.memory[address],value);assert_eq!(cpu.ac,value);
    assert_eq!(cpu.e,if flag=="MANO_SEQUENCE_STORE_CLEARS_E"{false}else{e});
   }
  }
 }
}
#[test]
fn unsupported_runtime_and_store_forms_never_guess(){
 for (source,code) in [
  ("AC ← AC + 257","RTL_RUNTIME_LIMIT"),
  ("AC ← AC - 2 + 3","RTL_RUNTIME_FORM"),
  ("AC ← AC × 3","RTL_RUNTIME_FORM"),
  ("AC ← AC * (2 + 3)","RTL_RUNTIME_FORM"),
  ("M[1000] ← 45","ADDRESS_RANGE"),
  ("M[AR] ← 45","RTL_ADDRESS"),
 ]{assert_eq!(translate_guided(source).unwrap_err().code,code, "{source}");}
 for source in ["AC ← AC / 3","M[M[100]] ← 45","M[200] ← AC + 1","AC ← AC + M[200] + 1"]{
  assert!(translate_guided(source).is_err(),"{source}");
 }
}

#[test]
fn unsigned_division_remainder_all_divisors_and_values(){
 for k in 0..16u32{
  let divisor=1u16<<k;
  for op in ["/","%"]{
   let source=format!("AC ← AC {op} {divisor}");
   let result=translate_guided(&source).unwrap();
   let flag=if k==0{"MANO_SEQUENCE_UNSIGNED_PRESERVES_E"}else if op=="%"{ "MANO_SEQUENCE_UNSIGNED_CLEARS_E" }else{"MANO_SEQUENCE_UNSIGNED_SHIFT_E"};
   assert_eq!(result.guidance,Some(flag));assert!(result.lines.len()<=60);
   assert!(translate_auto(&source).is_err());
   for ac in 0..=u16::MAX{
    for initial_e in [0,1]{
     let (actual,e)=execute(&result.lines,ac,initial_e);
     let expected=if op=="%"{ac%divisor}else{ac/divisor};
     let expected_e=if k==0{initial_e}else if op=="%"{0}else{((ac>>(k-1))&1) as u8};
     assert_eq!((actual,e),(expected,expected_e),"{source}: {ac}, {initial_e}");
    }
   }
   // Cross-check actual encoding and production CPU on selected edge values.
   use mano_core::{assembly::encode_listing,basic::Computer};
   let asm=result.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
   let words=encode_listing(&asm).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
   for ac in [0,1,divisor-1,divisor,0x8000,0xffff]{
    for initial_e in [false,true]{
     let mut cpu=Computer::default();cpu.ac=ac;cpu.e=initial_e;
     cpu.load_words(0x100,&words).unwrap();cpu.set_pc(0x100).unwrap();
     for _ in &words{cpu.step().unwrap();}
     let expected=if op=="%"{ac%divisor}else{ac/divisor};
     let expected_e=if k==0{initial_e}else if op=="%"{false}else{(ac>>(k-1))&1!=0};
     assert_eq!((cpu.ac,cpu.e),(expected,expected_e));
    }
   }
  }
 }
}
#[test]
fn unsigned_division_explicit_bounds_and_notation(){
 for (source,code) in [
  ("AC ← AC / 0","RTL_DIV_ZERO"),("AC ← AC % (2-2)","RTL_DIV_ZERO"),
  ("AC ← AC / -2","RTL_DIVISOR"),("AC ← AC % -32768","RTL_DIVISOR"),
  ("AC ← AC / 65536","RTL_DIVISOR"),("AC ← AC % 3","RTL_DIVISOR"),
  ("AC ← AC / 2 USING M[300]","RTL_RUNTIME_FORM"),
  ("AC ← AC / 2 + 3","RTL_RUNTIME_FORM"),
 ]{assert_eq!(translate_guided(source).unwrap_err().code,code,"{source}");}
 let result=translate_guided("AC ← AC ÷ (0x10 / 2)").unwrap();
 assert_eq!(execute(&result.lines,65535,1),(8191,1));
}

#[test]
fn guided_bitwise_masks_preserve_e_and_use_no_memory(){
 for (symbol,ascii) in [("∧","&"),("∨","|"),("⊕","^")]{
  for mask in [0u16,1,0x8000,0xaaaa,0x5555,0xffff,0x1234,0xf00f]{
   let source=format!("AC ← AC {symbol} 0x{mask:04X}");
   let r=translate_guided(&source).unwrap();
   let ascii_r=translate_guided(&format!("ac := ac {ascii} 0x{mask:04X}")).unwrap();
   assert_eq!(r,ascii_r);
   assert_eq!(r.guidance,Some("MANO_SEQUENCE_BITWISE_PRESERVES_E"));
   assert!(r.lines.len()<=49);
   assert!(r.lines.iter().all(|l|l.line==1&&matches!(l.assembly.as_str(),"CIR"|"CLE"|"CME")));
   assert!(translate_auto(&source).is_err());
   for ac in 0..=u16::MAX{
    for initial_e in [0,1]{
     let expected=match ascii{"&"=>ac&mask,"|"=>ac|mask,_=>ac^mask};
     assert_eq!(execute(&r.lines,ac,initial_e),(expected,initial_e),"{source}: {ac}, {initial_e}");
    }
   }
   // Cross-check actual encoding and CPU at independently selected inputs.
   use mano_core::{assembly::encode_listing,basic::Computer};
   let asm=r.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
   let words=encode_listing(&asm).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
   for ac in [0u16,1,0x8000,0xffff,0xa55a]{
    for e in [false,true]{
     let mut cpu=Computer::default();cpu.ac=ac;cpu.e=e;
     cpu.load_words(0x100,&words).unwrap();cpu.set_pc(0x100).unwrap();
     for _ in &words{cpu.step().unwrap();}
     let expected=match ascii{"&"=>ac&mask,"|"=>ac|mask,_=>ac^mask};
     assert_eq!((cpu.ac,cpu.e),(expected,e));
    }
   }
  }
 }
}
#[test]
fn all_mask_values_and_invalid_bitwise_forms(){
 for mask in 0..=u16::MAX{
  for op in ["&","|","^"]{
   let r=translate_guided(&format!("AC ← AC {op} 0x{mask:04X}")).unwrap();
   for (ac,e) in [(0u16,0),(0xffff,1),(0xa55a,1),(0x5aa5,0)]{
    let expected=match op{"&"=>ac&mask,"|"=>ac|mask,_=>ac^mask};
    assert_eq!(execute(&r.lines,ac,e),(expected,e));
   }
  }
 }
 let r=translate_guided("AC ← AC ⊕ (0x10 + 3)").unwrap();
 assert_eq!(execute(&r.lines,0x1234,1),(0x1234^19,1));
 for (source,code) in [
  ("AC ← AC & 65536","RTL_VALUE_RANGE"),
  ("AC ← AC | 2 + 3","RTL_RUNTIME_FORM"),
  ("AC ← AC ^ 3 USING M[300]","RTL_RUNTIME_FORM"),
 ]{assert_eq!(translate_guided(source).unwrap_err().code,code, "{source}");}
}


#[test]
fn runtime_guided_sequences_execute_on_the_basic_computer(){
 use mano_core::{assembly::encode_listing,basic::Computer};
 let cases=[
  ("AC ← AC + 12",12u16,1u16,None,"MANO_SEQUENCE_WRAP16","preserve"),
  ("AC ← AC - 12",0xfff4,1,None,"MANO_SEQUENCE_WRAP16","preserve"),
  ("AC ← AC × 4",0,4,None,"MANO_SEQUENCE_SHIFT_E","carry"),
  ("AC ← AC * 0x8000",0,0x8000,None,"MANO_SEQUENCE_SHIFT_E","carry"),
  ("AC ← AC + 12 USING M[F00]",12,1,Some(0x0f00u16),"MANO_SEQUENCE_SCRATCH_WRAP16","unchecked"),
  ("AC ← AC - 12 USING M[F00]",0xfff4,1,Some(0x0f00u16),"MANO_SEQUENCE_SCRATCH_WRAP16","unchecked"),
  ("AC ← AC * 3 USING M[F00]",0,3,Some(0x0f00u16),"MANO_SEQUENCE_SCRATCH_WRAP16","unchecked"),
  ("AC ← AC * 7 USING M[F00]",0,7,Some(0x0f00u16),"MANO_SEQUENCE_SCRATCH_WRAP16","unchecked"),
 ];
 let initial_values=[0u16,1,11,12,0x3fff,0x4000,0x7fff,0x8000,0xfff3,0xfff4,0xfffe,0xffff,0x5555,0xaaaa];
 for (source,delta,multiplier,scratch,guidance,effect) in cases{
  let translated=translate_guided(source).unwrap_or_else(|error|panic!("{source}: {error:?}"));
  assert_eq!(translated.guidance,Some(guidance),"{source}");
  let listing=translated.lines.iter().map(|line|line.assembly.as_str()).collect::<Vec<_>>().join("\n");
  let words=encode_listing(&listing).unwrap().into_iter().map(|word|word.word).collect::<Vec<_>>();
  assert!(!words.is_empty(),"{source}");
  assert!(words.len()<512,"test program unexpectedly overlaps the reserved scratch region");
  for initial_ac in initial_values{
   for initial_e in [false,true]{
    let mut cpu=Computer::default();
    cpu.ac=initial_ac;
    cpu.e=initial_e;
    if let Some(address)=scratch{cpu.memory[usize::from(address)]=0xa55a;}
    cpu.load_words(0x100,&words).unwrap();
    cpu.set_pc(0x100).unwrap();
    for _ in &words{cpu.step().unwrap();}
    let expected_wide=u32::from(initial_ac)*u32::from(multiplier)+u32::from(delta);
    assert_eq!(cpu.ac,expected_wide as u16,"{source}, AC={initial_ac:04X}, E={initial_e}");
    match effect{
     "preserve"=>assert_eq!(cpu.e,initial_e,"{source}, AC={initial_ac:04X}"),
     "carry"=>assert_eq!(cpu.e,(expected_wide>>16)&1!=0,"{source}, AC={initial_ac:04X}"),
     "unchecked"=>{},
     other=>panic!("unknown E effect {other}"),
    }
    if let Some(address)=scratch{
     assert_eq!(cpu.memory[usize::from(address)],initial_ac,"scratch word changed for {source}");
    }
   }
  }
 }
}

#[test]
fn guided_assignments_recognize_the_standard_arrow_aliases() {
    for arrow in ["\u{2190}", "\u{27f5}", "\u{21d0}", "\u{27f8}", "\u{2254}", "<-", "<=", ":="] {
        let standard = translate_auto(&format!("AC {arrow} 0")).expect(arrow);
        assert_eq!(standard[0].assembly, "CLA", "{arrow}");
        let assignment = format!("AC {arrow} 2");
        assert!(translate_auto(&assignment).is_err(), "{arrow}");
        let guided = translate_guided(&assignment).expect(arrow);
        assert_eq!(guided.guidance, Some("MANO_SEQUENCE_DATA_STATE_ONLY"), "{arrow}");
        assert_eq!(guided.lines.iter().map(|line| line.assembly.as_str()).collect::<Vec<_>>(),
                   ["CLA", "INC", "INC"], "{arrow}");
    }
    assert!(translate_guided("AC \u{21d2} 2").is_err(), "rightward arrow is not assignment syntax");
}

#[test]
fn guided_integer_literals_accept_persian_and_arabic_indic_digits(){
 for (source,want) in [
  ("AC ← ۱۲ + ٣",15u16),
  ("AC ← ۰x١F + ۰o۱٧ + ۰b۱۰۱",51),
  ("AC ← −۳۲۷۶۸",32768),
  ("AC ← ۶۵۵۳۵",65535),
 ]{
  let result=translate_guided(source).unwrap_or_else(|e|panic!("{source}: {e:?}"));
  assert!(result.guidance.is_some(),"{source}");
  for e in [0,1]{
   assert_eq!(execute(&result.lines,0xa55a,e).0,want,"{source}");
  }
  assert!(translate_auto(source).is_err(),"strict mode accepted {source}");
 }
 let result=translate_guided("AC ← AC + ۲").unwrap();
 assert_eq!(execute(&result.lines,0xffff,1),(1,1));
 let result=translate_guided("E ← ١").unwrap();
 assert_eq!(execute(&result.lines,0xa55a,0),(0xa55a,1));
}

#[test]
fn localized_integer_errors_keep_the_original_source_columns(){
 let source="# a classroom comment\r  AC ← ۱۰ ÷ ۰";
 let error=translate_guided(source).unwrap_err();
 assert_eq!((error.line,error.column,error.code),(2,11,"RTL_DIV_ZERO"));
 for (source,code) in [
  ("AC ← ۰b١٢","RTL_CONSTANT"),
  ("AC ← ۰o۸","RTL_CONSTANT"),
  ("AC ← ۰x","RTL_CONSTANT"),
  ("AC ← ۶۵۵۳۶","RTL_VALUE_RANGE"),
  ("AC ← −۳۲۷۶۹","RTL_VALUE_RANGE"),
  ("AC ← ۱ ۲","RTL_EXPR_SYNTAX"),
  ("AC ← ۱٬۲۳۴","RTL_EXPR_SYNTAX"),
  ("AC ← １","RTL_EXPR_SYNTAX"),
 ]{
  let error=translate_guided(source).unwrap_err();
  assert_eq!(error.code,code,"{source}: {error:?}");
 }
 for source in ["T۴: S ← ۰","AC ← M[۱۰۰]","AC ← ۰; S ← ۰","AC ← ۱\rAC ← ۲"]{
  assert!(translate_guided(source).is_err(),"{source}");
 }
}

#[test]
fn localized_integer_matrix_keeps_value_diagnostics_and_export_classification(){
 for source in ["AC ← ۰","E ← ٠","AC ← ۰x۰۰۰۰"]{
  let result=translate_guided(source).unwrap();
  assert_eq!(result.guidance,None,"{source}");
 }
 assert!(translate_guided("AC ← ۰ + ۰").unwrap().guidance.is_some());
 for i in 0..384u16{
  let factor=i%11+1;
  let subtract=i%31;
  let source=format!("AC ← (0x{i:X} + 0o{:o}) * {factor} - 0b{subtract:b}",i%15);
  let ascii=translate_guided(&source).unwrap();
  let want=(i+i%15)*factor;
  for zero in [0x0660,0x06f0]{
   let localized:String=source.chars().map(|c|if c.is_ascii_digit(){
    char::from_u32(zero+u32::from(c as u8-b'0')).unwrap()
   }else{c}).collect();
   let result=translate_guided(&localized).unwrap_or_else(|e|panic!("{localized}: {e:?}"));
   assert_eq!(result,ascii,"{localized}");
   assert_eq!(execute(&result.lines,0xace1,1).0,want.wrapping_sub(subtract),"{localized}");
  }
 }
}
