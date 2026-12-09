//! Malformed delimiters must produce source diagnostics, never parser panics.
use mano_core::rtl::{translate_auto,translate_timed,translate_untimed};

#[test]
fn timed_unmatched_and_mismatched_delimiters_fail_closed(){
    let cases=[
        "T3: ) AC ← 0, SC ← 0",
        "T3: AC) ← 0, SC ← 0",
        "T3: AC ← 0), SC ← 0",
        "T3: AC] ← 0, SC ← 0",
        "T3: AC ← 0], SC ← 0",
        "T3: AC ← [0), SC ← 0",
        "T3: AC ← (0], SC ← 0",
        "T3: M[AR) ← AC, SC ← 0",
        // Delimiters cannot be balanced across parallel transfer boundaries.
        "T3: AC ← (0, SC ← 0)",
    ];
    for source in cases{
        let strict=translate_timed(source).expect_err(source);
        assert_eq!(strict.code,"RTL_SYNTAX","{source}: {strict:?}");
        let automatic=translate_auto(source).expect_err(source);
        assert_eq!(automatic.code,"RTL_SYNTAX","{source}: {automatic:?}");
    }
}

#[test]
fn untimed_unmatched_and_mismatched_delimiters_fail_closed(){
    let cases=[
        "AC) ← 0",
        "AC ← 0)",
        "AC] ← 0",
        "AC ← 0]",
        "AC ← [0)",
        "AC ← (0]",
        "AC ← (0",
        "M[200]] ← AC",
        "M[200) ← AC",
    ];
    for source in cases{
        let strict=translate_untimed(source).expect_err(source);
        assert_eq!(strict.code,"RTL_SYNTAX","{source}: {strict:?}");
        let automatic=translate_auto(source).expect_err(source);
        assert_eq!(automatic.code,"RTL_SYNTAX","{source}: {automatic:?}");
    }
}

#[test]
fn delimiter_diagnostics_keep_physical_line_and_unicode_columns(){
    let timed="T0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\nT2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\nD2T4: DR ← M[AR]\nD2T5: AC ← 0)";
    let error=translate_timed(timed).unwrap_err();
    assert_eq!((error.line,error.column,error.code),(5,13,"RTL_SYNTAX"));

    let untimed="\n\tAC) ← 0";
    let error=translate_untimed(untimed).unwrap_err();
    assert_eq!((error.line,error.column,error.code),(2,4,"RTL_SYNTAX"));
}

#[test]
fn balanced_memory_and_register_delimiters_remain_supported(){
    let source=concat!(
        "T0: AR ← PC\n",
        "T1: IR ← M(AR), PC ← PC + 1\n",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\n",
        "D2T4: DR ← M(AR)\n",
        "D2T5: AC ← DR, SC ← 0"
    );
    assert_eq!(translate_timed(source).unwrap()[0].assembly(),"LDA X");
}

#[test]
fn parenthesized_skip_conditions_normalize_without_crossing_transfers() {
    use mano_core::rtl::translate_shorthand;
    for (source,mnemonic) in [
        ("IF (E = 0) THEN PC ← PC + 1","SZE"),
        ("IF (AC(15) = 1) THEN PC ← PC + 1","SNA"),
        ("M[100] ← M[100] + 1, IF (M[100] = 0) THEN PC ← PC + 1","ISZ 100"),
    ]{
        assert_eq!(translate_shorthand(source).unwrap()[0].assembly(),mnemonic);
    }
    for source in [
        "IF (E = 0, AC = 0) THEN PC ← PC + 1",
        "IF () THEN PC ← PC + 1",
        "IF ((E = 0)) THEN PC ← PC + 1",
    ]{
        assert!(translate_shorthand(source).is_err(),"{source}");
    }
    let text=format!("# Invalid condition\n{}E = 0{} THEN PC ← PC + 1",
        "IF (".repeat(1024),")".repeat(1024));
    let error=translate_auto(&text).unwrap_err();
    assert_eq!((error.line,error.column,error.code),(2,1,"RTL_UNTIMED_NO_EQUIVALENT"));
}

#[test]
fn explicit_shorthand_points_to_the_same_delimiter_as_auto() {
    use mano_core::rtl::translate_shorthand;
    for (group,marker) in [
        ("AC ← M[123)", ')'),
        ("AC ← M[123", '['),
        ("AC ← M(DEC(۲۶)]", ']'),
        ("AC ← 0)", ')'),
        ("AC ← (0, SC ← 0)", '('),
    ] {
        let row=format!("\tAC ← 0 ؛ {group}");
        let column=row.chars().enumerate().filter_map(|(i,c)|(c==marker).then_some(i+1)).last().unwrap();
        let source=format!("# classroom sample\r\n{row}");
        let shorthand=translate_shorthand(&source).expect_err(&source);
        let automatic=translate_auto(&source).expect_err(&source);
        assert_eq!((shorthand.code,shorthand.line,shorthand.column),("RTL_SYNTAX",2,column),"{source}");
        assert_eq!((automatic.code,automatic.line,automatic.column),("RTL_SYNTAX",2,column),"{source}");
    }

    let good="AC ← M(DEC(۲۶)) ؛ IF (E = 0) THEN PC ← PC + 1";
    assert_eq!(translate_shorthand(good).unwrap().iter().map(|x|x.assembly()).collect::<Vec<_>>(),["LDA 01A","SZE"]);
}
