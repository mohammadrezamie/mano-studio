use mano_core::rtl::{translate_auto,translate_timed};

const FETCH: &str = "R′T₀: AR ← PC; R′T₁: IR ← M[AR], PC ← PC + 1; R′T₂: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)";
const CLE: &str = "I′ D₇ T₃ rB₁₀: E ← 0; I′ D₇ T₃ rB₁₀: SC ← 0";

#[test]
fn explicit_inline_clock_boundaries_match_multiline_traces_and_preserve_rows() {
    let source=format!("# copied lecture trace\r\n{FETCH}; {CLE} # comment ; not a clock\rT3: AC ← 0, SC ← 0; T3: AC ← AC + 1, SC ← 0\n");
    let timed=translate_timed(&source).unwrap();
    let auto=translate_auto(&source).unwrap();
    assert_eq!(timed.iter().map(|x|(x.line,x.assembly())).collect::<Vec<_>>(),vec![(2,"CLE".to_owned()),(3,"CLA".to_owned()),(3,"INC".to_owned())]);
    assert_eq!(auto.iter().map(|x|(x.line,x.assembly.as_str())).collect::<Vec<_>>(),vec![(2,"CLE"),(3,"CLA"),(3,"INC")]);
}

#[test]
fn inline_timing_preserves_order_and_requires_a_label_for_each_group() {
    for input in [
        "T3: AC ← 0; SC ← 0",
        "T3: AC ← 0, SC ← 0;",
        "T3: AC ← 0, SC ← 0;; T3: E ← 0, SC ← 0",
        "D2T5: AC ← DR, SC ← 0; D2T4: DR ← M[AR]",
        "D1T4: DR ← M[AR]; D0T5: AC ← AC + DR, E ← Cout, SC ← 0",
        "T3: AC ← 0, SC ← 0; T3: /* commentary */",
        "T3: AC ← 0, SC ← 0; RT3: E ← 0, SC ← 0",
    ] {
        assert!(translate_timed(input).is_err(),"{input}");
        assert!(translate_auto(input).is_err(),"{input}");
    }
    assert_eq!(translate_auto("AC ← 0; E ← 0").unwrap().len(),2);
}

#[test]
fn error_after_inline_boundary_reports_the_physical_unicode_column() {
    let row="I′D₇T₃: E ← 0, SC ← 0; T3: AC ← 💥, SC ← 0";
    let source=format!("# source\n{row}");
    let d=translate_auto(&source).unwrap_err();
    assert_eq!((d.code,d.line,d.column),("RTL_SYNTAX",2,row.chars().position(|c|c=='💥').unwrap()+1));
}

#[test]
fn semantic_errors_select_the_offending_inline_group_not_a_valid_prefix() {
    // All columns are one-based Unicode scalar positions on the physical row.
    // Composed ASCII or Unicode spelling must lead the editor to the same group.
    for (row, group, code) in [
        ("I′D₇T₃: E ← 0, SC ← 0; T3: AC ← 0", "T3: AC", "RTL_INCOMPLETE"),
        ("I′D₇T₃: E ← 0, SC ← 0; T4: AC ← 0, SC ← 0", "T4: AC", "RTL_STEP_TIMING"),
        ("I′D₇T₃: E ← 0, SC ← 0; D6T3: AC ← 0, SC ← 0", "D6T3", "RTL_DECODER_MISMATCH"),
        ("D1T4: DR ← M[AR]; D1T5: AC ← AC + DR, SC ← 0", "D1T5", "RTL_MISSING_CARRY"),
        ("D2T4: DR ← M[AR]; D2T3: AC ← DR, SC ← 0", "D2T3", "RTL_TIMING_ORDER"),
        ("I′D₇T₃: E ← 0, SC ← 0; T3: AC ← 1, SC ← 0", "T3: AC", "RTL_TIMED_NO_EQUIVALENT"),
        ("D2T4: DR ← M[AR];     AC ← DR", "AC ← DR", "RTL_TIMING"),
        ("T3: E ← 0;     T3: AC ← 0, E ← 0, S ← 0, SC ← 0", "T3: AC", "RTL_TRANSFER_LIMIT"),
    ] {
        let start = row.find(group).unwrap();
        let col = row[..start].chars().count() + 1;
        let source = format!("# lecture\r\n{row} # annotation");
        let timed = translate_timed(&source).unwrap_err();
        let auto = translate_auto(&source).unwrap_err();
        for d in [timed, auto] {
            assert_eq!((d.code, d.line, d.column), (code, 2, col), "{row}");
        }
    }
}
