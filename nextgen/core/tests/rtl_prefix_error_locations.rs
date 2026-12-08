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

#[test]
fn suffix_letters_cannot_redefine_the_clock_or_take_priority_over_an_earlier_selector() {
    use mano_core::rtl::translate_guided;
    for (malformed, marker, code) in [
        ("D۷I′T₃T: AC ← 0, SC ← 0", "T:", "RTL_TIMING"),
        ("T۳RESET: E ← 0, SC ← 0", "RESET", "RTL_TIMING"),
        ("T۳ rB۱۰ TEXT: E ← 0, SC ← 0", "TEXT", "RTL_CONTROL"),
        ("D۷IT₃ pB۱۱ rB۱۰: AC(0-7) ← INPR, FGI ← 0, SC ← 0", "rB۱۰", "RTL_CONTROL"),
        ("D۷I′T₃ rB۱۱ pB۱۰: AC ← 0, SC ← 0", "pB۱۰", "RTL_CONTROL"),
    ] {
        for separator in ["؛\u{2003}", "\r\n"] {
            let first = "T₃: E ← 0, SC ← 0";
            let row = format!("# first\r\n{first}{separator}  {malformed}");
            let local = malformed[..malformed.find(marker).unwrap()].chars().count()+3;
            let (line, column) = if separator.starts_with('؛') {
                (2, first.chars().count()+separator.chars().count()+local)
            } else {
                (3, local)
            };
            for err in [translate_auto(&row).unwrap_err(), translate_timed(&row).unwrap_err(), translate_guided(&row).unwrap_err()] {
                assert_eq!((err.code,err.line,err.column),(code,line,column),"{row}");
            }
        }
    }
}

#[test]
fn addressed_mode_rejects_a_duplicate_clock_on_the_real_body_column() {
    let source = "#@mano-word 7800\r\n\u{2003}D۷ I′ T۳T: AC ← 0, SC ← 0";
    let row=source.lines().nth(1).unwrap();
    let column=row[..row.find("T:").unwrap()].chars().count()+1;
    let err=translate_auto(source).unwrap_err();
    assert_eq!((err.code,err.line,err.column),("RTL_TIMING",2,column));
    let repaired=source.replace("T۳T:","T۳:");
    assert_eq!(translate_auto(&repaired).unwrap()[0].assembly,"CLA");
}
