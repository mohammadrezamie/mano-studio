use mano_core::assembly::{assemble_program, encode_listing};
use mano_core::rtl::{assembly_to_program_rtl, assembly_to_rtl, ReverseMode};

#[test]
fn punctuation_in_numeric_listings_never_shifts_the_diagnostic_as_a_label() {
    for sep in ["\n", "\r\n", "\r"] {
        for (marked, code) in [
            ("\tLDA |0x10:20 ; punctuation is part of the operand", "ASM_ADDRESS"),
            ("\u{2003}ADD I |100,200 / punctuation is part of the address", "ASM_ADDRESS"),
            (" BUN 123 I |: ; extra token", "ASM_OPERAND"),
            ("\u{2003}AND 010 |, / extra token", "ASM_OPERAND"),
            (" LDA |1000 I ; too large", "ASM_RANGE"),
            ("\tSTA I |X / unresolved", "ASM_UNRESOLVED"),
        ] {
            let (left, right) = marked.split_once('|').unwrap();
            let input = format!("\u{feff}CLA{sep}{left}{right}{sep}HLT");
            let error = encode_listing(&input).unwrap_err();
            assert_eq!(
                (error.code, error.line, error.column),
                (code, 2, Some(left.chars().count() + 1)),
                "{marked:?}"
            );
        }
    }
}

#[test]
fn overlapping_segments_point_to_the_rejected_instruction_in_both_converters() {
    for sep in ["\n", "\r\n", "\r"] {
        for marked in [
            "\t|HLT ; repeated location",
            "\u{2003}NEXT, |CLA / repeated location",
            " NEXT:\t|HEX AAAA # repeated location",
        ] {
            let (left, right) = marked.split_once('|').unwrap();
            let input = format!("ORG 100{sep}CLA{sep}ORG 100{sep}{left}{right}");
            let column = left.chars().count() + 1;
            let assembled = assemble_program(&input).unwrap_err();
            let reverse = assembly_to_rtl(&input, ReverseMode::Compact).unwrap_err();
            let program = assembly_to_program_rtl(&input).unwrap_err();
            assert_eq!((assembled.code, assembled.line, assembled.column), ("ASM_OVERLAP", 4, Some(column)));
            assert_eq!((reverse.code, reverse.line, reverse.column), ("ASM_OVERLAP", 4, column));
            assert_eq!((program.code, program.line, program.column), ("ASM_OVERLAP", 4, column));
        }
    }
}

#[test]
fn punctuation_in_operands_does_not_turn_mnemonics_into_labels() {
    for sep in ["\n", "\r\n", "\r"] {
        for (marked, code) in [
            ("\tLDA |0x10:20 ; punctuation is part of the operand", "ASM_ADDRESS"),
            ("\u{2003}ADD I |100,200 / punctuation is part of the address", "ASM_ADDRESS"),
            (" BUN 123 I |: ; extra token", "ASM_OPERAND"),
            ("\u{2003}AND 010 |, / extra token", "ASM_OPERAND"),
            ("\tNEXT: LDA I |100,200 ; a real label precedes the malformed operand", "ASM_ADDRESS"),
            ("\tNEXT, STA |0x10:20 I ; real textbook label", "ASM_ADDRESS"),
            ("\tORG |100:200 / malformed directive address", "ASM_ADDRESS"),
            ("\u{2003}DEC |4,5 ; malformed data", "ASM_DATA"),
            ("\u{2003}HLT |extra,word ; unexpected operand", "ASM_OPERAND"),
        ] {
            let (left, right) = marked.split_once('|').unwrap();
            let input = format!("\u{feff}CLA{sep}{left}{right}{sep}HLT");
            let column = left.chars().count() + 1;
            let assembled = assemble_program(&input).unwrap_err();
            assert_eq!((assembled.code, assembled.line, assembled.column), (code, 2, Some(column)), "{marked:?}");
            let program = assembly_to_program_rtl(&input).unwrap_err();
            assert_eq!((program.code, program.line, program.column), (code, 2, column), "{marked:?}");
            for mode in [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Addressed] {
                let reverse = assembly_to_rtl(&input, mode).unwrap_err();
                assert_eq!((reverse.code, reverse.line, reverse.column), (code, 2, column), "{marked:?}");
            }
        }
    }
}

#[test]
fn reserved_and_malformed_label_diagnostics_remain_distinct() {
    for (input, column) in [
        ("\tLDA : HLT", 2),
        ("\u{2003}END, CLA", 2),
        ("  bad 😀 name, HLT", 3),
        ("\t: HLT", 2),
    ] {
        let assembly = assemble_program(input).unwrap_err();
        let reverse = assembly_to_rtl(input, ReverseMode::Compact).unwrap_err();
        assert_eq!((assembly.code, assembly.line, assembly.column), ("ASM_LABEL", 1, Some(column)));
        assert_eq!((reverse.code, reverse.line, reverse.column), ("ASM_LABEL", 1, column));
    }
    let input = "ORG 100\rLDA VALUE I\rHLT\rVALUE: HEX 000F / punctuation in comments: ignored, safely\rEND";
    let out = assemble_program(input).unwrap();
    assert_eq!(out.words.iter().map(|x| (x.address, x.word)).collect::<Vec<_>>(),
        [(0x100, 0xA102), (0x101, 0x7001), (0x102, 0x000F)]);
    let reverse = assembly_to_rtl(input, ReverseMode::Compact).unwrap();
    assert_eq!(reverse.blocks.iter().map(|x| x.assembly.as_str()).collect::<Vec<_>>(), ["LDA I 102", "HLT"]);
    assert_eq!(reverse.data_words, 1);
}

