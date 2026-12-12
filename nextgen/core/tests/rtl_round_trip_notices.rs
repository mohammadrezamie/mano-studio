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

const GUIDED: &str =
    "# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation.";

#[test]
fn guided_origin_survives_reopening_a_bilingual_annotated_export() {
    for subtitle in [
        "Guided sequence; not a single Mano instruction",
        "توالی راهنما؛ خارج از دستور مستقل مانو",
    ] {
        let guided = format!("\u{feff}# Mano Studio\r\n# {subtitle}\r\n# MANO_SEQUENCE_DATA_STATE_ONLY\r\nCLA\r\nINC");
        for mode in [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Execution, ReverseMode::Untimed, ReverseMode::Addressed] {
            let reversed = assembly_to_rtl(&guided, mode).unwrap();
            assert!(reversed.rtl.lines().any(|line| line == GUIDED));
            assert_eq!(reversed.blocks.iter().map(|b| b.word).collect::<Vec<_>>(), [0x7800, 0x7020]);
            let rebuilt = translate_auto(&reversed.rtl).unwrap().into_iter()
                .map(|item| item.assembly).collect::<Vec<_>>();
            assert_eq!(rebuilt, ["CLA", "INC"]);
        }
    }
    let repeated = assembly_to_rtl(&format!("CLA\nINC\n{GUIDED}\n{GUIDED}"), ReverseMode::Compact).unwrap();
    assert_eq!(repeated.rtl.lines().filter(|line| *line == GUIDED).count(), 1);
    for source in [
        "CLA\n# MANO_SEQUENCE_DATA_STATE_ONLY\nINC",
        "# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_FAKE\nCLA",
        "CLA\n# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_DATA_STATE_ONLY",
    ] {
        assert!(!assembly_to_rtl(source, ReverseMode::Compact).unwrap().rtl.contains(GUIDED));
    }
}

#[test]
fn padded_bilingual_guided_export_retains_lineage_without_changing_machine_words() {
    use mano_core::rtl::{assembly_to_program_rtl, rtl_program_to_assembly};
    let modes = [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Execution, ReverseMode::Untimed, ReverseMode::Addressed];
    for subtitle in [
        "Guided sequence; not a single Mano instruction",
        "توالی راهنما؛ خارج از دستور مستقل مانو",
    ] {
        for eol in ["\n", "\r\n", "\r"] {
            let source = ["\u{feff} \t", "", "  # Mano Studio\t", &format!("\t# {subtitle} "), " # MANO_SEQUENCE_DATA_STATE_ONLY  ", "ORG 180", "CLA", "HLT", "END"].join(eol);
            for mode in modes {
                let r = assembly_to_rtl(&source, mode).unwrap();
                assert_eq!(r.rtl.lines().filter(|line| *line == GUIDED).count(), 1, "{subtitle:?} {eol:?} {mode:?}");
                assert_eq!(r.blocks.iter().map(|b| (b.line, b.word)).collect::<Vec<_>>(), [(7,0x7800),(8,0x7001)]);
            }
            let program = assembly_to_program_rtl(&source).unwrap();
            assert_eq!(program.entry, 0x180);
            assert!(program.rtl.lines().any(|line| line == GUIDED));
            assert!(rtl_program_to_assembly(&program.rtl).unwrap().assembly.lines().any(|line| line == GUIDED));
        }
    }
    for source in [
        "\n# Personal note\n# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_DATA_STATE_ONLY\nHLT",
        "\n# Mano Studio\n\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_DATA_STATE_ONLY\nHLT",
        "\n# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_UNKNOWN\nHLT",
        "\nCLA\n# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_DATA_STATE_ONLY\nHLT",
    ] {
        assert!(!assembly_to_rtl(source, ReverseMode::Compact).unwrap().rtl.lines().any(|line| line == GUIDED));
    }
}
