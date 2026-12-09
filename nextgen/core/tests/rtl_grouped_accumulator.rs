use mano_core::rtl::{translate_auto, translate_shorthand, translate_timed, translate_untimed};

#[test]
fn one_pair_around_a_complete_accumulator_value_preserves_exact_addresses() {
    for (assignment, expected) in [
        ("AC ← (M[HEX(0AC)])", "LDA 0AC"),
        ("AC ← (AC + M[M[123]])", "ADD I 123"),
        ("AC := (M(M(DEC(291))) ∧ AC)", "AND I 123"),
        ("AC ← (1 + AC)", "INC"),
    ] {
        let listing = format!("# note\r\n{assignment} ؛ S ← 0");
        for items in [translate_auto(&listing).unwrap(), translate_untimed(&listing).unwrap()] {
            assert_eq!(items.iter().map(|x| (x.line, x.assembly.as_str())).collect::<Vec<_>>(),
                       [(2, expected), (2, "HLT")], "{listing}");
        }
        let compact = translate_shorthand(&listing).unwrap();
        assert_eq!(compact[0].assembly(), expected);
    }
}

#[test]
fn grouped_sum_still_requires_exact_carry_reset_clock_and_addressed_opcode() {
    let source = "#@mano-word 1123\nD1T4: DR ← M[AR]; D1T5: AC ← (DR + AC), E ← Cout, SC ← 0";
    assert_eq!(translate_timed(source).unwrap()[0].assembly(), "ADD 123");
    assert_eq!(translate_auto(source).unwrap()[0].assembly, "ADD 123");
    for invalid in [
        source.replace(", E ← Cout", ""),
        source.replace(", SC ← 0", ""),
        source.replace("D1T5", "D0T5"),
        source.replace("#@mano-word 1123", "#@mano-word 0123"),
    ] {
        assert!(translate_timed(&invalid).is_err(), "{invalid}");
        assert!(translate_auto(&invalid).is_err(), "{invalid}");
    }
}

#[test]
fn grouping_does_not_invent_transfers_or_relax_delimiters() {
    for invalid in [
        "AC ← ()",
        "AC ← ((1 + AC))",
        "AC ← (1) + AC",
        "AC ← (M[100)]",
        "AC ← (1 + AC, E ← 0)",
        "AC ← (DR + AC)",
        "AC ← (M[AR])",
        "AC ← (M[HEX(1000)])",
        "(AC ← M[100])",
    ] {
        assert!(translate_auto(invalid).is_err(), "{invalid}");
        assert!(translate_untimed(invalid).is_err(), "{invalid}");
        assert!(translate_shorthand(invalid).is_err(), "{invalid}");
    }
}
