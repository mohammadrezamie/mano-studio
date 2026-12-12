use mano_core::rtl::{
    assembly_to_program_rtl, rtl_program_to_assembly, translate_auto, translate_guided,
    translate_shorthand, translate_timed, translate_untimed,
};

#[test]
fn converted_program_modes_select_the_actual_header_after_pasted_notes() {
    let exported = assembly_to_program_rtl("ORG 100\nCLA\nHLT").unwrap();
    for newline in ["\n", "\r\n", "\r"] {
        let header = exported.rtl.replacen("MANO-PROGRAM", "\u{2003}\t MANO-PROGRAM", 1);
        let source = format!("\u{feff}# MANO-PROGRAM 1 is only a note{newline}// توضیح{newline}{newline}{}",
            header.replace('\n', newline));
        for error in [
            translate_auto(&source).unwrap_err(),
            translate_guided(&source).unwrap_err(),
            translate_shorthand(&source).unwrap_err(),
            translate_untimed(&source).unwrap_err(),
            translate_timed(&source).unwrap_err(),
        ] {
            assert_eq!((error.code, error.line, error.column), ("RTL_PROGRAM_MODE", 4, 4));
        }
        let rebuilt = rtl_program_to_assembly(&source).unwrap();
        assert_eq!((rebuilt.entry, rebuilt.words), (0x100, 2));
    }
}

#[test]
fn addressed_mode_errors_select_the_actual_word_header() {
    let source = "\u{feff}// copied work\r\n\u{2003}\t #@mano-word 7800\r\nT3: AC ← 0, SC ← 0";
    for error in [
        translate_shorthand(source).unwrap_err(),
        translate_untimed(source).unwrap_err(),
    ] {
        assert_eq!((error.code, error.line, error.column), ("RTL_WORD_MODE", 2, 4));
    }
    assert_eq!(translate_timed(source).unwrap()[0].assembly(), "CLA");
}
