use mano_core::rtl::{translate_auto, translate_timed};

const FETCH: &str = "R′T₀: AR ← PC\nr'T1: IR ← M[AR], PC ← PC + 1\nR’ T 2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)";
const CLE: &str = "I′ D₇ T₃ rB₁₀: E ← 0, SC ← 0";
const LDA: &str = "D₇′ I T₃: AR ← M[AR]\nD2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0";

#[test]
fn normal_cycle_qualified_fetch_emits_only_the_execution_instructions() {
    let source = format!("# Normal-cycle trace\n{FETCH}\n{CLE}\n{FETCH}\n{LDA}");
    let expected = vec![(5,"CLE".to_owned()),(10,"LDA I X".to_owned())];
    let auto = translate_auto(&source).unwrap().into_iter().map(|i|(i.line,i.assembly)).collect::<Vec<_>>();
    let timed = translate_timed(&source).unwrap().iter().map(|i|(i.line,i.assembly())).collect::<Vec<_>>();
    assert_eq!(auto,expected);
    assert_eq!(timed,expected);
}

#[test]
fn qualified_fetch_can_use_the_supported_decoder_shorthand_and_split_rows() {
    let source=format!("R′T₀: AR ← PC\nR′T₁: PC ← PC + 1\nR′T₁: IR ← M[AR]\nR′T₂: Decode IR\nR′T₂: AR ← IR(0-11), I ← IR(15)\n{CLE}");
    let result=translate_auto(&source).unwrap();
    assert_eq!((result[0].line,result[0].assembly.as_str()),(6,"CLE"));
}

#[test]
fn interrupt_cycles_wrong_qualifiers_and_partial_fetches_cannot_emit_assembly() {
    for (input,code) in [
        (format!("RT0: AR ← 0, TR ← PC\nRT1: M[AR] ← TR, PC ← 0\nRT2: PC ← PC+1, IEN ← 0, R ← 0, SC ← 0"),"RTL_INTERRUPT_CYCLE"),
        (format!("{FETCH}\nR′T3: E ← 0, SC ← 0"),"RTL_CONTROL"),
        (format!("R′T0: AC ← AC + M[100]"),"RTL_INCOMPLETE"),
        (format!("{FETCH}"),"RTL_FETCH_NO_EXECUTION"),
        (format!("{}\n{CLE}",FETCH.replace("r'T1","T1")),"RTL_FETCH"),
        (format!("{}\n{CLE}",FETCH.replace("AR ← PC","AR ← 0")),"RTL_FETCH"),
    ] {
        for error in [translate_auto(&input).unwrap_err(),translate_timed(&input).unwrap_err()] {
            assert_eq!(error.code,code,"{input:?}");
        }
    }
}

#[test]
fn fetch_diagnostics_point_to_the_first_inconsistent_actual_step() {
    const FETCH_0: &str = "R′T₀: AR ← PC";
    const FETCH_1: &str = "R′T₁: IR ← M[AR], PC ← PC + 1";
    const FETCH_2: &str = "R′T₂: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)";
    const EXEC: &str = "I′D₇T₃: E ← 0, SC ← 0";
    for (first,second,third,bad) in [
        ("R′T₀: AR ← AC", FETCH_1, FETCH_2, 0usize),
        (FETCH_0, "R′T₁: IR ← M[AR], PC ← PC + 2", FETCH_2, 1),
        (FETCH_0, "T₁: IR ← M[AR], PC ← PC + 1", FETCH_2, 1),
        (FETCH_0, FETCH_1, "R′T₂: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(14)", 2),
        (FETCH_0, FETCH_1, "D2T₂: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)", 2),
        // An execution step appears where canonical T2 is still required.
        (FETCH_0, FETCH_1, "T3: AR ← IR(0-11)", 2),
    ] {
        let sections=[first,second,third,EXEC];
        let last=if third.starts_with("T3:"){3}else{4};
        let row=sections[..last].join(";  ");
        let offset=sections[..bad].iter().map(|s|s.chars().count()+3).sum::<usize>();
        let inline=format!("# classroom\r\n{row}");
        let multiline=format!("# classroom\r\n{}",sections[..last].join("\r\n"));
        // Ensure every input reaches capped recognition after a reset.
        let (inline,multiline)=if last==3{
            (format!("{inline}, SC ← 0"),format!("{multiline}, SC ← 0"))
        }else{(inline,multiline)};
        for (text,line,column) in [(inline,2,offset+1),(multiline,bad+2,1)]{
            for d in [
                mano_core::rtl::translate_timed(&text).unwrap_err(),
                mano_core::rtl::translate_auto(&text).unwrap_err(),
            ]{
                assert_eq!((d.code,d.line,d.column),("RTL_FETCH",line,column),"{text}");
            }
        }
    }
}
