//! Stable backport of the compact ISZ regressions verified in #471.
use mano_core::rtl::{translate_auto, translate_shorthand, translate_untimed};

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
