use mano_core::rtl::{translate_auto, translate_timed};

#[test]
fn bad_clock_and_selector_errors_use_real_unicode_columns() {
    for (malformed, marker, code) in [
        ("D۲T۴   Ｘ: DR ← M[AR]", 'Ｘ', "RTL_TIMING"),
        ("D۷I′T   ؟: AC ← 0, SC ← 0", '؟', "RTL_TIMING"),
        ("D۷I′T₃rB ۱ ؟: AC ← 0, SC ← 0", '؟', "RTL_CONTROL"),
        ("D۷I′T₃rB ۱۲: AC ← 0, SC ← 0", '۱', "RTL_CONTROL"),
        ("D۷I′T₃rB  : AC ← 0, SC ← 0", 'B', "RTL_CONTROL"),
        ("D۷I′T₃pB ١١: AC ← 0, SC ← 0", 'p', "RTL_CONTROL"),
    ] {
        for separator in [";\u{2003}", "\r\n"] {
            let first = "T₃: E ← 0, SC ← 0";
            let row = format!("# first\r\n{first}{separator}  {malformed}");
            let local = malformed.chars().position(|c| c == marker).unwrap()+3;
            let (line, column) = if separator.starts_with(';') {
                (2, first.chars().count()+separator.chars().count()+local)
            } else {
                (3, local)
            };
            for err in [translate_auto(&row).unwrap_err(), translate_timed(&row).unwrap_err()] {
                assert_eq!((err.code,err.line,err.column),(code,line,column),"{row}");
            }
        }
    }
}

#[test]
fn out_of_range_clocks_and_semantic_bit_mismatches_keep_their_distinct_codes() {
    let bad_time = translate_auto("  D۲T۱۶: DR ← M[AR]").unwrap_err();
    assert_eq!((bad_time.code,bad_time.column),("RTL_TIMING",5));
    let wrong_bit = translate_auto("  D۷I′T₃rB۱۰: AC ← 0, SC ← 0").unwrap_err();
    assert_eq!((wrong_bit.code,wrong_bit.column),("RTL_DECODER_MISMATCH",3));
    let valid = translate_auto("  D۷I′ T₃ r B ۱۱ : AC ← 0, SC ← 0").unwrap();
    assert_eq!(valid[0].assembly,"CLA");
}
