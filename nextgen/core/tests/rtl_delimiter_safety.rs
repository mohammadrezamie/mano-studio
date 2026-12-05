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
