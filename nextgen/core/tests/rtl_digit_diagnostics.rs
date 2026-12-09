use mano_core::rtl::{translate_auto, translate_guided, translate_shorthand, translate_timed};

#[test]
fn unsupported_digit_spellings_point_to_the_physical_character() {
    for source in ["AC ← M[۱۰۰]", "AC ← M[١٠٠]", "AC ← M[0x۱0]", "E ← ۰", "AC ← AC + ١"] {
        let digit=source.chars().position(|c| matches!(c, '۰'..='۹' | '٠'..='٩')).unwrap() + 1;
        let shorthand=translate_shorthand(source).unwrap_err();
        let automatic=translate_auto(source).unwrap_err();
        assert_eq!(automatic,shorthand);
        assert_eq!((automatic.code, automatic.line, automatic.column),("RTL_LOCALIZED_DIGIT", 1, digit),"{source}");
    }
    let body="D۷I′T۳: IF AC(۱۵) = ۰ THEN PC ← PC + 1، SC ← 0";
    let source=format!("\u{feff}# lecture\r\n{body}");
    let rejected=translate_timed(&source).unwrap_err();
    assert_eq!(translate_auto(&source).unwrap_err(),rejected);
    assert_eq!((rejected.code,rejected.line,rejected.column),
        ("RTL_LOCALIZED_DIGIT",2,body.chars().position(|c| c=='۰').unwrap()+1));
}

#[test]
fn explicitly_based_addresses_and_guided_math_still_accept_localized_digits() {
    for (source,expected) in [
        ("AC ← M[HEX(۱۰۰)]","LDA 100"),
        ("AC ← M[DEC(١٠٠)]","LDA 064"),
        ("AC ← M[BIN(۱۰۰)]","LDA 004"),
        ("AC ← M[OCT(١٠٠)]","LDA 040"),
    ] {
        assert_eq!(translate_auto(source).unwrap()[0].assembly,expected,"{source}");
    }
    let guided=translate_guided("E ← ١").unwrap();
    assert_eq!(guided.lines.iter().map(|line|line.assembly.as_str()).collect::<Vec<_>>(),["CLE","CME"]);
    assert!(translate_guided("AC ← M[۱۰۰]").is_err());
    assert_eq!(translate_auto("AC ← 💥").unwrap_err().code,"RTL_SYNTAX");
}
