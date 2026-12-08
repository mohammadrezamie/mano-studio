use mano_core::rtl::{translate_auto, translate_timed, translate_untimed};

#[test]
fn timed_add_names_missing_carry_before_the_reset() {
    for (first, last) in [
        ("D1T4: DR ← M[AR]", "D1T5: AC ← AC + DR"),
        ("T4: DR ← M[AR]", "T5: AC ← DR + AC"),
        ("D₁T۴: DR ← M[AR]", "D₁T۵: AC ← AC + DR"),
    ] {
        for suffix in ["", ", SC ← 0"] {
            let source = format!("\u{feff}# lecture\r\n{first}؛\u{2003}{last}{suffix}");
            let column = first.chars().count() + 3;
            let direct = translate_timed(&source).unwrap_err();
            assert_eq!(translate_auto(&source).unwrap_err(), direct);
            assert_eq!((direct.code, direct.line, direct.column), ("RTL_MISSING_CARRY", 2, column));
        }
        let missing_reset = format!("{first}\n{last}, E ← Cout");
        assert_eq!(translate_timed(&missing_reset).unwrap_err().code, "RTL_INCOMPLETE");
        assert_eq!(translate_timed(&format!("{missing_reset}, SC ← 0")).unwrap()[0].assembly(), "ADD X");
    }
}

#[test]
fn missing_carry_hint_needs_valid_fetch_time_and_add_control() {
    let fetch = concat!("R′T0: AR ← PC\r\n", "R′T1: IR ← M[AR], PC ← PC + 1\r\n",
                        "R′T2: Decode IR, AR ← IR(0-11), I ← IR(15)\r\n",
                        "D7′IT3: AR ← M[AR]\r\n");
    let prefix = format!("{fetch}D1T4: DR ← M[AR]\n  D1T5: AC ← AC + DR");
    let err = translate_timed(&prefix).unwrap_err();
    assert_eq!((err.code, err.line, err.column), ("RTL_MISSING_CARRY", 6, 3));
    assert_eq!(translate_timed(&format!("{prefix}, E ← Cout, SC ← 0")).unwrap()[0].assembly(), "ADD I X");
    for invalid in [
        "D2T4: DR ← M[AR]; D2T5: AC ← AC + DR, SC ← 0",
        "D1T4: DR ← M[AR]; T5: AC ← AC + DR, SC ← 0",
        "D1T5: DR ← M[AR]; D1T6: AC ← AC + DR, SC ← 0",
        "D1T4: DR ← M[AR]; D1T5: AC ← AC + DR, FGI ← 0, SC ← 0",
    ] {
        assert_ne!(translate_timed(invalid).unwrap_err().code, "RTL_MISSING_CARRY", "{invalid}");
    }
}

#[test]
fn exact_untimed_memory_prefix_names_missing_execution_without_a_reset() {
    for (prefix, repair, expected, line, column) in [
        ("DR ← M[AR]", "; AC ← DR", "LDA X", 1, 1),
        ("E ← 0\rDR ← M[AR]؛\u{2003}DR ← DR + 1", "; M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1", "ISZ X", 2, 13),
        ("IF I = 1 THEN AR ← M[AR]\r\n  M[AR] ← PC, AR ← AR + 1", "; PC ← AR", "BSA I X", 2, 3),
    ] {
        let direct = translate_untimed(prefix).unwrap_err();
        assert_eq!(translate_auto(prefix).unwrap_err(), direct);
        assert_eq!((direct.code, direct.line, direct.column), ("RTL_UNTIMED_MISSING_EXECUTION", line, column));
        assert_eq!(translate_auto(&format!("{prefix}{repair}")).unwrap().last().unwrap().assembly, expected);
    }
    for invalid in ["DR ← M[AR]; DR ← DR + 2", "DR ← M[AR], SC ← 0", "AR ← AR + 1"] {
        assert_eq!(translate_untimed(invalid).unwrap_err().code, "RTL_UNTIMED_NO_EQUIVALENT", "{invalid}");
    }
}
