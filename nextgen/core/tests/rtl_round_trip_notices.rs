use mano_core::rtl::{assembly_to_rtl, translate_auto, ReverseMode};

const OPERANDS: &str =
    "# Round-trip notice: original operand addresses are not reproduced; resolve X before assembly.";
const DATA: &str =
    "# Round-trip notice: original data words are not reproduced. Keep the original assembly.";
const LAYOUT: &str = "# Round-trip notice: the original memory layout is not reproduced.";

#[test]
fn repeated_conversion_preserves_exact_warnings_without_inventing_data_or_addresses() {
    let source = "ORG 100\nCLA\nHLT\nDATA, DEC 21\nEND";
    let first = assembly_to_rtl(source, ReverseMode::Compact).unwrap();
    assert_eq!(first.data_words, 1);
    assert!(first.layout_omitted);
    let bare = translate_auto(&first.rtl).unwrap().into_iter()
        .map(|item| item.assembly).collect::<Vec<_>>().join("\r\n");
    assert_eq!(bare, "CLA\r\nHLT");
    // Match the exact notice spelling used by the forward workbench export.
    let saved = format!("\u{feff}{bare}\r\nEND\r\n\r\n {DATA}\r\n{LAYOUT}\r\n{DATA}");
    for mode in [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Execution, ReverseMode::Untimed, ReverseMode::Addressed] {
        let second = assembly_to_rtl(&saved, mode).unwrap();
        assert_eq!(second.data_words, 0, "earlier omissions are not data in this file");
        assert!(!second.layout_omitted, "this file has a default layout");
        assert_eq!(second.blocks.iter().map(|b| b.line).collect::<Vec<_>>(), [1, 2]);
        for note in [DATA, LAYOUT] {
            assert_eq!(second.rtl.lines().filter(|line| *line == note).count(), 1);
        }
        assert!(!second.rtl.contains(OPERANDS));
        assert_eq!(translate_auto(&second.rtl).unwrap().into_iter()
            .map(|item| item.assembly).collect::<Vec<_>>(), ["CLA", "HLT"]);
    }
}

#[test]
fn only_standalone_exact_notices_survive_and_do_not_validate_unresolved_operands() {
    let valid = format!("LDA 123\rHLT\r{OPERANDS}\rHLT / {DATA}\r# {LAYOUT}\r{LAYOUT} unrelated");
    let r = assembly_to_rtl(&valid, ReverseMode::Addressed).unwrap();
    assert!(r.rtl.lines().any(|line| line == OPERANDS));
    assert!(!r.rtl.contains(DATA));
    assert!(!r.rtl.contains(LAYOUT));
    assert_eq!(r.blocks[0].word, 0x2123);
    let invalid = format!("LDA X\n{OPERANDS}");
    let d = assembly_to_rtl(&invalid, ReverseMode::Compact).unwrap_err();
    assert_eq!((d.line, d.code), (1, "ASM_UNRESOLVED"));
}
