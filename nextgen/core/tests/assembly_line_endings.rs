use mano_core::{
    assembly::{assemble_program, encode_listing},
    rtl::{assembly_to_rtl, ReverseMode},
};

fn endings(rows: &[&str], mask: usize) -> String {
    let boundaries = ["\n", "\r\n", "\r"];
    let mut source = String::from("\u{feff}");
    let mut n = mask;
    for (i, row) in rows.iter().enumerate() {
        source.push_str(row);
        if i + 1 != rows.len() {
            source.push_str(boundaries[n % boundaries.len()]);
            n /= boundaries.len();
        }
    }
    source
}

#[test]
fn numeric_assembly_and_all_reverse_modes_preserve_instructions_and_lines() {
    let rows = ["CLA / first", "LDA 0ABC I # second", "; spacer", "HLT", ""];
    let standard = endings(&rows, 0);
    let modes = [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Execution,
        ReverseMode::Untimed, ReverseMode::Addressed];
    let expected = vec![(1, 0x7800), (2, 0xaabc), (4, 0x7001)];
    for variant in 0..3_usize.pow(4) {
        let source = endings(&rows, variant);
        let encoded = encode_listing(&source).unwrap().into_iter()
            .map(|w| (w.line, w.word)).collect::<Vec<_>>();
        assert_eq!(encoded, expected, "variant {variant}");
        for mode in modes {
            let reversed = assembly_to_rtl(&source, mode).unwrap();
            assert_eq!(reversed, assembly_to_rtl(&standard, mode).unwrap(), "variant {variant}");
            assert_eq!(reversed.blocks.into_iter().map(|b| (b.line, b.word)).collect::<Vec<_>>(), expected);
        }
    }
}

#[test]
fn symbolic_dispatch_and_data_omission_use_the_same_physical_lines() {
    let rows = ["# heading", "ORG 100 / start", "LDA VALUE ; read", "HLT",
        "ORG 203", "VALUE, DEC 7", "END"];
    let baseline = endings(&rows, 0);
    for variant in 0..3_usize.pow(6) {
        let source = endings(&rows, variant);
        let program = assemble_program(&source).unwrap();
        assert_eq!(program.words.into_iter().map(|w| (w.line,w.address,w.word)).collect::<Vec<_>>(),
            vec![(3,0x100,0x2203),(4,0x101,0x7001),(6,0x203,7)]);
        let result=assembly_to_rtl(&source, ReverseMode::Addressed).unwrap();
        assert_eq!(result, assembly_to_rtl(&baseline, ReverseMode::Addressed).unwrap(), "variant {variant}");
        assert!(result.symbolic);
        assert_eq!(result.data_words, 1);
    }
}

#[test]
fn diagnostics_after_legacy_comments_keep_their_own_line() {
    for input in ["CLA # comment\r\u{feff}HLT", "# comment\r\n\r\u{feff}HLT", "# comment\r\r\n\u{feff}HLT"] {
        let line = if input.starts_with('#') { 3 } else { 2 };
        let numeric = encode_listing(input).unwrap_err();
        let reverse = assembly_to_rtl(input, ReverseMode::Compact).unwrap_err();
        assert_eq!((numeric.code,numeric.line), ("ASM_BOM",line));
        assert_eq!((reverse.code,reverse.line), ("ASM_BOM",line));
    }
    let unexpected = "HLT\rEND # finish\rCLA";
    let symbol = assemble_program(unexpected).unwrap_err();
    let reverse = assembly_to_rtl(unexpected, ReverseMode::Compact).unwrap_err();
    assert_eq!((symbol.code,symbol.line), ("ASM_AFTER_END",3));
    assert_eq!((reverse.code,reverse.line), ("ASM_AFTER_END",3));
    let unknown = "CLA ; heading\rWAT";
    let numeric = encode_listing(unknown).unwrap_err();
    assert_eq!((numeric.code,numeric.line), ("ASM_OPCODE",2));
}