#[test]
fn malformed_addresses_are_not_reported_as_undeclared_labels() {
    for sep in ["\n", "\r\n", "\r"] {
        for (marked, code) in [
            ("\tNEXT: LDA I |100،200 ; Persian comma is not a label character", "ASM_ADDRESS"),
            ("\u{2003}NEXT, STA |0x10：20 I / full-width colon", "ASM_ADDRESS"),
            (" NEXT:\tBUN |12?3 # malformed numeric operand", "ASM_ADDRESS"),
            ("\tNEXT, ISZ |bad-name ; illegal label spelling", "ASM_ADDRESS"),
            (" NEXT: ADD I |مقدار ; the documented label alphabet is ASCII", "ASM_ADDRESS"),
            (" NEXT: ADD |ThisLabelHasMoreThanThirtyTwoLettersX", "ASM_ADDRESS"),
            (" NEXT: ADD |MISSING_LABEL", "ASM_UNDEFINED_LABEL"),
            (" NEXT: LDA |X", "ASM_UNRESOLVED"),
            (" NEXT: AND |0x1000", "ASM_RANGE"),
        ] {
            let (left, right) = marked.split_once('|').unwrap();
            let input = format!("\u{feff}ORG 010{sep}{left}{right}{sep}HLT{sep}END");
            let column = left.chars().count() + 1;
            let assembled = assemble_program(&input).unwrap_err();
            assert_eq!((assembled.code, assembled.line, assembled.column), (code, 2, Some(column)), "{marked:?}");
            let program = assembly_to_program_rtl(&input).unwrap_err();
            assert_eq!((program.code, program.line, program.column), (code, 2, column), "{marked:?}");
            let reverse = assembly_to_rtl(&input, ReverseMode::Compact).unwrap_err();
            assert_eq!((reverse.code, reverse.line, reverse.column), (code, 2, column), "{marked:?}");
        }
    }
}

#[test]
fn reserved_nonhexadecimal_words_are_invalid_addresses_not_undefined_labels() {
    // Mnemonics plus directives that cannot also spell a hexadecimal address.
    // I and X are grammar markers and are checked separately below.
    let reserved = [
        "AND", "LDA", "STA", "BUN", "BSA", "ISZ", "CLA", "CLE", "CMA", "CME", "CIR",
        "CIL", "INC", "SPA", "SNA", "SZA", "SZE", "HLT", "INP", "OUT", "SKI", "SKO",
        "ION", "IOF", "ORG", "HEX", "END",
    ];
    for sep in ["\n", "\r\n", "\r"] {
        for (prefix, postfix) in [
            ("\tNEXT:\u{2003}LDA ", ""),
            ("\u{2003}NEXT,\tLDA I ", ""),
            ("\tNEXT: LDA ", " I"),
        ] {
            for word in reserved.iter().map(|word| (word.to_ascii_lowercase(), "ASM_ADDRESS"))
                .chain([("MISSING_LABEL".to_owned(), "ASM_UNDEFINED_LABEL"), ("X".to_owned(), "ASM_UNRESOLVED")]) {
                let (operand, code) = word;
                let input = format!("ORG 100{sep}{prefix}{operand}{postfix}{sep}HLT{sep}END");
                let col = prefix.chars().count() + 1;
                let assembly = assemble_program(&input).unwrap_err();
                assert_eq!((assembly.code, assembly.line, assembly.column), (code, 2, Some(col)), "{input:?}");
                let program = assembly_to_program_rtl(&input).unwrap_err();
                assert_eq!((program.code, program.line, program.column), (code, 2, col), "{input:?}");
                for mode in [ReverseMode::Compact, ReverseMode::Timed, ReverseMode::Addressed] {
                    let reverse = assembly_to_rtl(&input, mode).unwrap_err();
                    assert_eq!((reverse.code, reverse.line, reverse.column), (code, 2, col), "{input:?}");
                }
            }
        }
    }

    // ADD and DEC are reserved declaration names, but still legal hex literals.
    // A genuine declared label keeps priority over an unprefixed hex literal.
    let input = "ORG 100\nLDA ADD\nLDA I DEC\nLDA CAFE\nHLT\nCAFE: HEX 0\nEND";
    let p = assemble_program(input).unwrap();
    assert_eq!(p.words.iter().map(|word| word.word).collect::<Vec<_>>(), [0x2ADD, 0xADEC, 0x2104, 0x7001, 0]);
}
