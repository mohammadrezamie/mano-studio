//! Independently specified Mano bit selectors (Chapter 5). Not generated
//! from the production decoder or machine-word table.
use mano_core::rtl::{translate_auto,translate_timed};

const ROWS:&[(&str,u8,&str,&str)]=&[
    ("D7I'",11,"AC ← 0, SC ← 0","CLA"),
    ("D7I'",10,"E ← 0, SC ← 0","CLE"),
    ("D7I'",9,"AC ← AC', SC ← 0","CMA"),
    ("D7I'",8,"E ← E', SC ← 0","CME"),
    ("D7I'",7,"AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0","CIR"),
    ("D7I'",6,"AC ← SHL AC, AC(0) ← E, E ← AC(15), SC ← 0","CIL"),
    ("D7I'",5,"AC ← AC + 1, SC ← 0","INC"),
    ("D7I'",4,"IF (AC(15) = 0) THEN (PC ← PC + 1), SC ← 0","SPA"),
    ("D7I'",3,"IF (AC(15) = 1) THEN (PC ← PC + 1), SC ← 0","SNA"),
    ("D7I'",2,"IF (AC = 0) THEN (PC ← PC + 1), SC ← 0","SZA"),
    ("D7I'",1,"IF (E = 0) THEN (PC ← PC + 1), SC ← 0","SZE"),
    ("D7I'",0,"S ← 0, SC ← 0","HLT"),
    ("D7I",11,"AC(0-7) ← INPR, FGI ← 0, SC ← 0","INP"),
    ("D7I",10,"OUTR ← AC(0-7), FGO ← 0, SC ← 0","OUT"),
    ("D7I",9,"IF (FGI = 1) THEN (PC ← PC + 1), SC ← 0","SKI"),
    ("D7I",8,"IF (FGO = 1) THEN (PC ← PC + 1), SC ← 0","SKO"),
    ("D7I",7,"IEN ← 1, SC ← 0","ION"),
    ("D7I",6,"IEN ← 0, SC ← 0","IOF"),
];

fn prefix(group:&str,bit:u8)->String{
    format!("{group}T3{}B{bit}",if group=="D7I'"{"r"}else{"p"})
}

fn accepted(source:&str,expected:&str){
    let out=translate_timed(source).unwrap_or_else(|e|panic!("{source}: {e:?}"));
    assert_eq!(out.len(),1);
    assert_eq!(out[0].assembly(),expected);
    let auto=translate_auto(source).unwrap();
    assert_eq!(auto.len(),1);
    assert_eq!(auto[0].assembly,expected);
    assert_eq!(auto[0].line,out[0].line);
}

#[test]
fn all_18_instruction_bits_and_notation_variants(){
    let mut cases=0;
    for &(group,bit,body,expected) in ROWS{
        let label=prefix(group,bit);
        let canonical=format!("{label}: {body}");
        let unicode=label.chars().map(|c|match c{
            '0'=>'₀','1'=>'₁','2'=>'₂','3'=>'₃','4'=>'₄','5'=>'₅',
            '6'=>'₆','7'=>'₇','8'=>'₈','9'=>'₉','\''=>'′',other=>other,
        }).collect::<String>();
        for source in [
            canonical.clone(),
            canonical.to_ascii_lowercase().replace('←',"<-"),
            format!("  {unicode} : {} # note",body.replace('←',":=")),
            format!("T0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\nT2: AR ← IR(0-11), I ← IR(15), Decode IR\n{canonical}"),
        ]{
            accepted(&source,expected);
            cases+=1;
        }
    }
    assert_eq!(cases,72);
}

#[test]
fn all_wrong_bit_selectors_are_rejected(){
    let mut cases=0;
    for &(group,bit,body,_) in ROWS{
        for other in (0..=11).filter(|v|*v!=bit){
            let text=format!("{}: {body}",prefix(group,other));
            let expected=if group=="D7I"&&other<6{"RTL_CONTROL"}else{"RTL_DECODER_MISMATCH"};
            for e in [translate_timed(&text).unwrap_err(),translate_auto(&text).unwrap_err()]{
                assert_eq!((e.code,e.line),(expected,1),"{text}");
            }
            cases+=1;
        }
    }
    assert_eq!(cases,198);
}

#[test]
fn malformed_or_conflicting_selectors_are_never_ignored(){
    for source in [
        "D7I'T3rB12: AC ← 0, SC ← 0",
        "D7I'T3rB: AC ← 0, SC ← 0",
        "D7I'T3rB-1: AC ← 0, SC ← 0",
        "D7I'T3rB11rB10: AC ← 0, SC ← 0",
        "D7I'T3pB11: AC ← 0, SC ← 0",
        "D7IT3rB11: AC(0-7) ← INPR, FGI ← 0, SC ← 0",
        "D0T4rB11: DR ← M[AR]\nD0T5: AC ← AC & DR, SC ← 0",
        "T3rB11: AC ← 0, SC ← 0",
        "D7I'T4rB11: AC ← 0, SC ← 0",
        "D7I'T3rB11: AC ← 0",
        "D7I'T3rB11: AC ← 0, E ← 0, SC ← 0",
        "D7I'T3rB4: IF (AC(15) = 0) THEN (PC ← PC + 2), SC ← 0",
        "D7I'T3rB4: IF (AC(15) = 0) THEN (PC ← PC + 1], SC ← 0",
    ]{
        assert!(translate_timed(source).is_err(),"{source}");
        assert!(translate_auto(source).is_err(),"{source}");
    }
}
