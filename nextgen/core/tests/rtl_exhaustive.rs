//! Exhaustive address-domain tests and deterministic semantic mutations.
//! Each expected opcode and address is constructed independently of the parser.
use mano_core::rtl::{translate_auto,translate_shorthand,translate_timed};

fn numeric_forms(a:&str,indirect:bool)->[( &'static str,String);7]{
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
fn exhaustive_all_4096_addresses_for_every_memory_form(){
    let mut cases=0;
    for indirect in [false,true]{
        // Batch 256 addresses per document to exercise full parsing, not only
        // a private matcher. Every address/opcode/mode pair occurs exactly once.
        for start in (0..4096u16).step_by(256){
            let mut input=Vec::new();let mut expected=Vec::new();
            for a in start..start+256{
                let hex=format!("{a:03X}");
                let literal=if a%2==0{hex.clone()}else{format!("0x{hex}")};
                for (opcode,raw) in numeric_forms(&literal,indirect){
                    let raw=match a%4{
                        0=>raw,
                        1=>raw.to_ascii_lowercase().replace("←","<-"),
                        2=>raw.replace('[',"(").replace(']',")").replace("←",":="),
                        _=>raw.replace("←","⟵").replace(" ","\t"),
                    };
                    input.push(raw);
                    expected.push(format!("{opcode} {}{hex}",if indirect{"I "}else{""}));
                    cases+=1;
                }
            }
            let source=input.join("\n");
            let strict=translate_shorthand(&source).unwrap_or_else(|e|panic!("start={start:X}, indirect={indirect}: {e:?}"));
            let auto=translate_auto(&source).unwrap_or_else(|e|panic!("start={start:X}, indirect={indirect}: {e:?}"));
            assert_eq!(strict.len(),expected.len());
            assert_eq!(auto.len(),expected.len());
            for (i,want) in expected.iter().enumerate(){
                assert_eq!(&strict[i].assembly(),want,"strict address batch {start:X}, row {i}");
                assert_eq!(&auto[i].assembly,want,"auto address batch {start:X}, row {i}");
                assert_eq!(strict[i].line,i+1);
                assert_eq!(auto[i].line,i+1);
            }
        }
    }
    assert_eq!(cases,57_344);
}

#[test]
fn exhaustive_bsa_isz_repeated_address_mismatch(){
    let mut count=0;
    for a in 0..4096u16{
        let b=(a+1)&0xfff;
        for indirect in [false,true]{
            let x=format!("{a:03X}");let y=format!("{b:03X}");
            let m=if indirect{format!("M[M[{x}]]")}else{format!("M[{x}]")};
            let n=if indirect{format!("M[M[{y}]]")}else{format!("M[{y}]")};
            let j=if indirect{format!("M[{y}]")}else{y};
            for raw in [
                format!("{m} ← PC, PC ← {j} + 1"),
                format!("{m} ← {m} + 1, IF {n} = 0 THEN PC ← PC + 1"),
            ]{
                let error=translate_auto(&raw).expect_err("mismatched operands must never emit assembly");
                assert_eq!(error.code,"RTL_ADDRESS_MISMATCH","{raw}: {error:?}");
                assert_eq!(error.line,1);
                count+=1;
            }
        }
    }
    assert_eq!(count,16_384);
}

#[test]
fn semantic_mutation_changes_meaning_or_rejects_not_guesses(){
    // A changed bit/flag can legitimately mean another standard instruction.
    for (before,after,want_before,want_after) in [
        ("T3: IF AC(15) = 0 THEN PC ← PC + 1, SC ← 0","T3: IF AC(15) = 1 THEN PC ← PC + 1, SC ← 0","SPA","SNA"),
        ("T3: IEN ← 1, SC ← 0","T3: IEN ← 0, SC ← 0","ION","IOF"),
        ("T3: IF FGI = 1 THEN PC ← PC + 1, SC ← 0","T3: IF FGO = 1 THEN PC ← PC + 1, SC ← 0","SKI","SKO"),
        ("T4: DR ← M[AR]\nT5: AC ← DR, SC ← 0","T4: DR ← M[AR]\nT5: AC ← AC & DR, SC ← 0","LDA X","AND X"),
    ]{
        assert_eq!(translate_timed(before).unwrap()[0].assembly(),want_before);
        assert_eq!(translate_timed(after).unwrap()[0].assembly(),want_after);
    }
    let raw=include_str!("../../../examples/textbook_decoder_qualified.rtl");
    let answers=include_str!("../../../examples/textbook_decoder_qualified.asm");
    let mut blocks=Vec::<Vec<&str>>::new();
    for line in raw.lines().filter(|l|!l.trim().is_empty()){
        if line.starts_with("T0:"){blocks.push(Vec::new());}
        blocks.last_mut().unwrap().push(line);
    }
    assert_eq!(blocks.len(),32);
    let mut accepted=0;let mut rejected=0;
    for (block,answer) in blocks.iter().zip(answers.lines()){
        // Reorder all independent transfers within each parallel microstep.
        // Keep the steps, conditions and reset membership unchanged.
        let reversed=block.iter().map(|line|{
            let (head,body)=line.split_once(':').unwrap();
            let parts=body.split(',').map(str::trim).rev().collect::<Vec<_>>();
            format!("{head}: {}",parts.join(", "))
        }).collect::<Vec<_>>().join("\n");
        assert_eq!(translate_timed(&reversed).unwrap()[0].assembly(),answer);
        accepted+=1;
        let original=block.join("\n");
        // Missing reset, extra conflicting transfer, duplicate reset, corrupted
        // register name, out-of-range timing and invalid syntax are all faults.
        let mutations=[
            original.replace(", SC ← 0",""),
            format!("{original}, AC ← 123"),
            format!("{original}, SC ← 0"),
            original.replacen("AR ← PC","AR ← P C",1),
            original.replacen("T0:","T16:",1),
            format!("{original} ?"),
        ];
        for mutation in mutations{
            let d=translate_auto(&mutation).expect_err("mutation must not become an unrelated instruction");
            assert!(d.line>=1&&d.line<=mutation.lines().count(),"{d:?}");
            rejected+=1;
        }
    }
    assert_eq!((accepted,rejected),(32,192));
}

#[test]
fn seeded_malformed_lexical_inputs_2048_cases(){
    // Reproducible, not a coverage-guided fuzzer. Insert a definitely invalid
    // token at varied locations in a valid single-line memory instruction.
    let mut seed=0x6A09E667u32;
    let mut seen=std::collections::BTreeSet::new();
    for i in 0..2048u16{
        seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;
        let hex=format!("{i:03X}");
        let mut raw=numeric_forms(&hex,i%2==1)[(seed as usize)%7].1.clone();
        let indices=raw.char_indices().map(|(pos,_)|pos).chain(std::iter::once(raw.len())).collect::<Vec<_>>();
        let position=indices[(seed.rotate_left(7) as usize)%indices.len()];
        raw.insert(position,match i%4{0=>'?',1=>'💥',2=>'@',_=>'\0'});
        assert!(seen.insert(raw.clone()));
        let error=translate_auto(&raw).expect_err("lexical corruption must fail closed");
        assert_eq!(error.code,"RTL_SYNTAX","case {i}: {error:?}");
        assert_eq!(error.line,1);
        assert_eq!(error.column,raw[..position].chars().count()+1,"case {i}");
    }
    assert_eq!(seen.len(),2048);
}

#[test]
fn shared_templates_are_thread_safe(){
    std::thread::scope(|scope|{
        for worker in 0..8u16{
            scope.spawn(move||{
                for i in 0..64u16{
                    let a=worker*64+i;
                    let raw=format!("AC ← M[{a:03X}]");
                    assert_eq!(translate_auto(&raw).unwrap()[0].assembly,format!("LDA {a:03X}"));
                }
            });
        }
    });
}
