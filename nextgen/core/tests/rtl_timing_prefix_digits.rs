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
