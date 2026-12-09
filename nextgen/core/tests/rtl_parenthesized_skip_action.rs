//! One exact parenthesized skip action must work in every RTL dialect.
use mano_core::rtl::{translate_auto,translate_shorthand,translate_timed,translate_untimed};

#[test]
fn parenthesized_skip_action_is_shared_by_all_dialects(){
    for (condition,opcode,decoder) in [
        ("AC(15) = 0","SPA","D7I'T3"),
        ("AC(15) = 1","SNA","D7I'T3"),
        ("AC = 0","SZA","D7I'T3"),
        ("0 = E","SZE","D7I'T3"),
        ("FGI = 1","SKI","D7IT3"),
        ("FGO = 1","SKO","D7IT3"),
    ]{
        for predicate in [condition.to_owned(),format!("({condition})")]{
            for arrow in ["←","<-",":=","="]{
                for action in [
                    format!("(PC {arrow} PC + 1)"),
                    format!("(PC {arrow} 1 + PC)"),
                    format!("PC {arrow} 1 + PC"),
                ] {
                    let compact=format!("IF {predicate} THEN {action}");
                    let timed=format!("{decoder}: {compact}, SC ← 0");
                    assert_eq!(translate_shorthand(&compact).unwrap()[0].assembly(),opcode,"{compact}");
                    assert_eq!(translate_untimed(&compact).unwrap()[0].assembly,opcode,"{compact}");
                    assert_eq!(translate_auto(&compact).unwrap()[0].assembly,opcode,"{compact}");
                    assert_eq!(translate_timed(&timed).unwrap()[0].assembly(),opcode,"{timed}");
                    assert_eq!(translate_auto(&timed).unwrap()[0].assembly,opcode,"{timed}");
                }
            }
        }
    }
}

#[test]
fn parenthesized_skip_action_preserves_direct_and_indirect_isz_addresses(){
    for (memory,opcode) in [("M[2A0]","ISZ 2A0"),("M[M[2A0]]","ISZ I 2A0")]{
        for condition in [format!("{memory} = 0"),format!("0 = {memory}")]{
            for action in ["(PC ← PC + 1)", "(PC ← 1 + PC)", "PC ← 1 + PC"] {
                let compact=format!("{memory} ← 1 + {memory}, IF ({condition}) THEN {action}");
                assert_eq!(translate_shorthand(&compact).unwrap()[0].assembly(),opcode,"{compact}");
                assert_eq!(translate_auto(&compact).unwrap()[0].assembly,opcode,"{compact}");
            }
        }
    }
    let timed="D6T4: DR ← M[AR]; D6T5: DR ← DR + 1; D6T6: M[AR] ← DR, IF (0 = DR) THEN (PC ← 1 + PC), SC ← 0";
    assert_eq!(translate_timed(timed).unwrap()[0].assembly(),"ISZ X");
    let wrong="M[2A0] ← M[2A0] + 1, IF 0 = M[2A1] THEN (PC ← 1 + PC)";
    assert_eq!(translate_auto(wrong).unwrap_err().code,"RTL_ADDRESS_MISMATCH");
}

#[test]
fn grouping_never_erases_other_transfers_or_changes_increment(){
    for action in [
        "((PC ← PC + 1))",
        "(PC ← PC + 2)",
        "(PC ← 2 + PC)",
        "(PC ← 1 + AC)",
        "(AC ← 1 + PC)",
        "(PC ← 1 + PC, E ← 0)",
        "(PC ← 1 + PC) + 0",
        "((PC ← 1 + PC))",
        "(PC ← 1 - PC)",
        "(PC ← PC - 1)",
        "(PC ← PC + 1, E ← 0)",
        "(PC ← PC + 1) + 0",
        "(PC ← PC + 1",
        "PC ← PC + 1)",
    ]{
        let compact=format!("IF E = 0 THEN {action}");
        let timed=format!("D7I'T3: {compact}, SC ← 0");
        assert!(translate_shorthand(&compact).is_err(),"{compact}");
        assert!(translate_auto(&compact).is_err(),"{compact}");
        assert!(translate_timed(&timed).is_err(),"{timed}");
    }
}
