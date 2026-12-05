use mano_core::rtl::{translate_auto,translate_untimed,translate_timed};
fn asm(source:&str)->String{translate_auto(source).unwrap().iter().map(|i|i.assembly.as_str()).collect::<Vec<_>>().join("\n")}
#[test]
fn untimed_full_literal_textbook_fixture(){
    let source=include_str!("../../../examples/textbook_decoder_qualified.rtl");
    let expected=include_str!("../../../examples/textbook_decoder_qualified.asm").lines().collect::<Vec<_>>().join("\n");
    let unlabeled=source.lines().filter_map(|line|line.split_once(':').map(|(_,body)|body.trim())).collect::<Vec<_>>().join("\n");
    assert_eq!(asm(&unlabeled),expected);
    let no_reset=unlabeled.replace(", SC ← 0","");
    assert_eq!(asm(&no_reset),expected);
    assert_eq!(asm(&format!("\u{feff}{}",no_reset.to_ascii_lowercase().replace("←","<-").replace("∧","&").replace("\n","\r\n"))),expected);
}
#[test]
fn real_reported_fragments_and_mixed_untimed_shorthand(){
    for (input,expected) in [
        ("DR ← M[AR]\nAC ← DR","LDA X"),
        ("DR ← M[AR]\nSC ← 0, AC ← DR","LDA X"),
        ("DR <- M[AR]\nAC <- AC + DR, E <- Cout","ADD X"),
        ("DR ← M[AR]\nAC ← AC ∧ DR","AND X"),
        ("M[AR] ← AC","STA X"),
        ("IF I = 1 THEN AR ← M[AR]\nDR ← M[AR]\nAC ← DR","LDA I X"),
        ("AC ← M[100]\nDR ← M[AR]\nAC ← DR\nAC ← 0\nS ← 0","LDA 100\nLDA X\nCLA\nHLT"),
        ("E:AC ← CIR(E:AC)\nOUTR ← AC[7:0], FGO ← 0","CIR\nOUT"),
        ("DR := M[AR]\nAC := DR","LDA X"),
        ("D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0","LDA X"),
        ("T3: AC ← 0, SC ← 0\nT3: AC ← AC + 1, SC ← 0","CLA\nINC"),
        ("D3T4: M[AR] ← AC, SC ← 0\nD3T4: M[AR] ← AC, SC ← 0","STA X\nSTA X"),
    ]{assert_eq!(asm(input),expected,"{input}");}
}
#[test]
fn literal_shorthand_32_forms_auto(){
    let source=include_str!("fixtures/rtl-shorthand.tsv");
    let rows=source.lines().map(|r|r.split_once('\t').unwrap()).collect::<Vec<_>>();
    assert_eq!(asm(&rows.iter().map(|r|r.0).collect::<Vec<_>>().join("\n")),rows.iter().map(|r|r.1).collect::<Vec<_>>().join("\n"));
}
#[test]
fn rejects_partial_invalid_and_mixed_timing_without_output(){
    for source in [
        "DR ← AC", "DR ← M[AR]", "DR ← M[AR]\nAC ← AC + DR",
        "AR ← PC\nAC ← 0", "AR ← M[AR]\nDR ← M[AR]\nAC ← DR",
        "AC ← 0, E ← 0","DR ← M[AR]\nAC ← DR, E ← 0",
        "DR ← M[AR]\nAC ← DR, SC ← 0, SC ← 0",
        "AC ← 0\nDR ← AC\nS ← 0","T4: DR ← M[AR]\nAC ← DR, SC ← 0",
        "D9T4: M[AR] ← AC, SC ← 0","T99: AC ← 0, SC ← 0",
        "D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, SC ← 0",
        "T3: SC ← 0\nT4: AC ← 0", "T3: SC ← 0",
        "IF I = 1 THEN AR ← M[AR]\nAC ← 0"
    ]{assert!(translate_auto(source).is_err(),"unexpected acceptance: {source}");}
    // Same qualified clock denotes simultaneous transfers, regardless of textual order.
    assert_eq!(asm("T3: SC ← 0\nT3: AC ← 0"),"CLA");
    assert_eq!(asm("T3: SC ← 0\nT3: AC ← 0\nT3: E ← 0, SC ← 0"),"CLA\nCLE");
    assert_eq!(translate_untimed("AC ← 0\nDR ← AC").unwrap_err().line,2);
    assert!(translate_timed("D2T4: DR ← M[AR]\nD2T5: AC ← DR").is_err());
}
