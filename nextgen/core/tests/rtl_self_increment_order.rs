use mano_core::rtl::{assembly_to_rtl, translate_auto, translate_shorthand, translate_timed, translate_untimed, ReverseMode};

#[test]
fn reordered_self_increments_preserve_addressed_and_untimed_instruction_meaning() {
    let source = "BSA 1A2\nISZ I 1B3\nINC";
    let canonical = assembly_to_rtl(source, ReverseMode::Addressed).unwrap().rtl;
    let alternate = canonical
        .replace("PC ← PC + 1", "PC ← 1 + PC")
        .replace("AR ← AR + 1", "AR ← 1 + AR")
        .replace("DR ← DR + 1", "DR ← 1 + DR")
        .replace("AC ← AC + 1", "AC ← 1 + AC");
    let timed = translate_timed(&alternate).unwrap();
    let automatic = translate_auto(&alternate).unwrap();
    assert_eq!(timed.iter().map(|x| x.assembly()).collect::<Vec<_>>(), ["BSA 1A2", "ISZ I 1B3", "INC"]);
    assert_eq!(timed, translate_timed(&canonical).unwrap());
    assert_eq!(automatic, translate_auto(&canonical).unwrap());

    for (input, expected) in [
        ("M[AR] ← PC, AR ← 1 + AR; PC ← AR", "BSA X"),
        ("DR ← M[AR]; DR ← 1 + DR; M[AR] ← DR, IF DR = 0 THEN PC ← 1 + PC", "ISZ X"),
        ("IF AC(15) = 0 THEN PC ← 1 + PC", "SPA"),
        ("AC ← 1 + AC", "INC"),
    ] {
        assert_eq!(translate_untimed(input).unwrap()[0].assembly, expected);
        assert_eq!(translate_auto(input).unwrap()[0].assembly, expected);
    }
    assert_eq!(translate_shorthand("AC := 1 + AC").unwrap()[0].assembly(), "INC");
}

#[test]
fn reordered_self_increment_does_not_infer_a_step_operand_or_flag() {
    for input in [
        "AC ← 2 + AC",
        "PC ← 1 + PC",
        "IF AC(15) = 0 THEN PC ← 1 + AR",
        "M[AR] ← PC, AR ← 1 + PC; PC ← AR",
        "D5T4: M[AR] ← PC; D5T5: AR ← 1 + AR, PC ← AR, SC ← 0",
        "D7I'T3: AC ← 1 + AC, E ← 0, SC ← 0",
        "D7I'T3: AC ← 1 + AC",
    ] {
        assert!(translate_auto(input).is_err(), "{input}");
    }
}
