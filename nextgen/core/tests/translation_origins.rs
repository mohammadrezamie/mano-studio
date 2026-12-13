use mano_core::rtl::{assembly_to_program_rtl,rtl_program_to_assembly};
#[test]
fn full_program_origin_ranges_skip_data_org_end_and_inherited_notes(){
 let asm="# Round-trip notice: the original memory layout is not reproduced.\nORG 100\nLDA A\nHLT\nORG 200\nA, DEC 5\nEND";
 let rt=assembly_to_program_rtl(asm).unwrap();
 let rows=rt.rtl.lines().collect::<Vec<_>>();
 assert_eq!(rt.lines,vec![3,4]);assert_eq!(rt.origins.len(),2);
 let a=rt.origins[0];let b=rt.origins[1];
 assert_eq!(a.0,3);assert_eq!(b.0,4);
 assert_eq!(rows[a.1-1],"WORD 100 2200");assert_eq!(rows[b.1-1],"WORD 101 7001");
 assert!(rows[a.2-1].contains("AC"));assert!(rows[b.2-1].contains("S"));
 assert_eq!(rows[a.2],"");assert!(rows[b.2..].contains(&"DATA 200 0005"));
 let rebuilt=rtl_program_to_assembly(&rt.rtl).unwrap();
 let emitted=rebuilt.assembly.lines().collect::<Vec<_>>();
 assert_eq!(rebuilt.origins,vec![(a.1,2,2),(b.1,3,3)]);
 assert_eq!(emitted[1],"LDA 200");assert_eq!(emitted[2],"HLT");
 assert_eq!(emitted[3],"ORG 200");assert_eq!(emitted[4],"HEX 0005");assert_eq!(emitted[5],"END");
}
