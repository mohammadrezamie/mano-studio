use mano_core::{
    assembly::encode_listing,
    rtl::{translate_auto, translate_shorthand, translate_untimed},
};

#[test]
fn reversed_compact_branch_and_save_preserves_the_full_address_domain() {
    for indirect in [false, true] {
        for start in (0..4096u16).step_by(256) {
            let input = (start..start + 256)
                .map(|address| {
                    let literal = format!("{address:03X}");
                    if indirect {
                        format!("PC <- M[{literal}] + 1, M[M[HEX({literal})]] <- PC")
                    } else {
                        format!("PC := HEX({literal}) + 1, M[{literal}] := PC")
                    }
                })
                .collect::<Vec<_>>()
                .join("\r\n");
            let compact = translate_shorthand(&input).unwrap();
            let automatic = translate_auto(&input).unwrap();
            assert_eq!(automatic, translate_untimed(&input).unwrap());
            assert_eq!(compact.len(), 256);
            assert_eq!(automatic.len(), 256);
            let listing = automatic.iter().map(|instruction| instruction.assembly.as_str())
                .collect::<Vec<_>>().join("\n");
            let words = encode_listing(&listing).unwrap();
            for (index, address) in (start..start + 256).enumerate() {
                let expected = format!("BSA {}{address:03X}", if indirect { "I " } else { "" });
                assert_eq!(compact[index].line, index + 1);
                assert_eq!(automatic[index].line, index + 1);
                assert_eq!(compact[index].assembly(), expected);
                assert_eq!(automatic[index].assembly, expected);
                assert_eq!(words[index].word, (if indirect { 0xD000 } else { 0x5000 }) | address);
            }
        }
    }
}

#[test]
fn reversed_compact_io_requires_the_correct_transfer_and_flag() {
    for (input, expected, word) in [
        ("FGI ← 0, AC[۷:۰] ← INPR", "INP", 0xF800),
        ("FGO := 0, OUTR := AC(0-7)", "OUT", 0xF400),
    ] {
        let compact = translate_shorthand(input).unwrap();
        let automatic = translate_auto(input).unwrap();
        assert_eq!(automatic, translate_untimed(input).unwrap());
        assert_eq!(compact[0].assembly(), expected);
        assert_eq!(automatic[0].assembly, expected);
        assert_eq!(encode_listing(expected).unwrap()[0].word, word);
    }
    for input in [
        "FGO ← 0, AC(0-7) ← INPR",
        "FGI ← 0, OUTR ← AC(0-7)",
        "FGO ← 1, OUTR ← AC(0-7)",
        "FGI ← 0; AC(0-7) ← INPR",
        "FGI ← 0, AC(0-7) ← INPR, FGI ← 0",
        "PC ← 100 + 1; M[100] ← PC",
        "PC ← M[100] + 1, M[100] ← PC",
        "PC ← 100, M[100] ← PC",
        "PC ← 100 + 1, M[100] ← PC, E ← 0",
    ] {
        assert!(translate_shorthand(input).is_err(), "{input}");
        assert!(translate_auto(input).is_err(), "{input}");
    }
    for input in [
        "PC ← 100 + 1, M[101] ← PC",
        "PC ← M[100] + 1, M[M[101]] ← PC",
    ] {
        let column = input[..input.find("101").unwrap()].chars().count() + 1;
        for error in [translate_shorthand(input).unwrap_err(), translate_auto(input).unwrap_err()] {
            assert_eq!((error.code, error.line, error.column), ("RTL_ADDRESS_MISMATCH", 1, column));
        }
    }
}
