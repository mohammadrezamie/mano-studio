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
