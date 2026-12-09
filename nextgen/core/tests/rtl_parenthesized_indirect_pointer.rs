use mano_core::rtl::{translate_auto, translate_timed, translate_untimed};

const TIMED_LDA: &str = "D2T4: DR ← M[AR]; D2T5: AC ← DR, SC ← 0";
const UNTIMED_LDA: &str = "DR ← M[AR]; AC ← DR";

#[test]
fn one_pair_around_the_exact_conditional_pointer_keeps_indirection() {
    for guard in ["I = 1", "1 = I", "(I = 1)", "(1 = I)"] {
        for pointer in ["AR ← M[AR]", "AR = M[AR]", "AR := M(AR)", "AR ⟵ M[AR]"] {
            let step = format!("IF {guard} THEN ({pointer})");
            let timed = format!("# classroom\r\nT₃: {step} ؛ {TIMED_LDA}");
            let untimed = format!("# classroom\r\n{step}; {UNTIMED_LDA}");
            for result in [translate_auto(&timed), translate_auto(&untimed), translate_untimed(&untimed)] {
                let items = result.unwrap();
                assert_eq!(items.len(), 1);
                assert_eq!((items[0].line, items[0].assembly.as_str()), (2, "LDA I X"));
            }
            assert_eq!(translate_timed(&timed).unwrap()[0].assembly(), "LDA I X");
        }
    }
}

#[test]
fn wrong_pointer_guard_target_grouping_or_instruction_cannot_translate() {
    for step in [
        "IF I = 0 THEN (AR ← M[AR])",
        "IF FGI = 1 THEN (AR ← M[AR])",
        "IF I = 1 THEN (AR ← M[PC])",
        "IF I = 1 THEN (DR ← M[AR])",
        "IF I = 1 THEN ((AR ← M[AR]))",
        "IF I = 1 THEN (AR ← M[AR], SC ← 0)",
        "IF I = 1 THEN (AR ← M[AR]) + 0",
        "IF I = 1 THEN (AR ← M[AR]), E ← 0",
        "IF I = 1 THEN (AR ← M[AR]]",
    ] {
        let timed = format!("T3: {step}; {TIMED_LDA}");
        let untimed = format!("{step}; {UNTIMED_LDA}");
        assert!(translate_timed(&timed).is_err(), "{timed}");
        assert!(translate_auto(&timed).is_err(), "{timed}");
        assert!(translate_untimed(&untimed).is_err(), "{untimed}");
        assert!(translate_auto(&untimed).is_err(), "{untimed}");
    }
    assert!(translate_auto("T3: IF I = 1 THEN (AR ← M[AR]); D7I'T3: AC ← 0, SC ← 0").is_err());
    let partial = translate_auto("T3: IF I = 1 THEN (AR ← M[AR])").unwrap_err();
    assert_eq!((partial.code, partial.line, partial.column), ("RTL_INDIRECT_NO_EXECUTION", 1, 1));
}

#[test]
fn addressed_word_still_checks_the_opcode_and_indirect_bit() {
    let source = format!("#@mano-word A123\r\nT3: IF (I = 1) THEN (AR ← M[AR]); {TIMED_LDA}");
    assert_eq!(translate_timed(&source).unwrap()[0].assembly(), "LDA I 123");
    for word in ["2123", "9123"] {
        let diagnostic = translate_auto(&source.replace("A123", word)).unwrap_err();
        assert_eq!((diagnostic.code, diagnostic.line), ("RTL_WORD_MISMATCH", 1));
    }
}
