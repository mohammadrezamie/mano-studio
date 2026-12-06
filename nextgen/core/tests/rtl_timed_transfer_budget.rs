use mano_core::rtl::{translate_auto, translate_timed};

#[test]
fn rejects_an_overfull_timing_step_at_the_first_invalid_row() {
    let bad = "T3: SC ← 0\nT3: AC ← 0\n";
    // The complete first instruction is separate from the later invalid step.
    let bad = format!("{bad}T3: SC ← 0\n{}T3: E ← 0\n", "T3: AC ← AC + 1, E ← 0\n".repeat(2));
    for e in [translate_timed(&bad).unwrap_err(), translate_auto(&bad).unwrap_err()] {
        assert_eq!((e.code, e.line), ("RTL_TRANSFER_LIMIT", 5));
    }
    let one_row = "T3: SC ← 0, AC ← 0, E ← 0, IEN ← 0, S ← 0";
    let e = translate_timed(one_row).unwrap_err();
    assert_eq!((e.code, e.line), ("RTL_TRANSFER_LIMIT", 1));
}

#[test]
fn preserves_the_largest_supported_step_and_consecutive_equal_timing() {
    let source = "T3: SC ← 0\nT3: E ← AC(0)\nT3: AC(15) ← E\nT3: AC ← SHR AC\nT3: AC ← 0, SC ← 0";
    let translated = translate_timed(source).unwrap();
    assert_eq!(translated.iter().map(|item| item.assembly()).collect::<Vec<_>>(), ["CIR", "CLA"]);
}

#[test]
fn addressed_input_keeps_the_physical_overfull_row_number() {
    let source = "# first\n#@mano-word 7080\nT3: SC ← 0, AC ← SHR AC, AC(15) ← E\nT3: E ← AC(0), AC ← AC + 1";
    let e = translate_auto(source).unwrap_err();
    assert_eq!((e.code, e.line), ("RTL_TRANSFER_LIMIT", 4));
}
