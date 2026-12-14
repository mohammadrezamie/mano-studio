//! Localized numeric entry must never rewrite labels or diagnostic coordinates.
use mano_core::assembly::{assemble_program, encode_listing};
use mano_core::rtl::{assembly_to_program_rtl, assembly_to_rtl, rtl_program_to_assembly, ReverseMode};

#[test]
fn all_memory_opcodes_and_address_digits_in_both_input_methods() {
    let forms = [
        ("0123456789", "ASCII"),
        ("۰۱۲۳۴۵۶۷۸۹", "Persian"),
        ("٠١٢٣٤٥٦٧٨٩", "Arabic-Indic"),
    ];
    for (digits, _) in forms {
        let map: Vec<char> = digits.chars().collect();
        for (op, name) in ["AND", "ADD", "LDA", "STA", "BUN", "BSA", "ISZ"].iter().enumerate() {
            for addr in [0u16, 1, 0x09a, 0x123, 0xabc, 0xfff] {
                let hex = format!("0x{addr:03X}");
                let local: String = hex.chars().map(|c| match c.to_digit(10) {
                    Some(i) => map[i as usize],
                    None => c,
                }).collect();
                for (line, indirect) in [
                    (format!("{name} {local}"), false),
                    (format!("{name} I {local}"), true),
                    (format!("{name} {local} I"), true),
                ] {
                    let expected = ((op as u16) << 12) | addr | if indirect { 0x8000 } else { 0 };
                    assert_eq!(encode_listing(&line).unwrap()[0].word, expected, "{line}");
                    assert_eq!(assemble_program(&line).unwrap().words[0].word, expected, "{line}");
                    let reverse = assembly_to_rtl(&line, ReverseMode::Addressed).unwrap();
                    assert_eq!(reverse.blocks[0].word, expected, "{line}");
                }
            }
        }
    }
}

#[test]
fn directives_and_program_interchange_preserve_every_word() {
    let source = "ORG ۱۰۰\nSTART, LDA VALUE\nADD I ۱۰۵\nHLT\nVALUE, DEC -۱۲۳\nHEX F٠۱a\nDEC ۶۵۵۳۵\nEND";
    let p = assemble_program(source).unwrap();
    let expected = [(0x100,0x2103),(0x101,0x9105),(0x102,0x7001),
                    (0x103,0xff85),(0x104,0xf01a),(0x105,0xffff)];
    assert_eq!(p.entry, 0x100);
    assert_eq!(p.words.iter().map(|w| (w.address,w.word)).collect::<Vec<_>>(), expected);
    let rtl = assembly_to_program_rtl(source).unwrap();
    assert_eq!(rtl.data_words, 3);
    let restored = rtl_program_to_assembly(&rtl.rtl).unwrap();
    let image = assemble_program(&restored.assembly).unwrap();
    assert_eq!(image.entry,p.entry);
    assert_eq!(image.words.iter().map(|w|(w.address,w.word)).collect::<Vec<_>>(), expected);
}

#[test]
fn localized_numeric_intent_does_not_alias_ascii_labels() {
    let p = assemble_program("ORG ۱۰۰\nBUN A1\nA1, HLT\nEND").unwrap();
    assert_eq!(p.words[0].word,0x4101);
    assert_eq!(assemble_program("ORG ۱۰۰\nBUN A۱\nA1, HLT").unwrap_err().code,"ASM_ADDRESS");
    assert_eq!(assemble_program("A۱, HLT").unwrap_err().code,"ASM_LABEL");
    assert_eq!(encode_listing("LDA A۱").unwrap_err().code,"ASM_ADDRESS");
    assert_eq!(encode_listing("LDA 0xA۱").unwrap()[0].word,0x20a1);
    assert_eq!(encode_listing("LDA ۱a").unwrap()[0].word,0x201a);
    assert_eq!(encode_listing("LDA X").unwrap_err().code,"ASM_UNRESOLVED");
    assert_eq!(encode_listing("LDA ۱۰۰۰").unwrap_err().code,"ASM_RANGE");
    assert_eq!(assemble_program("ORG ۱۰۰۰\nCLA").unwrap_err().code,"ASM_RANGE");
    assert_eq!(assemble_program("CLA\nDEC -۳۲۷۶۹").unwrap_err().code,"ASM_DATA");
    assert_eq!(assemble_program("CLA\nDEC ۶۵۵۳۶").unwrap_err().code,"ASM_DATA");
    assert_eq!(encode_listing("LDA 1２").unwrap_err().code,"ASM_ADDRESS");
}

#[test]
fn malformed_localized_operands_keep_physical_diagnostic_columns() {
    let e = encode_listing("  LDA I ۱G").unwrap_err();
    assert_eq!((e.line,e.column,e.code),(1,Some(9),"ASM_ADDRESS"));
    let e = assemble_program("ORG ۱۰۰\n  START, LDA I ۱G").unwrap_err();
    assert_eq!((e.line,e.column,e.code),(2,Some(16),"ASM_ADDRESS"));
    let e = assemble_program("CLA\n  HEX ۱G").unwrap_err();
    assert_eq!((e.line,e.column,e.code),(2,Some(7),"ASM_ADDRESS"));
}
