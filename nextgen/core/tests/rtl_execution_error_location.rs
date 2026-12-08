use mano_core::rtl::{translate_auto, translate_timed, translate_untimed};

fn assert_location(source: &str, marker: &str, timed: bool) {
    let (line, row) = source.lines().enumerate().find(|(_, row)| row.contains(marker)).unwrap();
    let column = row[..row.find(marker).unwrap()].chars().count() + 1;
    let direct = if timed { translate_timed(source).unwrap_err() } else { translate_untimed(source).unwrap_err() };
    let expected = if timed { "RTL_TIMED_NO_EQUIVALENT" } else { "RTL_UNTIMED_NO_EQUIVALENT" };
    for diagnostic in [direct, translate_auto(source).unwrap_err()] {
        assert_eq!((diagnostic.code, diagnostic.line, diagnostic.column), (expected, line + 1, column), "{source}");
    }
}

#[test]
fn locate_the_divergence_after_a_verified_execution_prefix() {
    assert_location("D5T4: M[AR] ← PC, AR ← AR + 1؛\u{2003}D5T5: PC ← DR, SC ← 0", "D5T5", true);
    assert_location("D6T4: DR ← M[AR]\r\nD6T5: DR ← DR + 1\r\n  D6T6: M[AR] ← DR, IF DR = 1 THEN PC ← PC + 1, SC ← 0", "D6T6", true);
    assert_location("M[AR] ← PC, AR ← AR + 1؛\u{2003}PC ← DR", "PC ← DR", false);
    assert_location("DR ← M[AR]\r\nDR ← DR + 1;\u{2003}M[AR] ← DR, IF DR = 1 THEN PC ← PC + 1", "M[AR] ← DR", false);
    assert_location("DR ← M[AR];\u{2003}DR ← DR + 2", "DR ← DR + 2", false);
}

#[test]
fn unverifiable_first_step_stays_the_diagnostic_location() {
    assert_location(" D5T4: M[AR] ← AC, AR ← AR + 1; D5T5: PC ← AR, SC ← 0", "D5T4", true);
    assert_location(" D2T4: M[AR] ← PC, AR ← AR + 1; D2T5: PC ← DR, SC ← 0", "D2T4", true);
    assert_location("  M[AR] ← AC, AR ← AR + 1; PC ← DR", "M[AR] ← AC", false);
}

#[test]
fn completed_traces_are_still_recognized() {
    let timed = "D6T4: DR ← M[AR]; D6T5: DR ← DR + 1; D6T6: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0";
    let untimed = "DR ← M[AR]; DR ← DR + 1; M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1";
    assert_eq!(translate_timed(timed).unwrap()[0].assembly(), "ISZ X");
    assert_eq!(translate_untimed(untimed).unwrap()[0].assembly, "ISZ X");
}
