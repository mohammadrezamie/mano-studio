//! Independent all-values oracle for sign-extending guided ASR.
use mano_core::{assembly::encode_listing,basic::Computer,rtl::{translate_auto,translate_guided,assembly_to_rtl,ReverseMode}};

#[test]
fn signed_asr_all_values_counts_and_initial_carries(){
 let mut cases=0usize;
 for count in 0..=16u32{
  let source=format!("AC ← AC ASR {count}");
  assert!(translate_auto(&source).is_err());
  let result=translate_guided(&source).unwrap();
  assert_eq!(result.guidance,Some(if count==0{"MANO_SEQUENCE_WRAP16"}else{"MANO_SEQUENCE_ARITHMETIC_SHIFT_E"}));
  let listing=result.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
  let words=encode_listing(&listing).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
  let expected_words=if count==0{vec![0x7200,0x7200]}else{(0..count).flat_map(|_|[0x7400,0x7010,0x7100,0x7080]).collect()};
  assert_eq!(words,expected_words);
  assert!(result.lines.iter().all(|l|l.line==1));
  for ac in 0..=u16::MAX{
   for initial_e in [0u32,1]{
    // Independent encoded-word interpreter, including the actual conditional skip.
    let mut ring=(initial_e<<16)|u32::from(ac);
    let mut pc=0;
    while pc<words.len(){
     let word=words[pc];pc+=1;
     match word{
      0x7400=>ring&=0xffff,
      0x7200=>ring^=0xffff,
      0x7010=>if ring&0x8000==0{pc+=1;},
      0x7100=>ring^=0x10000,
      0x7080=>ring=(ring>>1)|((ring&1)<<16),
      _=>panic!("Unexpected synthesized word {word:04X}"),
     }
    }
    assert_eq!(pc,words.len());
    let expected=(i32::from(ac as i16)>>count) as u16;
    let carry=if count==0{initial_e}else{u32::from(ac>>(count-1))&1};
    assert_eq!(ring,(carry<<16)|u32::from(expected),"{source}: {ac:04X}, {initial_e}");
    cases+=1;
   }
  }
  for ac in [0u16,1,0x7fff,0x8000,0x8001,0xffff]{
   for e in [false,true]{
    let mut cpu=Computer::default();cpu.ac=ac;cpu.e=e;
    cpu.load_words(0x100,&words).unwrap();cpu.set_pc(0x100).unwrap();
    let executed=if count==0{2}else{count*if ac&0x8000==0{3}else{4}};
    for _ in 0..executed{cpu.step().unwrap();}
    assert_eq!(cpu.pc(),0x100+words.len() as u16);
    assert_eq!(cpu.ac,(i32::from(ac as i16)>>count) as u16);
    assert_eq!(cpu.e,if count==0{e}else{(ac>>(count-1))&1!=0});
   }
  }
 }
 assert_eq!(cases,2_228_224);
}

#[test]
fn signed_shift_requires_explicit_form_and_reports_exact_count_location(){
 for source in ["ac := ac asr (2 + 3)","AC <- AC ASR 0b101","AC ← AC ASR ۵","AC ← AC ASR 0x5"]{
  let r=translate_guided(source).unwrap();assert_eq!(r.lines.len(),20);
  assert!(r.lines.chunks_exact(4).all(|p|p[0].assembly=="CLE"&&p[1].assembly=="SPA"&&p[2].assembly=="CME"&&p[3].assembly=="CIR"));
 }
 for (source,token) in [("AC ← AC ASR 17","17"),("  AC ← AC asr −1","−1"),("AC := AC ASR   ۱۷","۱۷")]{
  let e=translate_guided(source).unwrap_err();let at=source.find(token).unwrap();
  assert_eq!((e.code,e.line,e.column),("RTL_SHIFT_COUNT",1,source[..at].chars().count()+1));
 }
 for source in ["AC ← AC ASR","AC ← ACASR 1","AC ← AC ASR1","AC ← AC ASR 1 + 2","AC ← AC ASR DR","AC ← AC ASR 1 USING M[300]","E ← AC ASR 1","T3: AC ← AC ASR 1, SC ← 0","AC ← AC ASR 1\nS ← 0","AC ← AC >>> 1"]{
  assert!(translate_guided(source).is_err(),"{source}");
 }
}

#[test]
fn signed_sequence_annotation_survives_reverse_translation(){
 for subtitle in ["Guided sequence; not a single Mano instruction","توالی راهنما؛ خارج از دستور مستقل مانو"]{
  let asm=format!("# Mano Studio\n# {subtitle}\n# MANO_SEQUENCE_ARITHMETIC_SHIFT_E\nCLE\nSPA\nCME\nCIR\n");
  let rendered=assembly_to_rtl(&asm,ReverseMode::Addressed).unwrap();
  assert!(rendered.rtl.contains("# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation."));
  let rebuilt=translate_auto(&rendered.rtl).unwrap().iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
  assert_eq!(rebuilt,"CLE\nSPA\nCME\nCIR");
 }
}
