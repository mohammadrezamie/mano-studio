use mano_core::rtl::{translate_auto, translate_timed};

const FIRST: &str = "R′T۰: AR ← PC";
const READ: &str = "R′T۱: IR ← M[AR], PC ← PC + 1";
const DECODE: &str = "R′T۲: D۰-D۷ ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)";

fn reject(source: &str, code: &str, line: usize, column: usize) {
    for d in [translate_auto(source).unwrap_err(), translate_timed(source).unwrap_err()] {
        assert_eq!((d.code, d.line, d.column), (code, line, column), "{source}");
    }
}

#[test]
fn fetch_only_documents_name_the_missing_step_at_the_last_present_step() {
    reject(FIRST, "RTL_FETCH_MISSING_READ", 1, 1);
    let inline = format!("{FIRST}؛\u{2003}{READ}");
    reject(&inline, "RTL_FETCH_MISSING_DECODE", 1, FIRST.chars().count() + 3);
    let fetch = format!("\u{feff}# notes\r\n{FIRST}\r\n{READ}\r\n\u{2003}{DECODE}");
    reject(&fetch, "RTL_FETCH_NO_EXECUTION", 4, 2);
    let next = format!("T3: E ← 0, SC ← 0; {FIRST}; {READ}; {DECODE}");
    reject(&next, "RTL_FETCH_NO_EXECUTION", 1, next[..next.find(DECODE).unwrap()].chars().count() + 1);
    let plain = format!("{}\n{}\n{}", FIRST.replace("R′", ""), READ.replace("R′", ""), DECODE.replace("R′", ""));
    reject(&plain, "RTL_FETCH_NO_EXECUTION", 3, 1);
}

#[test]
fn malformed_fetch_and_missing_execution_reset_are_distinct() {
    let bad_read = format!("{FIRST}\n  R′T1: AC ← 0");
    reject(&bad_read, "RTL_FETCH", 2, 3);
    let bad_decode = format!("{FIRST}\n{READ}\n  R′T2: I ← IR(15)");
    reject(&bad_decode, "RTL_FETCH", 3, 3);
    let full = format!("{FIRST}\n{READ}\n{DECODE}\n D7 I′ T3: E ← 0");
    reject(&full, "RTL_INCOMPLETE", 4, 2);
    let repaired = format!("{full}, SC ← 0");
    assert_eq!(translate_auto(&repaired).unwrap()[0].assembly, "CLE");
}

#[test]
fn indirect_pointer_prefix_needs_memory_execution_not_a_reset_on_the_pointer() {
    for pointer in ["T3: IF I = 1 THEN AR ← M[AR]", "D7′IT3: AR ← M[AR]"] {
        reject(pointer, "RTL_INDIRECT_NO_EXECUTION", 1, 1);
    }
    let pointer = "T3: AR ← M[AR]";
    let full = format!("{FIRST}; {READ}; {DECODE}؛\u{2003}{pointer}");
    reject(&full, "RTL_INDIRECT_NO_EXECUTION", 1, full[..full.find(pointer).unwrap()].chars().count() + 1);
    reject(pointer, "RTL_INCOMPLETE", 1, 1);
    let repaired = format!("{full}; T4: DR ← M[AR]; T5: AC ← DR, SC ← 0");
    assert_eq!(translate_auto(&repaired).unwrap()[0].assembly, "LDA I X");

    let bad = format!("{FIRST}
R′T1: AC ← 0
{DECODE}
{pointer}");
    reject(&bad, "RTL_FETCH", 2, 1);
}

#[test]
fn truncated_memory_execution_names_missing_steps_instead_of_a_reset() {
    let read = "D₂T₄: DR ← M[AR]";
    reject(read, "RTL_TIMED_MISSING_EXECUTION", 1, 1);
    let bare_read = "T4: DR ← M[AR]";
    reject(bare_read, "RTL_TIMED_MISSING_EXECUTION", 1, 1);
    let isz_increment = "D6T5: DR ← DR + 1";
    let isz_prefix = format!("D6T4: DR ← M[AR]؛\u{2003}{isz_increment}");
    let column = isz_prefix[..isz_prefix.find(isz_increment).unwrap()].chars().count() + 1;
    reject(&isz_prefix, "RTL_TIMED_MISSING_EXECUTION", 1, column);
    let completed = format!("{isz_prefix}; D6T6: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0");
    assert_eq!(translate_auto(&completed).unwrap()[0].assembly, "ISZ X");

    let branch_prefix = format!("{FIRST}\n{READ}\n{DECODE}\nT3: AR ← M[AR]\n  D5T4: M[AR] ← PC, AR ← AR + 1");
    reject(&branch_prefix, "RTL_TIMED_MISSING_EXECUTION", 5, 3);
    let completed = format!("{branch_prefix}\nD5T5: PC ← AR, SC ← 0");
    assert_eq!(translate_auto(&completed).unwrap()[0].assembly, "BSA I X");

    reject("D5T4: DR ← M[AR]", "RTL_INCOMPLETE", 1, 1);
    reject("D6T4: DR ← M[AR]\nT5: DR ← DR + 1", "RTL_INCOMPLETE", 2, 1);
    reject("D2T4: DR ← M[AR]\nD2T5: AC ← DR", "RTL_INCOMPLETE", 2, 1);
}
