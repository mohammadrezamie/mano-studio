use mano_core::rtl::{translate_auto, translate_guided, translate_shorthand, translate_timed, translate_untimed, Diagnostic};

fn column(row: &str, mark: char, occurrence: usize) -> usize {
    row.chars()
        .enumerate()
        .filter_map(|(i, ch)| (ch == mark).then_some(i + 1))
        .nth(occurrence)
        .unwrap()
}

fn check(d: Diagnostic, row: &str, mark: char, occurrence: usize, line: usize) {
    assert_eq!(
        (d.code, d.line, d.column),
        ("RTL_SYNTAX", line, column(row, mark, occurrence)),
        "{row:?}: {d:?}"
    );
}

#[test]
fn empty_sequential_groups_select_the_delimiter_in_each_untimed_entry() {
    for mark in [';', '؛'] {
        for (row, occurrence) in [
            (format!("\t\u{2003}{mark} AC ← 0"), 0),
            (format!("AC ← 0 {mark}\u{2003}\t{mark} S ← 0"), 1),
            (format!("AC ← 0 {mark}\u{2003} # note {mark}"), 0),
            (format!("AC ← 0 {mark}\t // note {mark}"), 0),
            (format!("AC ← 0 {mark}"), 0),
        ] {
            let source = format!("\u{feff}# lecture 🧪\r\n{row}");
            for d in [
                translate_shorthand(&source).unwrap_err(),
                translate_untimed(&source).unwrap_err(),
                translate_auto(&source).unwrap_err(),
                translate_guided(&source).unwrap_err(),
            ] {
                check(d, &row, mark, occurrence, 2);
            }
        }
        let valid = format!("AC ← 0 {mark}\u{2003} S ← 0 # remark {mark}");
        assert_eq!(
            translate_auto(&valid).unwrap().iter().map(|line| line.assembly.as_str()).collect::<Vec<_>>(),
            ["CLA", "HLT"]
        );
    }
}

#[test]
fn explicit_clock_and_addressed_groups_keep_the_offending_row_and_scalar_column() {
    let clear = "T₃: AC ← 0، SC ← 0";
    for mark in [';', '؛'] {
        for (row, occurrence) in [
            (format!("\u{2003} {mark} {clear}"), 0),
            (format!("{clear} {mark}\t \u{2003}{mark} T3: E ← 0, SC ← 0"), 1),
            (format!("{clear}{mark} # copy {mark}"), 0),
            (format!("{clear} {mark} \t// copy {mark}"), 0),
        ] {
            let source = format!("# lecture\r{row}");
            for d in [translate_timed(&source).unwrap_err(), translate_auto(&source).unwrap_err()] {
                check(d, &row, mark, occurrence, 2);
            }
        }
        let row = format!("T3: AC ← 0, SC ← 0 {mark}\u{2003} # incomplete");
        let addressed = format!("# lecture\n#@mano-word 7800\n{row}");
        check(translate_auto(&addressed).unwrap_err(), &row, mark, 0, 3);
    }
}
