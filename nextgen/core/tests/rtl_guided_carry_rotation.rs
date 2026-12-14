//! Independent all-states oracle for explicit 17-bit carry rotations.
use mano_core::{assembly::encode_listing,basic::Computer,rtl::{translate_auto,translate_guided,assembly_to_rtl,ReverseMode}};

#[test]
fn every_ring_state_direction_and_count(){
 let mut cases=0usize;
 for (keyword,left,op) in [("RCL",true,0x7040u16),("RCR",false,0x7080u16)]{
  for count in 0..=17u32{
   let source=format!("AC ← AC {keyword} {count}");
   assert!(translate_auto(&source).is_err());
   let result=translate_guided(&source).unwrap();
   assert_eq!(result.guidance,Some(if count==0{"MANO_SEQUENCE_WRAP16"}else{"MANO_SEQUENCE_ROTATE_E_AC"}));
   assert!(result.lines.iter().all(|l|l.line==1));
   let listing=result.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
   let words=encode_listing(&listing).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
   assert_eq!(words,if count==0{vec![0x7200,0x7200]}else{vec![op;count as usize]});
   let k=if left{count%17}else{(17-count%17)%17};
   for ring in 0..131072u32{
    let mut actual=ring;
    for &word in &words{
     actual=match word{
      0x7200=>actual^65535,
      0x7040=>((actual<<1)&131071)|(actual>>16),
      0x7080=>(actual>>1)|((actual&1)<<16),
      _=>panic!("Unexpected instruction {word:04X}"),
     };
    }
    let expected=((u64::from(ring)*2u64.pow(k))%131072) as u32+ring/2u32.pow(17-k);
    assert_eq!(actual,expected,"{source}: {ring:05X}");
    cases+=1;
   }
   for ac in [0u16,1,0x7fff,0x8000,0x8001,0xffff]{
    for e in [false,true]{
     let mut cpu=Computer::default();cpu.ac=ac;cpu.e=e;
     cpu.load_words(0x100,&words).unwrap();cpu.set_pc(0x100).unwrap();
     for _ in &words{cpu.step().unwrap();}
     let ring=(u32::from(e)<<16)|u32::from(ac);
     let expected=((u64::from(ring)*2u64.pow(k))%131072) as u32+ring/2u32.pow(17-k);
     assert_eq!((u32::from(cpu.e)<<16)|u32::from(cpu.ac),expected);
     assert_eq!(cpu.pc(),0x100+words.len() as u16);
    }
   }
  }
 }
 assert_eq!(cases,4_718_592);
}

#[test]
fn explicit_rotation_syntax_and_diagnostics(){
 for source in ["ac := ac rcl (2 + 3)","AC <- AC RCR 0b101","AC ← AC RCL ۵","AC ← AC RCR 0x5"]{
  let r=translate_guided(source).unwrap();assert_eq!(r.lines.len(),5);
 }
 for (source,token) in [("AC ← AC RCL 18","18"),("  AC ← AC rcr −1","−1"),("AC := AC RCR   ۱۸","۱۸")]{
  let e=translate_guided(source).unwrap_err();let at=source.find(token).unwrap();
  assert_eq!((e.code,e.line,e.column),("RTL_ROTATE_COUNT",1,source[..at].chars().count()+1));
 }
 for source in ["AC ← AC RCL","AC ← ACRCL 1","AC ← AC RCR1","AC ← AC RCR 1 + 2","AC ← AC RCL DR","AC ← AC RCL 1 USING M[300]","E ← AC RCL 1","T3: AC ← AC RCR 1, SC ← 0","AC ← AC RCL 1\nS ← 0","AC ← AC << 17","AC ← AC ASR 17"]{
  assert!(translate_guided(source).is_err(),"{source}");
 }
}

#[test]
fn rotation_annotation_survives_reverse_translation(){
 for subtitle in ["Guided sequence; not a single Mano instruction","توالی راهنما؛ خارج از دستور مستقل مانو"]{
  let asm=format!("# Mano Studio\n# {subtitle}\n# MANO_SEQUENCE_ROTATE_E_AC\nCIL\nCIL\nCIR\n");
  let rendered=assembly_to_rtl(&asm,ReverseMode::Addressed).unwrap();
  assert!(rendered.rtl.contains("# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation."));
  let rebuilt=translate_auto(&rendered.rtl).unwrap().iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
  assert_eq!(rebuilt,"CIL\nCIL\nCIR");
 }
}
