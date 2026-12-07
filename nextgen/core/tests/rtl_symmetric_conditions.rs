use mano_core::rtl::{translate_auto, translate_shorthand, translate_timed, translate_untimed};

#[test]
fn literal_first_equality_is_the_same_control_condition() {
    for (state, expected, opcode, decoder) in [
        ("AC(15)", "0", "SPA", "D7I′T3"),
        ("AC(15)", "1", "SNA", "D7I′T3"),
        ("AC", "0", "SZA", "D7I′T3"),
        ("E", "0", "SZE", "D7I′T3"),
        ("FGI", "1", "SKI", "D7IT3"),
        ("FGO", "1", "SKO", "D7IT3"),
    ] {
        for condition in [format!("{expected} = {state}"), format!("{state} = {expected}")] {
            for condition in [condition.clone(), format!("({condition})")] {
                let shortcut = format!("IF {condition} THEN PC ← PC + 1");
                assert_eq!(translate_shorthand(&shortcut).unwrap()[0].assembly(), opcode, "{shortcut}");
                assert_eq!(translate_untimed(&shortcut).unwrap()[0].assembly, opcode, "{shortcut}");
                let timed = format!("{decoder}: {shortcut}, SC ← 0");
                assert_eq!(translate_timed(&timed).unwrap()[0].assembly(), opcode, "{timed}");
                assert_eq!(translate_auto(&timed).unwrap()[0].assembly, opcode, "{timed}");
            }
        }
    }
}

#[test]
fn reversed_literal_works_in_an_isz_step_and_a_guarded_indirect_path() {
    let isz = "D6T4: DR ← M[AR]; D6T5: DR ← DR + 1; D6T6: M[AR] ← DR, IF (0 = DR) THEN PC ← PC + 1, SC ← 0";
    assert_eq!(translate_auto(isz).unwrap()[0].assembly, "ISZ X");
    let untimed = "DR ← M[AR]; DR ← DR + 1; M[AR] ← DR, IF 0 = DR THEN PC ← PC + 1";
    assert_eq!(translate_untimed(untimed).unwrap()[0].assembly, "ISZ X");
    let indirect = "T3: IF 1 = I THEN AR ← M[AR]; D2T4: DR ← M[AR]; D2T5: AC ← DR, SC ← 0";
    assert_eq!(translate_timed(indirect).unwrap()[0].assembly(), "LDA I X");
}

#[test]
fn never_erase_the_comparator_literal_transfer_or_decoder() {
    for input in [
        "IF 1 = E THEN PC ← PC + 1", "IF 0 == E THEN PC ← PC + 1",
        "IF 0 < E THEN PC ← PC + 1", "IF 00 = E THEN PC ← PC + 1",
        "IF 0 = E + 0 THEN PC ← PC + 1", "IF 0 = (E) THEN PC ← PC + 1",
        "IF 0 = AC(14) THEN PC ← PC + 1", "IF 1 = FGI THEN PC ← PC - 1",
        "D7IT3: IF 0 = E THEN PC ← PC + 1, SC ← 0",
        "D7I′T3: IF 0 = E THEN PC ← PC + 1",
    ] {
        assert!(translate_auto(input).is_err(), "{input}");
    }
}


#[test]
fn compact_isz_accepts_either_equality_order_without_losing_address_checks() {
    for (memory, expected) in [("M[2A0]", "ISZ 2A0"), ("M[M[2A0]]", "ISZ I 2A0")] {
        for condition in [format!("0 = {memory}"), format!("{memory} = 0")] {
            for condition in [condition.clone(), format!("({condition})")] {
                let rtl = format!("{memory} ← {memory} + 1, IF {condition} THEN PC ← PC + 1");
                assert_eq!(translate_shorthand(&rtl).unwrap()[0].assembly(), expected, "{rtl}");
                assert_eq!(translate_untimed(&rtl).unwrap()[0].assembly, expected, "{rtl}");
                assert_eq!(translate_auto(&rtl).unwrap()[0].assembly, expected, "{rtl}");
            }
        }
    }
}

#[test]
fn compact_isz_literal_first_does_not_accept_a_different_address_or_predicate() {
    for rtl in [
        "M[2A0] ← M[2A0] + 1, IF 0 = M[2A1] THEN PC ← PC + 1",
        "M[M[2A0]] ← M[M[2A0]] + 1, IF 0 = M[M[2A1]] THEN PC ← PC + 1",
        "M[2A0] ← M[2A1] + 1, IF 0 = M[2A0] THEN PC ← PC + 1",
    ] {
        for error in [translate_shorthand(rtl).unwrap_err(), translate_auto(rtl).unwrap_err()] {
            assert_eq!(error.code, "RTL_ADDRESS_MISMATCH", "{rtl}: {error:?}");
        }
    }
    for rtl in [
        "M[2A0] ← M[2A0] + 1, IF 1 = M[2A0] THEN PC ← PC + 1",
        "M[2A0] ← M[2A0] + 1, IF 0 = M[M[2A0]] THEN PC ← PC + 1",
        "M[M[2A0]] ← M[M[2A0]] + 1, IF 0 = M[2A0] THEN PC ← PC + 1",
        "M[2A0] ← M[2A0] + 1, IF 0 = M[2A0] THEN PC ← PC - 1",
        "M[2A0] ← M[2A0] + 1, IF 0 = M[2A0] + 0 THEN PC ← PC + 1",
    ] {
        assert!(translate_shorthand(rtl).is_err(), "{rtl}");
        assert!(translate_auto(rtl).is_err(), "{rtl}");
    }
}
