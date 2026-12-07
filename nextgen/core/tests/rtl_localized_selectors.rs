use mano_core::rtl::{translate_auto, translate_shorthand, translate_timed, translate_untimed};

#[test]
fn localized_decimals_in_supported_register_selectors_preserve_the_instruction() {
    for (fragment, expected) in [
        ("AC[۰:۱۴] ← AC[١٥:١], AC(۱۵) ← E, E ← AC[٠]", "CIR"),
        ("AC[۱۵:۱] ← AC[٠:١٤], AC(۰) ← E, E ← AC[١٥]", "CIL"),
        ("IF (AC(۱۵) = 0) THEN PC ← PC + 1", "SPA"),
        ("IF AC[١٥] = 1 THEN PC ← PC + 1", "SNA"),
        ("AC[۷:۰] ← INPR, FGI ← 0", "INP"),
        ("OUTR ← AC(٠–٧), FGO ← 0", "OUT"),
    ] {
        let input = format!("{fragment}, SC ← 0");
        let timed = format!("T۳: {input}");
        assert_eq!(translate_timed(&timed).unwrap()[0].assembly(), expected, "{timed}");
        assert_eq!(translate_auto(&timed).unwrap()[0].assembly, expected, "{timed}");
        assert_eq!(translate_untimed(&input).unwrap()[0].assembly, expected, "{input}");
        assert_eq!(translate_auto(&input).unwrap()[0].assembly, expected, "{input}");
    }
    assert_eq!(translate_shorthand("OUTR ← AC(۰-۷), FGO ← 0").unwrap()[0].assembly(), "OUT");

    let fetch = concat!(
        "R′T₀: AR ← PC; R′T₁: IR ← M[AR], PC ← PC + 1; ",
        "R′T₂: D۰، …، D۷ ← Decode IR[۱۴:۱۲], AR ← IR(٠-١١), I ← IR[۱٥]; ",
        "D۷I′T۳rB۴: IF AC(۱۵) = 0 THEN PC ← PC + 1, SC ← 0"
    );
    assert_eq!(translate_timed(fetch).unwrap()[0].assembly(), "SPA");
    assert_eq!(translate_auto(fetch).unwrap()[0].assembly, "SPA");
}

#[test]
fn localized_digits_do_not_widen_the_strict_body_grammar() {
    for bad in [
        "AC(۱) ← E", "AC(۱ ۵) ← E", "AC(۰۱۵) ← E", "AC(１５) ← E",
        "AC[۷:۰) ← INPR, FGI ← 0", "AC[۸:۰] ← INPR, FGI ← 0",
        "IF AC(۱۵) = ۰ THEN PC ← PC + 1", "AC ← M[۱۰۰]", "AC ← M[AC(۱۵)]",
        "AC ← AC + ۱", "IR(۱۶) ← AC", "DR(۱۵) ← AC",
    ] {
        let input = format!("T3: {bad}, SC ← 0");
        assert!(translate_timed(&input).is_err(), "{input}");
        assert!(translate_auto(&input).is_err(), "{input}");
    }
    let input = "T3: IF AC(۱۵) = 0 THEN PC ← PC + 💥, SC ← 0";
    let error = translate_auto(input).unwrap_err();
    assert_eq!(error.code, "RTL_SYNTAX");
    assert_eq!(error.column, input.chars().position(|c| c == '💥').unwrap() + 1);
}
