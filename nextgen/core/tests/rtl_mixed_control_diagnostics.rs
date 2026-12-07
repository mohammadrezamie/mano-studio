use mano_core::rtl::{translate_auto, translate_timed};

#[test]
fn the_first_change_in_label_style_gets_the_mixed_control_diagnostic() {
    for sep in ["; ", "\n", "\r\n", "\r"] {
        for (first, second) in [
            ("D۲T۴: DR ← M[AR]", "T٥: AC ← DR, SC ← 0"),
            ("T۴: DR ← M[AR]", "D۲T٥: AC ← DR, SC ← 0"),
            ("D۶T۴: DR ← M[AR]", "T٥: DR ← DR + 1; D۶T۶: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0"),
        ] {
            let input = format!("# mixed-script timed test\r\n    {first}{sep}   {second}");
            let (line, column) = if sep.starts_with(';') {
                (2, 4 + first.chars().count() + sep.chars().count() + 4)
            } else {
                (3, 4)
            };
            for error in [translate_auto(&input).unwrap_err(), translate_timed(&input).unwrap_err()] {
                assert_eq!((error.code, error.line, error.column), ("RTL_CONTROL_MIXED", line, column), "{input}");
            }
        }
    }
}

#[test]
fn a_contradictory_decoder_or_wrong_clock_takes_precedence() {
    for (input, code) in [
        ("D3T4: DR ← M[AR]; T5: AC ← DR, SC ← 0", "RTL_DECODER_MISMATCH"),
        ("D2T4: DR ← M[AR]; T6: AC ← DR, SC ← 0", "RTL_STEP_TIMING"),
    ] {
        assert_eq!(translate_timed(input).unwrap_err().code, code);
    }
    for input in [
        "D2T4: DR ← M[AR]; D2T5: AC ← DR, SC ← 0",
        "T4: DR ← M[AR]; T5: AC ← DR, SC ← 0",
    ] {
        assert_eq!(translate_auto(input).unwrap()[0].assembly, "LDA X");
    }
}

#[test]
fn addressed_input_keeps_the_file_location_and_does_not_emit_partial_output() {
    let source = "#@mano-word 7800\nT3: AC ← 0, SC ← 0\n\n#@mano-word 2010\nD2T4: DR ← M[AR]\n  T5: AC ← DR, SC ← 0";
    for error in [translate_auto(source).unwrap_err(), translate_timed(source).unwrap_err()] {
        assert_eq!((error.code, error.line, error.column), ("RTL_CONTROL_MIXED", 6, 3));
    }
    let corrected = source.replace("  T5", "  D2T5");
    let output = translate_auto(&corrected).unwrap();
    assert_eq!(output.iter().map(|item| item.assembly.as_str()).collect::<Vec<_>>(), ["CLA", "LDA 010"]);
}