#[test]
fn reverse_assembly_locates_the_first_misplaced_document_marker() {
    let cases = [
        ("\u{feff}\u{feff}HLT", 1, 1),
        ("\u{feff}  H\u{feff}LT", 1, 4),
        ("CLA # \u{feff} comment\r\n\tLDA 1\u{feff}", 2, 7),
        ("ORG 100\r  NEXT, H\u{feff}LT\rEND", 2, 10),
        ("ORG 100\r\nCLA\r\n   H\u{feff}LT\r\nEND", 3, 5),
        ("CLA\r界😀\u{feff}HLT\r", 2, 3),
    ];
    let modes = [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Execution,
        ReverseMode::Untimed, ReverseMode::Addressed];
    for (source, line, column) in cases {
        for error in [encode_listing(source).unwrap_err(), assemble_program(source).unwrap_err()] {
            assert_eq!((error.code, error.line, error.column), ("ASM_BOM", line, Some(column)), "{source:?}");
        }
        for mode in modes {
            let error = assembly_to_rtl(source, mode).unwrap_err();
            assert_eq!((error.code, error.line, error.column), ("ASM_BOM", line, column), "{source:?}");
        }
    }
    for delimiter in ['#', ';', '/'] {
        let source = format!("\u{feff}{delimiter} \u{feff}\r\nHLT {delimiter} \u{feff}");
        assert_eq!(encode_listing(&source).unwrap()[0].word, 0x7001);
        assert_eq!(assemble_program(&source).unwrap().words[0].word, 0x7001);
    }
}

#[test]
fn memory_operand_diagnostics_point_at_the_original_token() {
    for indirect in ["LDA  X", "LDA\tI\u{2003}X", "LDA\u{2003}X I"] {
        for separator in ["\n", "\r\n", "\r"] {
            let row = format!("\u{2003}\t{indirect} # explanatory X");
            let column = row[..row.find('X').unwrap()].chars().count() + 1;
            let source = format!("\u{feff}# notes{separator}{row}");
            for error in [encode_listing(&source).unwrap_err(), assemble_program(&source).unwrap_err()] {
                assert_eq!((error.code, error.line, error.column), ("ASM_UNRESOLVED", 2, Some(column)));
            }
            let reverse = assembly_to_rtl(&source, ReverseMode::Compact).unwrap_err();
            assert_eq!((reverse.code, reverse.line, reverse.column), ("ASM_UNRESOLVED", 2, column));
        }
    }

    for (name, code) in [("MISSING", "ASM_UNDEFINED_LABEL"), ("X", "ASM_UNRESOLVED")] {
        let row = format!("\tNEXT,\u{2003}LDA I  {name} ; توضیح");
        let column = row[..row.rfind(name).unwrap()].chars().count() + 1;
        let source = format!("ORG 100\r\n{row}\rHLT\nEND");
        let fault = assemble_program(&source).unwrap_err();
        assert_eq!((fault.code, fault.line, fault.column), (code, 2, Some(column)));
        let reverse = assembly_to_rtl(&source, ReverseMode::Addressed).unwrap_err();
        assert_eq!((reverse.code, reverse.line, reverse.column), (code, 2, column));
    }

    let valid = "ORG 100\nNEXT, LDA I VALUE\nHLT\nORG 300\nVALUE, DEC 5\nEND";
    let p = assemble_program(valid).unwrap();
    assert_eq!((p.words[0].line, p.words[0].word), (2, 0xA300));
    assert_eq!(assembly_to_rtl(valid, ReverseMode::Compact).unwrap().blocks[0].word, 0xA300);
}

#[test]
fn invalid_assembly_values_point_at_the_original_value_without_changing_the_grammar() {
    let rows = [
        ("LDA  0x", "0x", "ASM_ADDRESS", true),
        ("LDA I\u{2003}0xG", "0xG", "ASM_ADDRESS", true),
        ("LDA\t1000 I", "1000", "ASM_RANGE", true),
        ("NEXT:\u{2003}STA I  0x1000", "0x1000", "ASM_RANGE", false),
        ("ORG\u{2003}1000", "1000", "ASM_RANGE", false),
        ("ORG 0xG", "0xG", "ASM_ADDRESS", false),
        ("NEXT, DEC\t65536", "65536", "ASM_DATA", false),
        ("NEXT, DEC -32769", "-32769", "ASM_DATA", false),
        ("NEXT: HEX 0x10000", "0x10000", "ASM_RANGE", false),
        ("NEXT: HEX 0xG", "0xG", "ASM_ADDRESS", false),
    ];
    for (body, token, code, numeric) in rows {
        let row=format!("\u{2003}\t{body} ; comment");
        let column=row[..row.find(token).unwrap()].chars().count()+1;
        for sep in ["\n", "\r\n", "\r"] {
            let input=format!("\u{feff}# notes{sep}{row}{sep}HLT");
            let error=assemble_program(&input).unwrap_err();
            assert_eq!((error.code,error.line,error.column),(code,2,Some(column)), "{body}");
            if numeric {
                let error=encode_listing(&input).unwrap_err();
                assert_eq!((error.code,error.line,error.column),(code,2,Some(column)), "{body}");
            }
            for mode in [ReverseMode::Compact,ReverseMode::Timed,ReverseMode::Execution,ReverseMode::Untimed,ReverseMode::Addressed] {
                let error=assembly_to_rtl(&input,mode).unwrap_err();
                assert_eq!((error.code,error.line,error.column),(code,2,column), "{body}");
            }
        }
    }

    assert_eq!(assemble_program("ORG FFE\nLDA I 0xFFF\nHLT").unwrap().words[0].word,0xAFFF);
    let valid=assemble_program("HLT\nNEG, DEC -32768\nMAX: HEX FFFF\nLAST, DEC 65535").unwrap();
    assert_eq!(valid.words.iter().map(|w|w.word).collect::<Vec<_>>(),vec![0x7001,0x8000,0xFFFF,0xFFFF]);
    let invalid=assemble_program("ORG FFF\nCLA\nHLT").unwrap_err();
    assert_eq!((invalid.code,invalid.line,invalid.column),("ASM_RANGE",3,None));
}

