//! Explicit numeric address bases: independent full 12-bit domain oracle.
use mano_core::rtl::{translate_auto,translate_shorthand,translate_guided,translate_auto_with_symbols};
use mano_core::assembly::assemble_program;

fn literal(a:u16,base:usize)->String{
    match base{
        0=>format!("HEX({a:X})"),1=>format!("DEC({a})"),
        2=>format!("BIN({a:b})"),3=>format!("OCT({a:o})"),_=>unreachable!(),
    }
}

fn forms(a:&str,indirect:bool)->[(&'static str,String);7]{
    let mem=if indirect{format!("M[M[{a}]]")}else{format!("M[{a}]")};
    let jump=if indirect{format!("M[{a}]")}else{a.to_owned()};
    [
        ("AND",format!("AC ← AC & {mem}")),
        ("ADD",format!("AC ← AC + {mem}")),
        ("LDA",format!("AC ← {mem}")),
        ("STA",format!("{mem} ← AC")),
        ("BUN",format!("PC ← {jump}")),
        ("BSA",format!("{mem} ← PC, PC ← {jump} + 1")),
        ("ISZ",format!("{mem} ← {mem} + 1, IF {mem} = 0 THEN PC ← PC + 1")),
    ]
}

#[test]
fn all_4096_addresses_four_explicit_radices_fourteen_memory_forms(){
    let mut count=0;
    for base in 0..4{
        for indirect in [false,true]{
            for start in (0..4096u16).step_by(128){
                let mut source=Vec::new();
                let mut expected=Vec::new();
                for a in start..start+128{
                    let value=literal(a,base);
                    for (op,body) in forms(&value,indirect){
                        source.push(if a%2==0{body}else{body.to_ascii_lowercase().replace('←',":=")});
                        expected.push(format!("{op} {}{a:03X}",if indirect{"I "}else{""}));
                        count+=1;
                    }
                }
                let text=source.join("\n");
                let strict=translate_shorthand(&text).unwrap_or_else(|e|panic!("base {base}, indirect {indirect}, start {start}: {e:?}"));
                let auto=translate_auto(&text).unwrap_or_else(|e|panic!("base {base}, indirect {indirect}, start {start}: {e:?}"));
                assert_eq!(strict.len(),expected.len());
                assert_eq!(auto.len(),expected.len());
                for (i,want) in expected.iter().enumerate(){
                    assert_eq!(&strict[i].assembly(),want);
                    assert_eq!(&auto[i].assembly,want);
                    assert_eq!((strict[i].line,auto[i].line),(i+1,i+1));
                }
            }
        }
    }
    assert_eq!(count,229_376);
}

#[test]
fn every_out_of_range_address_4096_through_4351_is_rejected(){
    let mut count=0;
    for a in 4096..4352{
        for base in 0..4{
            let value=literal(a,base);
            for source in [format!("AC ← M[{value}]"),format!("PC ← M[{value}]")]{
                assert_eq!(translate_shorthand(&source).unwrap_err().code,"ADDRESS_RANGE","{source}");
                assert_eq!(translate_auto(&source).unwrap_err().code,"ADDRESS_RANGE","{source}");
                count+=1;
            }
        }
    }
    assert_eq!(count,2048);
}

#[test]
fn preserve_hex_and_resolve_explicit_mixed_bases_without_guessing(){
    for (source,want) in [
        ("AC ← M[100]","LDA 100"),
        ("AC ← M[0B10]","LDA B10"),
        ("AC ← M[0D10]","LDA D10"),
        ("AC ← M[0xAC]","LDA 0AC"),
        ("AC ← M[HEX(AC)]","LDA 0AC"),
        ("AC ← M[DEC(100)]","LDA 064"),
        ("AC ← M(BIN(1100100))","LDA 064"),
        ("AC ← M[ OCT ( 144 ) ]","LDA 064"),
        ("M[DEC(100)] ← PC, PC ← HEX(64) + 1","BSA 064"),
        ("M[BIN(1100100)] ← M[OCT(144)] + 1, IF M[HEX(64)] = 0 THEN PC ← PC + 1","ISZ 064"),
    ]{
        assert_eq!(translate_auto(source).unwrap()[0].assembly,want,"{source}");
        assert_eq!(translate_shorthand(source).unwrap()[0].assembly(),want,"{source}");
    }
    let p=assemble_program("ORG 100\nHLT\nORG 300\nDECIMAL, DEC 0\nEND").unwrap();
    assert_eq!(translate_auto_with_symbols("AC ← M[DECIMAL]",&p).unwrap()[0].assembly,"LDA 300");
    assert_eq!(translate_auto_with_symbols("AC ← M[DEC(100)]",&p).unwrap()[0].assembly,"LDA 064");
    for source in [
        "AC ← M[DEC(A)]","AC ← M[BIN(102)]","AC ← M[OCT(8)]",
        "AC ← M[HEX(G)]","AC ← M[DEC()]","AC ← M[DEC(-1)]",
        "AC ← M[DEC(1 2)]","AC ← M[DEC(1+2)]","AC ← M[DEC(1_2)]",
        "AC ← M[DEC(12]]","AC ← M[DEC(12))]","AC ← M[DEC(0x10)]",
        "M[DEC(100)] ← PC, PC ← HEX(100) + 1",
        "M[DEC(100)] ← M[DEC(100)] + 1, IF M[HEX(100)] = 0 THEN PC ← PC + 1",
    ]{
        assert!(translate_shorthand(source).is_err(),"{source}");
        assert!(translate_auto(source).is_err(),"{source}");
    }
}

#[test]
fn guided_store_and_explicit_scratch_share_address_interpretation(){
    for (value,expected) in [("DEC(100)","064"),("HEX(100)","100"),("BIN(100)","004"),("OCT(100)","040")]{
        for target in [format!("M[{value}]"),format!("M({value})")]{
            let source=format!("{target} ← 1");
            let r=translate_guided(&source).unwrap_or_else(|e|panic!("{source}: {e:?}"));
            assert_eq!(r.guidance,Some("MANO_SEQUENCE_STORE_CLOBBERS_AC"));
            assert_eq!(r.lines.iter().map(|l|l.assembly.clone()).collect::<Vec<_>>(),vec!["CLA".to_owned(),"INC".to_owned(),format!("STA {expected}")]);
            let source=format!("AC ← AC * 3 USING {target}");
            let r=translate_guided(&source).unwrap_or_else(|e|panic!("{source}: {e:?}"));
            assert!(r.guidance.is_some());
            assert!(r.lines.iter().any(|l|l.assembly==format!("STA {expected}")));
            assert!(r.lines.iter().filter(|l|l.assembly.starts_with("ADD ")).all(|l|l.assembly==format!("ADD {expected}")));
        }
    }
    for source in ["M[DEC(4096)] ← 1","M[BIN(2)] ← 1","M[M[DEC(100)]] ← 1",
        "M(DEC(12]) ← 1","AC ← AC * 3 USING M[OCT(10000)]"]{
        assert!(translate_guided(source).is_err(),"{source}");
    }
}

#[test]
fn adjacent_address_wrappers_stay_separate_and_invalid() {
    // Every wrapper is valid by itself, but none of the converters may
    // collapse adjacent operands into a valid single address.
    let malformed = format!("# preceding comment\nAC ← M[{}]", "HEX(1) DEC(1) BIN(1) OCT(1) ".repeat(512));
    for error in [translate_shorthand(&malformed).unwrap_err(), translate_auto(&malformed).unwrap_err()] {
        assert_eq!(error.line, 2);
    }
    let bad_digit = "AC ← M[BIN(2)]";
    let error = translate_shorthand(bad_digit).unwrap_err();
    assert_eq!((error.line, error.column, error.code), (1, 8, "RTL_ADDRESS"));
}
