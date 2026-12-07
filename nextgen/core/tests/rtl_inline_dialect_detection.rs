use mano_core::rtl::{translate_auto, translate_guided, translate_timed, translate_untimed};

#[test]
fn a_timing_label_after_a_semicolon_still_selects_the_timed_dialect() {
    let timed = "D۷ I′ T۳ rB۱۰: E ← 0, SC ← 0";
    for untimed in ["AC := 0", "E:AC ← CIR(E:AC)", "AC ← M[0A1]"] {
        for separator in [";\u{2003}", "\n", "\r\n", "\r"] {
            let source = format!("\u{feff}# heading\r\n\u{2003} {untimed}{separator}{timed}");
            let expected = translate_timed(&source).unwrap_err();
            assert_eq!((expected.code, expected.line, expected.column), ("RTL_TIMING", 2, 3));
            assert_eq!(translate_auto(&source).unwrap_err(), expected, "{source:?}");
            assert_eq!(translate_guided(&source).unwrap_err(), expected, "{source:?}");
        }
    }
}

#[test]
fn assignment_rotate_slice_and_comments_do_not_become_timing_labels() {
    let source = concat!(
        "AC := 0; E:AC ← CIR(E:AC) # ignored ; T3: E ← 0, SC ← 0\r",
        "E ← 0; AC := 0 // ignored ; D7 I′ T3: S ← 0, SC ← 0"
    );
    let expected = ["CLA", "CIR", "CLE", "CLA"];
    for actual in [translate_untimed(source).unwrap(), translate_auto(source).unwrap()] {
        assert_eq!(actual.iter().map(|line| line.assembly.as_str()).collect::<Vec<_>>(), expected);
    }
    let fetch_with_ranges = concat!(
        "AR ← PC; IR ← M[AR], PC ← PC + 1; ",
        "D0-D7 ← Decode IR(12:14), AR ← IR(0:11), I ← IR(15); E ← 0"
    );
    assert_eq!(translate_auto(fetch_with_ranges).unwrap()[0].assembly, "CLE");
    let valid = "T₃: AC ← 0, SC ← 0; D۷ I′ T۳ rB۱۰: E ← 0, SC ← 0";
    assert_eq!(
        translate_auto(valid).unwrap().iter().map(|line| line.assembly.as_str()).collect::<Vec<_>>(),
        ["CLA", "CLE"]
    );
}


#[test]
fn guided_lowering_stays_limited_to_one_sequential_group() {
    let source = "AC ← (2 + 3); E ← 0";
    assert_eq!(translate_guided(source).unwrap_err(), translate_auto(source).unwrap_err());
    let standalone = "AC ← (2 + 3) # ; T3: E ← 0, SC ← 0";
    assert!(translate_guided(standalone).unwrap().guidance.is_some());
}
