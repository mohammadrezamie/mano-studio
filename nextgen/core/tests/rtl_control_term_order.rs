use mano_core::rtl::{translate_auto, translate_guided, translate_timed};

fn timed(source: &str) -> Vec<(usize, String)> {
    translate_timed(source)
        .unwrap_or_else(|e| panic!("{source}: {e:?}"))
        .into_iter().map(|i| (i.line, i.assembly())).collect()
}

#[test]
fn equivalent_decoder_and_indirect_control_term_orders() {
    for (canonical, variants, expected) in [
        ("D7I'T3rB11", ["I' D7 T3rB11", "i′ d₇ t₃ rB₁₁", "I’ D7 T3 rB11"], "CLA"),
        ("D7IT3pB11", ["I D7 T3pB11", "i d₇ t₃ pB₁₁", "I D7 T3 pB11"], "INP"),
    ] {
        let body = if expected == "CLA" { "AC ← 0, SC ← 0" } else { "AC(0-7) ← INPR, FGI ← 0, SC ← 0" };
        let standard = timed(&format!("{canonical}: {body}"));
        assert_eq!(standard, [(1, expected.to_owned())]);
        for prefix in variants {
            let source = format!("# lecture example\r\n  {prefix}: {body}");
            let exact = [(2, expected.to_owned())];
            assert_eq!(timed(&source), exact);
            let auto = translate_auto(&source).unwrap();
            assert_eq!((auto[0].line, &auto[0].assembly), (2, &expected.to_owned()));
        }
    }

    let split = "I' D7 T3rB11: AC ← 0\nD7 I' T3rB11: SC ← 0";
    assert_eq!(timed(split), [(1, "CLA".to_owned())]);
    assert_eq!(translate_auto(split).unwrap()[0].assembly, "CLA");

    let execution = "D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0";
    for prefix in ["I D7' T3", "i d₇′ t₃", "I D7’ T3"] {
        let source = format!("{prefix}: AR ← M[AR]\n{execution}");
        assert_eq!(timed(&source), [(2, "LDA I X".to_owned())]);
        assert_eq!(translate_auto(&source).unwrap()[0].assembly, "LDA I X");
    }
}

#[test]
fn reversed_text_does_not_remove_polarity_or_selector_checks() {
    for source in [
        "I D7 T3rB11: AC ← 0, SC ← 0",
        "I' D7 T3pB11: AC ← 0, SC ← 0",
        "I' D7 T3rB10: AC ← 0, SC ← 0",
        "I' D7' T3: AC ← 0, SC ← 0",
        "I D6 T3: AR ← M[AR]\nD2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0",
        "I D7' T4: AR ← M[AR]\nD2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0",
    ] {
        assert!(translate_timed(source).is_err(), "{source}");
        assert!(translate_auto(source).is_err(), "{source}");
        assert!(translate_guided(source).is_err(), "{source}");
    }
}

#[test]
fn full_decoder_qualified_textbook_program_accepts_swapped_terms() {
    let source = include_str!("../../../examples/textbook_decoder_qualified.rtl")
        .replace("D7' I T3:", "I D7′ T3:")
        .replace("D7 I' T3:", "I′ D7 T3:")
        .replace("D7 I T3:", "I D7 T3:");
    let expected: Vec<_> = include_str!("../../../examples/textbook_decoder_qualified.asm").lines().collect();
    let timed_output = timed(&source);
    assert_eq!(timed_output.iter().map(|(_,asm)| asm.as_str()).collect::<Vec<_>>(), expected);
    let automatic = translate_auto(&source).unwrap();
    assert_eq!(automatic.into_iter().map(|i|(i.line,i.assembly)).collect::<Vec<_>>(), timed_output);
}
