use mano_core::rtl::{translate_auto, translate_timed};

#[test]
fn whitespace_cannot_join_separate_numeric_tokens_in_a_timing_prefix() {
    for (source, column) in [
        ("T0 3: AC ← 0, SC ← 0", 4),
        ("D7 I′ T3 rB1 1: AC ← 0, SC ← 0", 14),
        ("D7 I′ T3 rB₁ ₁: AC ← 0, SC ← 0", 14),
        ("T₀\u{00a0}₃: AC ← 0, SC ← 0", 4),
    ] {
        let doc = format!("# first physical line\n{source}");
        for error in [translate_auto(&doc).unwrap_err(), translate_timed(&doc).unwrap_err()] {
            assert_eq!((error.code, error.line, error.column), ("RTL_TIMING_NUMBER", 2, column), "{source:?}");
        }
    }
}

#[test]
fn spaces_between_prefix_terms_and_contiguous_subscript_digits_are_valid() {
    for source in [
        "T 3 : AC ← 0, SC ← 0",
        "T03: AC ← 0, SC ← 0",
        "T₀₃: AC ← 0, SC ← 0",
        "I′ D 7 T 3 rB 11: AC ← 0, SC ← 0",
        "D₇ I′ T₃ rB₁₁: AC ← 0, SC ← 0",
    ] {
        let input = format!("# first physical line\n{source}");
        let auto = translate_auto(&input).unwrap();
        assert_eq!((auto[0].line, auto[0].assembly.as_str()), (2, "CLA"), "{source:?}");
        let timed = translate_timed(&input).unwrap();
        assert_eq!((timed[0].line, timed[0].assembly().as_str()), (2, "CLA"), "{source:?}");
    }
}

#[test]
fn localized_timing_prefixes_preserve_numeric_boundaries() {
    let source=concat!(
        "# mixed-script classroom trace\r\n",
        "R′T۰: AR ← PC; R′T١: IR ← M[AR], PC ← PC + 1; ",
        "R′T۲: D₀, …, D₇ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15); ",
        "D۷ I′ T٣ rB۱۰: E ← 0, SC ← 0\r",
        "D٢T۴: DR ← M[AR]; D۲T٥: AC ← DR, SC ← 0\r",
        "D٧ I T۳ pB۶: IEN ← 0, SC ← 0"
    );
    let expected=[(2,"CLE"),(3,"LDA X"),(4,"IOF")];
    let timed=translate_timed(source).unwrap();
    assert_eq!(timed.iter().map(|item|(item.line,item.assembly())).collect::<Vec<_>>(),
        expected.iter().map(|(line,asm)|(*line,asm.to_string())).collect::<Vec<_>>());
    let auto=translate_auto(source).unwrap();
    assert_eq!(auto.iter().map(|item|(item.line,item.assembly.as_str())).collect::<Vec<_>>(),expected);

    // Normalization is not a license to join separate digits, widen the
    // counter, change the instruction bit, or interpret localized operands.
    for (row,code,mark) in [
        ("T۰ ٣: AC ← 0, SC ← 0","RTL_TIMING_NUMBER",'٣'),
        ("D۷I′T۳rB۱ ١: AC ← 0, SC ← 0","RTL_TIMING_NUMBER",'١'),
        ("T۱۶: AC ← 0, SC ← 0","RTL_TIMING",'T'),
        ("D۷I′T۳rB۱۰: AC ← 0, SC ← 0","RTL_DECODER_MISMATCH",'D'),
        ("T۳: AC ← ۰, SC ← 0","RTL_LOCALIZED_DIGIT",'۰'),
        ("D۲T۴: DR ← M[۱۰۰]","RTL_LOCALIZED_DIGIT",'۱'),
        ("T۳: AC(۱) ← E, SC ← 0","RTL_LOCALIZED_DIGIT",'۱'),
    ] {
        let doc=format!("# new row\r\n{row}");
        let column=row.chars().position(|c|c==mark).unwrap()+1;
        for error in [translate_auto(&doc).unwrap_err(),translate_timed(&doc).unwrap_err()]{
            assert_eq!((error.code,error.line,error.column),(code,2,column),"{row}");
        }
    }
    assert!(translate_auto("T３: AC ← 0, SC ← 0").is_err());
    assert!(translate_timed("D７I′T3rB11: AC ← 0, SC ← 0").is_err());
}

#[test]
fn missing_clock_uses_the_same_diagnostic_in_auto_and_timed_modes() {
    for row in [
        "T: AC ← 0, SC ← 0",
        "  t  : AC ← 0, SC ← 0",
        "R′T: AR ← PC",
        "R T: AR ← 0, TR ← PC",
        "D۷ I′ T: AC ← 0, SC ← 0",
    ] {
        let doc = format!("# first physical line\r\n{row}");
        let column = row.chars().position(|c| c == ':').unwrap() + 1;
        for error in [translate_auto(&doc).unwrap_err(), translate_timed(&doc).unwrap_err()] {
            assert_eq!((error.code, error.line, error.column), ("RTL_TIMING_MISSING_CLOCK", 2, column), "{row}");
            assert!(error.message.contains("clock number"), "{error:?}");
        }
    }

    let row = "T۳: AC ← 0, SC ← 0؛  R′ T: AR ← PC";
    let column = row.char_indices().rfind(|&(_, c)| c == ':').map(|(byte, _)| row[..byte].chars().count() + 1).unwrap();
    let error = translate_auto(row).unwrap_err();
    assert_eq!((error.code, error.line, error.column), ("RTL_TIMING_MISSING_CLOCK", 1, column));
}

#[test]
fn auto_missing_clock_recognition_does_not_reinterpret_assignments_or_comments() {
    for source in ["AC := 0", "AC ≔ 0 # T: no clock", "AC ← 0 // R′T: no clock"] {
        assert_eq!(translate_auto(source).unwrap()[0].assembly, "CLA", "{source}");
    }
    let unknown = translate_auto("TEMP: AC ← 0").unwrap_err();
    assert_ne!(unknown.code, "RTL_TIMING");
}

#[test]
fn signed_clocks_select_timed_diagnostics_without_accepting_signed_steps() {
    use mano_core::rtl::translate_guided;
    for (row, sign) in [
        ("T-3: AC ← 0, SC ← 0", '-'),
        ("  t + ۳ : AC ← 0, SC ← 0", '+'),
        ("R′T−۰: AR ← PC", '−'),
        ("R T-۰: AR ← 0, TR ← PC", '-'),
        ("D۷ I′ T−۳: AC ← 0, SC ← 0", '−'),
        ("D۷ I′ T+: AC ← 0, SC ← 0", '+'),
        ("T۳: E ← 0, SC ← 0؛ T−۳: AC ← 0, SC ← 0", '−'),
    ] {
        let doc = format!("\u{feff}# lecture note\r\n{row}");
        let column = row.chars().position(|c| c == sign).unwrap() + 1;
        for error in [
            translate_auto(&doc).unwrap_err(),
            translate_timed(&doc).unwrap_err(),
            translate_guided(&doc).unwrap_err(),
        ] {
            assert_eq!((error.code, error.line, error.column), ("RTL_TIMING_SIGN", 2, column), "{row}");
        }
    }

    assert_eq!(translate_auto("AC ← AC + 1 # T−3: explanatory note").unwrap()[0].assembly, "INC");
    assert_eq!(translate_auto("T۳: AC ← 0, SC ← 0").unwrap()[0].assembly, "CLA");
    assert_ne!(translate_auto("T-LABEL: AC ← 0").unwrap_err().code, "RTL_TIMING_SIGN");
}
