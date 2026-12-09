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

#[test]
fn textbook_subscripts_in_explicit_selectors_preserve_the_same_machine_operation() {
    for (ascii, subscript, opcode) in [
        ("AC[0:14] ← AC[15:1], AC(15) ← E, E ← AC[0]", "AC[₀:₁₄] ← AC[₁₅:₁], AC(₁₅) ← E, E ← AC[₀]", "CIR"),
        ("AC[15:1] ← AC[0:14], AC(0) ← E, E ← AC[15]", "AC[₁₅:₁] ← AC[₀:₁₄], AC(₀) ← E, E ← AC[₁₅]", "CIL"),
        ("IF (AC(15) = 0) THEN PC ← PC + 1", "IF (AC(₁₅) = 0) THEN PC ← PC + 1", "SPA"),
        ("AC[7:0] ← INPR, FGI ← 0", "AC[₇:₀] ← INPR, FGI ← 0", "INP"),
        ("OUTR ← AC(0–7), FGO ← 0", "OUTR ← AC(₀–₇), FGO ← 0", "OUT"),
    ] {
        let baseline = format!("# lecture\r\nT₃: {ascii}, SC ← 0");
        let input = format!("# lecture\r\nT₃: {subscript}, SC ← 0");
        let canonical = translate_timed(&baseline).unwrap();
        assert_eq!(canonical[0].assembly(), opcode, "{baseline}");
        assert_eq!(translate_timed(&input).unwrap(), canonical, "{input}");
        let automatic = translate_auto(&input).unwrap();
        assert_eq!((automatic[0].line, automatic[0].assembly.as_str()), (2, opcode));
        assert_eq!(translate_untimed(&format!("{subscript}, SC ← 0")).unwrap()[0].assembly, opcode);
    }
    assert_eq!(translate_shorthand("OUTR ← AC(₀:₇), FGO ← 0").unwrap()[0].assembly(), "OUT");

    let fetch = concat!(
        "T0: AR ← PC; T1: IR ← M[AR], PC ← PC + 1; ",
        "T2: D₀, …, D₇ ← Decode IR[₁₄:₁₂], AR ← IR(₀-₁₁), I ← IR[₁₅]; ",
        "D₇I′T₃rB₁₁: AC ← 0, SC ← 0",
    );
    assert_eq!(translate_timed(fetch).unwrap()[0].assembly(), "CLA");
}

#[test]
fn subscript_notation_does_not_promote_unsupported_transfers_or_change_error_columns() {
    for bad in [
        "AC(₀₁₅) ← E", "AC(₁ ₅) ← E", "AC(₁₄) ← E", "AC[₇:₀) ← INPR, FGI ← 0",
        "IF AC(₁₅) = ₀ THEN PC ← PC + 1", "AC ← M[₁₀₀]", "AC ← M[HEX(₁₀₀)]",
        "AC ← AC + ₁", "DR(₁₅) ← AC", "AC₁₅ ← E", "AC(¹⁵) ← E",
    ] {
        let input = format!("T₃: {bad}, SC ← 0");
        assert!(translate_timed(&input).is_err(), "{input}");
        assert!(translate_auto(&input).is_err(), "{input}");
    }
    let input = "T₃: IF AC(₁₅) = 0 THEN PC ← PC + 💥, SC ← 0";
    let error = translate_auto(input).unwrap_err();
    assert_eq!(error.code, "RTL_SYNTAX");
    assert_eq!(error.column, input.chars().position(|c| c == '💥').unwrap() + 1);
}
