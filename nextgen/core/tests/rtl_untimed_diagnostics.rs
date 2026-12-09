use mano_core::rtl::{translate_auto, translate_untimed};

fn reject(source: &str, code: &str, line: usize, column: usize) {
    for result in [translate_untimed(source), translate_auto(source)] {
        let diagnostic = result.expect_err(source);
        assert_eq!(
            (diagnostic.code, diagnostic.line, diagnostic.column),
            (code, line, column),
            "{source}"
        );
    }
}

fn column(row: &str, group: &str) -> usize {
    row[..row.find(group).unwrap()].chars().count() + 1
}

#[test]
fn untimed_semantic_errors_target_the_failing_group() {
    let bad = "DR ← AC";
    let row = format!("AC ← 0; E := 0;\u{2003}{bad}");
    reject(
        &format!("\u{feff}# notes\r\n{row}\rS ← 0"),
        "RTL_UNTIMED_NO_EQUIVALENT",
        2,
        column(&row, bad),
    );
    let missing_carry = "AC ← AC + DR";
    let row = format!("E ← 0; DR ← M[AR];  {missing_carry}");
    reject(&row, "RTL_MISSING_CARRY", 1, column(&row, missing_carry));
}

#[test]
fn untimed_fetch_errors_target_the_first_wrong_or_last_present_group() {
    let bad = "IR ← M[AR], PC ← PC + 2";
    let row = format!("E ← 0; AR ← PC;  {bad}");
    reject(&row, "RTL_FETCH", 1, column(&row, bad));

    let fetch = "IR ← M[AR], PC ← PC + 1";
    let wrong_decode = "Decode IR, AR ← IR(0-11), I ← IR(14)";
    let row = format!("{fetch}; {wrong_decode}");
    reject(&format!("AR ← PC\r\n{row}"), "RTL_FETCH", 2, column(&row, wrong_decode));

    reject("AR ← PC", "RTL_UNTIMED_FETCH_MISSING_READ", 1, 1);
    let row = format!("E ← 0; AR ← PC; \t{fetch}");
    reject(&row, "RTL_UNTIMED_FETCH_MISSING_DECODE", 1, column(&row, fetch));
    let decode = "Decode IR, AR ← IR(0-11), I ← IR(15)";
    let row = format!("{fetch}; {decode}");
    reject(&format!("AR ← PC\n{row}"), "RTL_FETCH_NO_EXECUTION", 2, column(&row, decode));

    let pointer = "IF I = 1 THEN AR ← M[AR]";
    let row = format!("E ← 0; {pointer}");
    reject(&row, "RTL_INDIRECT_NO_EXECUTION", 1, column(&row, pointer));
}

#[test]
fn valid_untimed_fetch_and_group_boundaries_are_unchanged() {
    let source = "E ← 0; AR ← PC; IR ← M[AR], PC ← PC + 1\rDecode IR, AR ← IR(0-11), I ← IR(15); AR ← M[AR]; DR ← M[AR]; AC ← DR; S ← 0";
    for result in [translate_untimed(source), translate_auto(source)] {
        let items = result.unwrap();
        assert_eq!(
            items.iter().map(|item| (item.line, item.assembly.as_str())).collect::<Vec<_>>(),
            [(1, "CLE"), (2, "LDA I X"), (2, "HLT")]
        );
    }
}
