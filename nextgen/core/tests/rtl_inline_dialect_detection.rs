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

#[test]
fn timing_assignment_lookalike_points_to_the_extra_equal_sign() {
    for label in ["T₃", "D۷ I′ T۳ rB۱۱"] {
        for space in ["", " ", "\u{2003}"] {
            for before in ["# note\r\n", "# note\r\nT₃: E ← 0, SC ← 0 ؛\u{2003}"] {
                let source = format!("{before}\u{2003}{label}:{space}= AC ← 0, SC ← 0");
                let row = source.rsplit('\n').next().unwrap();
                let column = row[..row.find('=').unwrap()].chars().count() + 1;
                for err in [
                    translate_timed(&source).unwrap_err(),
                    translate_auto(&source).unwrap_err(),
                    translate_guided(&source).unwrap_err(),
                ] {
                    assert_eq!((err.code, err.line, err.column), ("RTL_TIMING_SEPARATOR", 2, column), "{source:?}");
                }
                let repaired = source.replace(&format!(":{space}="), ":");
                assert_eq!(translate_auto(&repaired).unwrap().last().unwrap().assembly, "CLA");
            }
        }
    }
}

#[test]
fn bare_assignment_and_decoder_vector_assignment_keep_their_meanings() {
    let source = concat!(
        "T0: AR := PC\n",
        "T1: IR := M[AR], PC := PC + 1\n",
        "T2: D0-D7 := Decode IR(12-14), AR := IR(0-11), I := IR(15)\n",
        "T3: AC = 0, SC := 0"
    );
    assert_eq!(translate_auto(source).unwrap()[0].assembly, "CLA");
    let untimed = "AR := PC; IR := M[AR], PC := PC + 1; D0-D7 := Decode IR(12-14), AR := IR(0-11), I := IR(15); E := 0";
    assert_eq!(translate_auto(untimed).unwrap()[0].assembly, "CLE");
}

#[test]
fn addressed_input_points_to_the_extra_equal_sign_on_the_body_line() {
    let source = "#@mano-word 7800\r\n\u{2003}T₃:= AC ← 0, SC ← 0";
    let column = source.lines().nth(1).unwrap().chars().position(|c| c == '=').unwrap() + 1;
    let err = translate_auto(source).unwrap_err();
    assert_eq!((err.code, err.line, err.column), ("RTL_TIMING_SEPARATOR", 2, column));
    assert_eq!(translate_auto(&source.replacen(":=", ":", 1)).unwrap()[0].assembly, "CLA");
}
