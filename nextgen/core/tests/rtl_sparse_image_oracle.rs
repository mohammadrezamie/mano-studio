use mano_core::{assembly::assemble_program,rtl::{assembly_to_program_rtl,rtl_program_to_assembly}};
fn index(blob:&mano_core::assembly::Program)->Vec<(u16,u16)>{
    blob.words.iter().map(|w|(w.address,w.word)).collect()
}
const MEM:[&str;7]=["AND","ADD","LDA","STA","BUN","BSA","ISZ"];
const FIXED:[(&str,u16);18]=[
 ("CLA",0x7800),("CLE",0x7400),("CMA",0x7200),("CME",0x7100),("CIR",0x7080),("CIL",0x7040),
 ("INC",0x7020),("SPA",0x7010),("SNA",0x7008),("SZA",0x7004),("SZE",0x7002),("HLT",0x7001),
 ("INP",0xf800),("OUT",0xf400),("SKI",0xf200),("SKO",0xf100),("ION",0xf080),("IOF",0xf040)
];
#[test]
fn sparse_program_transport_uses_literal_machine_image_as_oracle(){
 let mut words=0usize;
 let mut invalid=0usize;
 for seed in 0u16..384{
  let shift=seed.wrapping_mul(127)&0xfff;
  let kind=seed as usize%3;
  let eol=["\n","\r\n","\r"][kind];
  let mut expected=Vec::new();
  let mut asm=Vec::new();
  let mut data=0;
  let mut entry=None;
  for row in 0u16..(32+seed%33){
   let a=shift.wrapping_add(row.wrapping_mul(1339))&0xfff;
   let target=shift.wrapping_add(row.wrapping_mul(631))&0xfff;
   let mode=(usize::from(seed)+usize::from(row))%37;
   asm.push(format!("ORG {a:03X} # موقعیت"));
   let (body,word,is_data)=match (row,mode){
    (0,_)|(_,34..=36)=>{let raw=[0x7800,0x0000,0xffff][usize::from(row)%3];(format!("HEX {raw:04X}"),raw,true)},
    (_,0..=13)=>{let op=mode/2;let indirect=(mode%2) as u16;
       (format!("{} {}0x{target:03X}",MEM[op],if indirect==1{"I "}else{""}),((op as u16)<<12)|(indirect<<15)|target,false)},
    (_,14..=31)=>{let (n,w)=FIXED[mode-14];(n.to_string(),w,false)},
    _ if mode==32=>(String::from("DEC -1"),0xffff,true),
    _=>(String::from("DEC -32768"),0x8000,true)
   };
   asm.push(format!("S{row}, {body} // expected row"));
   expected.push((a,word));
   if is_data{data+=1;}else{entry.get_or_insert(a);}
  }
  asm.push("END".into());
  let entry=entry.unwrap();
  let source=format!("\u{feff}{}",asm.join(eol));
  let p=assemble_program(&source).unwrap();
  assert_eq!(p.entry,entry);
  assert_eq!(index(&p),expected);
  let emitted=assembly_to_program_rtl(&source).unwrap();
  assert_eq!((emitted.entry,emitted.words,emitted.data_words),(entry,expected.len(),data));
  let transported=format!("\u{feff}{}",emitted.rtl.replace('\n',eol));
  let round=rtl_program_to_assembly(&transported).unwrap();
  assert_eq!((round.entry,round.words,round.data_words),(entry,expected.len(),data));
  let rebuilt=assemble_program(&round.assembly).unwrap();
  assert_eq!(index(&rebuilt),expected);
  assert_eq!(rebuilt.entry,entry);
  let wrong_entry=transported.replacen(&format!("ENTRY {entry:03X}"),&format!("ENTRY {:03X}",entry^1),1);
  assert_eq!(rtl_program_to_assembly(&wrong_entry).unwrap_err().code,"RTL_PROGRAM_ENTRY");
  invalid+=1;
  let last=transported.replacen("END-PROGRAM","END-PROGRAM\u{205f}unexpected",1);
  let e=rtl_program_to_assembly(&last).unwrap_err();
  assert_eq!((e.code,e.column),("RTL_PROGRAM_METADATA",13));
  invalid+=1;
  words+=expected.len();
 }
 println!("384 valid independently generated sparse programs; {words} literal address/word pairs; {invalid} invalid controls");
}
