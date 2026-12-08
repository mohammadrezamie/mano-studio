//! Persian keyboard punctuation preserves the sequential/parallel boundary.
use mano_core::rtl::{translate_auto,translate_guided,translate_shorthand,translate_timed,translate_untimed};

#[test]
fn persian_separators_preserve_instruction_words_and_physical_lines(){
    for semi in [";","؛"]{
        for comma in [",","،"]{
            let compact=format!("# classroom copy\r\nAC ← 0{semi} M[2A0] ← 1 + M[2A0]{comma} IF M[2A0] = 0 THEN (PC ← 1 + PC)");
            let expect=vec![(2,"CLA".to_owned()),(2,"ISZ 2A0".to_owned())];
            assert_eq!(translate_shorthand(&compact).unwrap().iter().map(|x|(x.line,x.assembly())).collect::<Vec<_>>(),expect);
            assert_eq!(translate_untimed(&compact).unwrap().iter().map(|x|(x.line,x.assembly.clone())).collect::<Vec<_>>(),expect);
            assert_eq!(translate_auto(&compact).unwrap().iter().map(|x|(x.line,x.assembly.clone())).collect::<Vec<_>>(),expect);
            let guided=translate_guided(&compact).unwrap();
            assert!(guided.guidance.is_none());
            assert_eq!(guided.lines.iter().map(|x|(x.line,x.assembly.clone())).collect::<Vec<_>>(),expect);
            let trace=format!("D۲T۴: DR ← M[AR]{semi} D۲T۵: AC ← DR{comma} SC ← 0");
            assert_eq!(translate_timed(&trace).unwrap()[0].assembly(),"LDA X");
            assert_eq!(translate_auto(&trace).unwrap()[0].assembly,"LDA X");
            let addressed=format!("#@mano-word 2FFF\r{trace}");
            assert_eq!(translate_auto(&addressed).unwrap()[0].assembly,"LDA FFF");
        }
    }
}

#[test]
fn localized_separators_do_not_relax_validation_or_shift_diagnostics(){
    for source in [
        "AC ← 0، E ← 0",
        "M[2A0] ← M[2A0] + 1؛ IF M[2A0] = 0 THEN PC ← PC + 1",
        "AC ← 0؛؛ E ← 0",
        "T3: E ← 0،، SC ← 0",
        "T3: E ← 0؛ SC ← 0",
        "T3: IF (E = 0، AC = 0) THEN PC ← PC + 1، SC ← 0",
        "AC ← M[۱۰۰]؛ E ← 0",
        "AC ← 3+4؛ E ← 0",
        "# classroom copy\r\nD۲T۴: DR ← M[AR]؛ D۲T۵: AC ← 💥، SC ← 0",
    ]{
        let ascii=source.replace('؛',";").replace('،',",");
        let a=translate_auto(source).unwrap_err();
        let b=translate_auto(&ascii).unwrap_err();
        assert_eq!((a.code,a.line,a.column),(b.code,b.line,b.column),"{source}");
        assert!(translate_guided(source).is_err(),"{source}");
    }
    let source="D7I'T3: E ← 0， SC ← 0";
    assert!(translate_timed(source).is_err());
}
