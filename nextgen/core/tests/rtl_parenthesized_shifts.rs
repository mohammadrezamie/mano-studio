use mano_core::rtl::{translate_auto,translate_timed,translate_untimed};

#[test]
fn documented_parenthesized_shift_normalizes_only_the_complete_rotate() {
    for (shift,high,carry,selector,expected) in [
        ("SHR","AC(15) ← E","E ← AC(0)",7,"CIR"),
        ("SHL","AC(0) ← E","E ← AC(15)",6,"CIL"),
    ] {
        for expr in [format!("{shift}(AC)"),format!("{} ( ac )",shift.to_ascii_lowercase())] {
            let group=format!("AC ← {expr}, {high}, {carry}");
            let timed=format!("D7 I′ T٣ rB{selector}: {group}, SC ← 0");
            let split=format!("T3: {carry}; T3: AC := {expr}; T3: {high}, SC = 0");
            for source in [timed,split] {
                assert_eq!(translate_timed(&source).unwrap_or_else(|e|panic!("{source} {e:?}"))[0].assembly(),expected);
                assert_eq!(translate_auto(&source).unwrap()[0].assembly,expected);
            }
            assert_eq!(translate_untimed(&group).unwrap()[0].assembly,expected);
            assert_eq!(translate_auto(&group).unwrap()[0].assembly,expected);
        }
    }
}

#[test]
fn incomplete_or_contradictory_parenthesized_shifts_do_not_emit_assembly() {
    for body in [
        "AC ← SHR(AC), SC ← 0",
        "AC ← SHR(AC), AC(15) ← E, SC ← 0",
        "AC ← SHR(AC), E ← AC(0), SC ← 0",
        "AC ← SHR(AC), AC(0) ← E, E ← AC(15), SC ← 0",
        "AC ← SHR(DR), AC(15) ← E, E ← AC(0), SC ← 0",
        "AC ← SHR(AC + 1), AC(15) ← E, E ← AC(0), SC ← 0",
        "AC ← SHR((AC)), AC(15) ← E, E ← AC(0), SC ← 0",
        "AC ← SHR[AC], AC(15) ← E, E ← AC(0), SC ← 0",
        "DR ← SHR(AC), AC(15) ← E, E ← AC(0), SC ← 0",
        "AC ← SHR(AC), AC(15) ← E, E ← AC(0), E ← AC(0), SC ← 0",
    ] {
        let source=format!("T3: E ← 0, SC ← 0; D7I'T3rB7: {body}");
        assert!(translate_timed(&source).is_err(),"{source}");
        assert!(translate_auto(&source).is_err(),"{source}");
        assert!(translate_untimed(body).is_err(),"{body}");
    }
    for source in [
        "T3: AC ← SHR(AC), AC(15) ← E; T4: E ← AC(0), SC ← 0",
        "D7I'T3rB6: AC ← SHR(AC), AC(15) ← E, E ← AC(0), SC ← 0",
    ] {
        assert!(translate_auto(source).is_err(),"{source}");
    }
}
