use mano_core::rtl::{
    assembly_to_rtl, translate_auto, translate_guided, translate_shorthand, translate_timed,
    translate_untimed, ReverseMode,
};

#[test]
fn old_mac_and_mixed_line_endings_keep_each_instruction_after_comments() {
    let source = "\u{feff}AC ← 0 # first\rS ← 0 // second\r\n\nE ← 0\r";
    let expected = vec![(1, "CLA".to_owned()), (2, "HLT".to_owned()), (4, "CLE".to_owned())];
    let shorthand = translate_shorthand(source).unwrap().iter()
        .map(|row| (row.line, row.assembly())).collect::<Vec<_>>();
    assert_eq!(shorthand, expected);
    for result in [translate_untimed(source), translate_auto(source)] {
        assert_eq!(result.unwrap().into_iter()
            .map(|row| (row.line, row.assembly)).collect::<Vec<_>>(), expected);
    }
}

#[test]
fn timed_and_addressed_recognition_keeps_physical_lines() {
    let source = "# heading\r\nD2T4: DR ← M[AR] # read\rD2T5: AC ← DR, SC ← 0\r";
    let timed = translate_timed(source).unwrap();
    assert_eq!((timed[0].line, timed[0].assembly().as_str()), (2, "LDA X"));
    let automatic = translate_auto(source).unwrap();
    assert_eq!((automatic[0].line, automatic[0].assembly.as_str()), (2, "LDA X"));

    let addressed = assembly_to_rtl("LDA I 2A0\nHLT", ReverseMode::Addressed).unwrap().rtl;
    let legacy = addressed.replace('\n', "\r");
    assert_eq!(translate_timed(&legacy).unwrap(), translate_timed(&addressed).unwrap());
    assert_eq!(translate_auto(&legacy).unwrap(), translate_auto(&addressed).unwrap());
}

#[test]
fn invalid_timed_tokens_after_a_comment_point_to_their_own_line() {
    let source = "D2T4: DR ← M[AR] # read\r\n\rD2T5: AC ← 0)";
    let error = translate_auto(source).unwrap_err();
    assert_eq!((error.line, error.column, error.code), (3, 13, "RTL_SYNTAX"));
}

#[test]
fn guided_mode_does_not_drop_a_second_statement_behind_a_comment() {
    let only = translate_guided("# explanation\rAC ← (2 + 3)").unwrap();
    assert!(only.guidance.is_some());
    assert!(only.lines.iter().all(|row| row.line == 2));
    assert!(translate_guided("AC ← (2 + 3) # explanation\rS ← 0").is_err());
}
