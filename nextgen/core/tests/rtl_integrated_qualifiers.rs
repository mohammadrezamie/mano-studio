//! Integration of explicit instruction-bit selectors with independently
//! declared machine words. Neither metadata nor the selector may override
//! contradictory transfers. Verify the public addressed and auto entrypoints.
use mano_core::rtl::{translate_timed,translate_auto,translate_guided};
use mano_core::assembly::encode_listing;

const CASES:&[(&str,u16,&str)]=&[
    ("CLA",0x7800,"D7I'T3rB11: AC ← 0, SC ← 0"),
    ("CLE",0x7400,"D7I'T3rB10: E ← 0, SC ← 0"),
    ("CMA",0x7200,"D7I'T3rB9: AC ← AC', SC ← 0"),
    ("CME",0x7100,"D7I'T3rB8: E ← E', SC ← 0"),
    ("CIR",0x7080,"D7I'T3rB7: AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0"),
    ("CIL",0x7040,"D7I'T3rB6: AC ← SHL AC, AC(0) ← E, E ← AC(15), SC ← 0"),
    ("INC",0x7020,"D7I'T3rB5: AC ← AC + 1, SC ← 0"),
    ("SPA",0x7010,"D7I'T3rB4: IF (AC(15) = 0) THEN (PC ← PC + 1), SC ← 0"),
    ("SNA",0x7008,"D7I'T3rB3: IF (AC(15) = 1) THEN (PC ← PC + 1), SC ← 0"),
    ("SZA",0x7004,"D7I'T3rB2: IF (AC = 0) THEN (PC ← PC + 1), SC ← 0"),
    ("SZE",0x7002,"D7I'T3rB1: IF (E = 0) THEN (PC ← PC + 1), SC ← 0"),
    ("HLT",0x7001,"D7I'T3rB0: S ← 0, SC ← 0"),
    ("INP",0xF800,"D7IT3pB11: AC(0-7) ← INPR, FGI ← 0, SC ← 0"),
    ("OUT",0xF400,"D7IT3pB10: OUTR ← AC(0-7), FGO ← 0, SC ← 0"),
    ("SKI",0xF200,"D7IT3pB9: IF (FGI = 1) THEN (PC ← PC + 1), SC ← 0"),
    ("SKO",0xF100,"D7IT3pB8: IF (FGO = 1) THEN (PC ← PC + 1), SC ← 0"),
    ("ION",0xF080,"D7IT3pB7: IEN ← 1, SC ← 0"),
    ("IOF",0xF040,"D7IT3pB6: IEN ← 0, SC ← 0"),
];

#[test]
fn explicit_selectors_and_metadata_agree_or_fail_closed(){
    let mut positive=0;
    let mut negative=0;
    for &(mnemonic,word,body) in CASES{
        let text=format!("#@mano-word {word:04X}\n{body}");
        let timed=translate_timed(&text).unwrap();
        let auto=translate_auto(&text).unwrap();
        assert_eq!(timed.len(),1);
        assert_eq!(auto.len(),1);
        assert_eq!(timed[0].assembly(),mnemonic);
        assert_eq!(auto[0].assembly,mnemonic);
        assert_eq!((timed[0].line,auto[0].line),(2,2));
        assert_eq!(encode_listing(&auto[0].assembly).unwrap()[0].word,word);
        positive+=1;
        for &(_,wrong,_) in CASES{
            if wrong==word{continue;}
            let text=format!("#@mano-word {wrong:04X}\n{body}");
            assert_eq!(translate_timed(&text).unwrap_err().code,"RTL_WORD_MISMATCH");
            assert_eq!(translate_auto(&text).unwrap_err().code,"RTL_WORD_MISMATCH");
            assert_eq!(translate_guided(&text).unwrap_err().code,"RTL_WORD_MISMATCH");
            negative+=1;
        }
    }
    assert_eq!((positive,negative),(18,306));
}

#[test]
fn numeric_operands_and_bit_selectors_do_not_relax_document_dialect(){
    let valid="AC ← M[DEC(100)]\nAC ← AC + M[BIN(1100101)]\nM[OCT(146)] ← AC\nS ← 0";
    let out=translate_auto(valid).unwrap().into_iter().map(|line|line.assembly).collect::<Vec<_>>().join("\n");
    assert_eq!(out,"LDA 064\nADD 065\nSTA 066\nHLT");
    assert_eq!(encode_listing(&out).unwrap().into_iter().map(|v|v.word).collect::<Vec<_>>(),[0x2064,0x1065,0x3066,0x7001]);
    for text in [
        "AC ← M[DEC(100)]\nD7I'T3rB11: AC ← 0, SC ← 0",
        "D7I'T3rB11: AC ← 0, SC ← 0\nAC ← M[DEC(100)]",
        "#@mano-word 2064\nAC ← M[DEC(100)]",
        "D7I'T3rB11: AC ← DEC(0), SC ← 0",
    ]{
        assert!(translate_auto(text).is_err(),"{text}");
        assert!(translate_guided(text).is_err(),"{text}");
    }
}
