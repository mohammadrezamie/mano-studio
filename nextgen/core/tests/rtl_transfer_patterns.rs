use mano_core::rtl::{translate_auto, translate_timed, translate_untimed};

#[test]
fn parallel_transfer_multisets_keep_duplicate_and_extra_operations_visible() {
    let reordered = "D1T4: DR ← M[AR]\nD1T5: SC ← 0, E ← Cout, AC ← AC + DR";
    assert_eq!(translate_timed(reordered).unwrap()[0].assembly(), "ADD X");
    for extra in ["SC ← 0", "E ← Cout", "AC ← AC + DR", "DR ← AC"] {
        let timed = format!("{reordered}, {extra}");
        assert!(translate_timed(&timed).is_err(), "{timed}");
        let untimed = format!("DR ← M[AR]\nSC ← 0, E ← Cout, AC ← AC + DR, {extra}");
        assert!(translate_untimed(&untimed).is_err(), "{untimed}");
    }
}

#[test]
fn same_clock_rows_keep_qualifiers_and_only_untimed_final_reset_is_optional() {
    let split = "D1T4: DR ← M[AR]\nD1T5: E ← Cout\nD1T5: AC ← DR + AC\nD1T5: SC ← 0";
    assert_eq!(translate_auto(split).unwrap()[0].assembly, "ADD X");
    assert!(translate_auto(&split.replace("D1T5: AC", "D2T5: AC")).is_err());
    let partial = "DR ← M[AR]\nE ← Cout, AC ← DR + AC";
    assert_eq!(translate_untimed(partial).unwrap()[0].assembly, "ADD X");
    assert!(translate_timed(&split.replace("\nD1T5: SC ← 0", "")).is_err());
    assert!(translate_untimed(&partial.replace("E ← Cout, ", "")).is_err());
}
