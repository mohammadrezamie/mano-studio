use mano_core::{assembly::encode_listing, rtl::{translate_auto, translate_shorthand, translate_untimed}};

#[test]
fn compact_unit_increment_order_preserves_all_effective_address_words() {
    for indirect in [false, true] {
        for start in (0..4096u16).step_by(256) {
            let input = (start..start + 256).flat_map(|address| {
                let literal=format!("{address:03X}");
                let effective=if indirect {format!("M[{literal}]")} else {literal};
                let memory=format!("M[{effective}]");
                let save=format!("{memory} ← PC");
                let branch=format!("PC ← 1 + {effective}");
                let increment=format!("{memory} ← 1 + {memory}");
                [
                    format!("{save}, {branch}"),
                    format!("{branch}, {save}"),
                    format!("{increment}, IF {memory} = 0 THEN PC ← PC + 1"),
                    format!("{increment}, IF 0 = {memory} THEN PC ← PC + 1"),
                ]
            }).collect::<Vec<_>>().join("\r\n");
            let strict=translate_shorthand(&input).unwrap();
            let automatic=translate_auto(&input).unwrap();
            assert_eq!(automatic,translate_untimed(&input).unwrap());
            assert_eq!(automatic.len(),1024);
            let listing=automatic.iter().map(|line|line.assembly.as_str()).collect::<Vec<_>>().join("\n");
            let words=encode_listing(&listing).unwrap();
            for (index, word) in words.iter().enumerate() {
                let opcode=if index%4<2 {0x5000} else {0x6000};
                let expected=(if indirect {0x8000} else {0})|opcode|(start+(index/4) as u16);
                assert_eq!(word.word,expected);
                assert_eq!(strict[index].assembly(),automatic[index].assembly);
            }
        }
    }
}

#[test]
fn compact_reordered_unit_operand_does_not_infer_addresses_or_sequential_behavior() {
    for input in [
        "PC ← 1 + 100, M[101] ← PC",
        "M[M[100]] ← 1 + M[M[101]], IF M[M[100]] = 0 THEN PC ← PC + 1",
        "M[100] ← 1 + M[100], IF 0 = M[101] THEN PC ← PC + 1",
    ] {
        for error in [translate_shorthand(input).unwrap_err(),translate_auto(input).unwrap_err()]{
            assert_eq!(error.code,"RTL_ADDRESS_MISMATCH","{input}");
            assert_eq!(error.column,input[..input.find("101").unwrap()].chars().count()+1);
        }
    }
    for input in [
        "PC ← 1 + 100; M[100] ← PC",
        "PC ← 1 + M[100], M[100] ← PC",
        "PC ← 2 + 100, M[100] ← PC",
        "IF M[100] = 0 THEN PC ← PC + 1, M[100] ← 1 + M[100]",
        "M[100] ← 1 + M[100], IF M[100] = 1 THEN PC ← PC + 1",
        "M[100] ← 1 + M[100], IF M[100] = 0 THEN PC ← PC + 1, E ← 0",
    ]{
        assert!(translate_auto(input).is_err(),"{input}");
    }
}