#[test]
fn symbolic_label_diagnostics_locate_the_declaration_without_accepting_bad_source() {
    let cases = [
        ("\u{feff}2bad, HLT", "ASM_LABEL", 1, 1),
        ("\u{2003}\tHLT: INC", "ASM_LABEL", 1, 3),
        ("  bad 😀 name\t , INC", "ASM_LABEL", 1, 3),
        ("\t: HLT", "ASM_LABEL", 1, 2),
        ("# preface\r\n\tentry, ORG 100", "ASM_LABEL", 2, 2),
        ("entry: INC\r\u{2003}ENTRY , HLT", "ASM_DUPLICATE_LABEL", 2, 2),
        ("start, INC\r\nentry: HLT\r  EnTrY:", "ASM_DUPLICATE_LABEL", 3, 3),
    ];
    for (source, code, line, column) in cases {
        let diagnostic = assemble_program(source).unwrap_err();
        assert_eq!((diagnostic.code, diagnostic.line, diagnostic.column), (code, line, Some(column)), "{source:?}");
        for mode in [ReverseMode::Compact, ReverseMode::Addressed] {
            let diagnostic = assembly_to_rtl(source, mode).unwrap_err();
            assert_eq!((diagnostic.code, diagnostic.line, diagnostic.column), (code, line, column), "{source:?}");
        }
    }
    let valid = "entry: INC\r\n LDA ENTRY\r final, HLT";
    let p = assemble_program(valid).unwrap();
    assert_eq!(p.words.iter().map(|w| w.word).collect::<Vec<_>>(), [0x7020, 0x2000, 0x7001]);
    assert_eq!(assembly_to_rtl(valid, ReverseMode::Addressed).unwrap().blocks.len(), 3);
}

#[test]
fn assembly_instruction_faults_point_at_the_original_mnemonic_or_extra_operand() {
    let cases = [
        ("\u{feff}MOV AC", "ASM_OPCODE", 1, 1, true),
        ("# note\r\n\u{2003}\tWAT 123", "ASM_OPCODE", 2, 3, true),
        ("CLA\r\tHLT\u{0085}0 ; note", "ASM_OPERAND", 2, 6, true),
        ("ORG 100\r NEXT: \u{2003}MÖV 19", "ASM_OPCODE", 2, 9, false),
        ("\u{feff}ORG 100\n\tENTRY, HLT  12 / note", "ASM_OPERAND", 2, 14, false),
        ("LDA I I", "ASM_OPERAND", 1, 7, true),
        ("LDA 300 I I", "ASM_OPERAND", 1, 11, true),
    ];
    for (source, code, line, column, numeric) in cases {
        let diagnostic = assemble_program(source).unwrap_err();
        assert_eq!((diagnostic.code, diagnostic.line, diagnostic.column), (code, line, Some(column)), "{source:?}");
        if numeric {
            let diagnostic = encode_listing(source).unwrap_err();
            assert_eq!((diagnostic.code, diagnostic.line, diagnostic.column), (code, line, Some(column)), "{source:?}");
        }
        let diagnostic = assembly_to_rtl(source, ReverseMode::Compact).unwrap_err();
        assert_eq!((diagnostic.code, diagnostic.line, diagnostic.column), (code, line, column), "{source:?}");
    }
    for source in ["LDA", "LDA I"] {
        let numeric = encode_listing(source).unwrap_err();
        let symbol = assemble_program(source).unwrap_err();
        assert_eq!((numeric.code,numeric.column),("ASM_OPERAND",None));
        assert_eq!((symbol.code,symbol.column),("ASM_OPERAND",None));
    }
}
