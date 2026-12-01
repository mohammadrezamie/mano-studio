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
 for source in ["DR ← AC","AC ← 3","T3: AC ← 1, SC ← 0","AC ← 1\nHLT","AC ← 1, E ← 0"]{assert!(translate_guided(source).is_err());}
}
