use mano_core::{assembly::encode_listing,basic::{Computer,LoadError},rtl::translate_auto};
#[test]
fn literal_fixture_encoding_matches_all_32_forms(){
    let words=[0x0abc,0x1001,0x2000,0x3fff,0x4120,0x5120,0x6123,
        0x8abc,0x9001,0xa000,0xbfff,0xc120,0xd120,0xe123,
        0x7800,0x7400,0x7200,0x7100,0x7080,0x7040,0x7020,0x7010,
        0x7008,0x7004,0x7002,0x7001,0xf800,0xf400,0xf200,0xf100,0xf080,0xf040];
    let fixture=include_str!("fixtures/rtl-shorthand.tsv").lines().collect::<Vec<_>>();
    assert_eq!(fixture.len(),words.len());
    let source=fixture.iter().map(|l|l.split_once('\t').unwrap().0).collect::<Vec<_>>().join("\n");
    let assembly=translate_auto(&source).unwrap().into_iter().map(|l|l.assembly).collect::<Vec<_>>().join("\n");
    let encoded=encode_listing(&assembly).unwrap();
    assert_eq!(encoded.iter().map(|w|w.word).collect::<Vec<_>>(),words);
    for (i,w) in encoded.iter().enumerate(){assert_eq!(w.line,i+1);}
}
#[test]
fn all_57344_memory_words_in_both_indirect_notations(){
    let mnemonics=["AND","ADD","LDA","STA","BUN","BSA","ISZ"];
    let mut count=0;
    for (op,name) in mnemonics.into_iter().enumerate(){
        for indirect in [false,true]{
            let mut rows=Vec::new();
            for a in 0..4096u16{
                let literal=if a%2==0{format!("{a:03x}")}else{format!("0x{a:X}")};
                let row=if !indirect{format!("{name} {literal}")}
                    else if a%2==0{format!("{name} I {literal}")}
                    else{format!("{name} {literal} I")};
                rows.push(row);
            }
            let actual=encode_listing(&rows.join("\n")).unwrap();
            assert_eq!(actual.len(),4096);
            for (a,w) in actual.iter().enumerate(){
                assert_eq!(w.word,((op as u16)<<12)|(a as u16)|if indirect{0x8000}else{0});
                assert_eq!(w.line,a+1);count+=1;
            }
        }
    }
    assert_eq!(count,57344);
}
#[test]
fn invalid_listings_never_return_partial_words(){
    for (input,code) in [
        ("LDA X","ASM_UNRESOLVED"),("LDA I X","ASM_UNRESOLVED"),
        ("LDA X I","ASM_UNRESOLVED"),("ADD 1000","ASM_RANGE"),
        ("ADD 0x","ASM_ADDRESS"),("ADD LABEL","ASM_ADDRESS"),
        ("LDA I I","ASM_OPERAND"),("LDA 123 I I","ASM_OPERAND"),
        ("CLA 0","ASM_OPERAND"),("MOV AC","ASM_OPCODE"),("ORG 100","ASM_OPCODE"),
    ]{
        let d=encode_listing(&format!("CLA\n{input}\nHLT")).unwrap_err();
        assert_eq!((d.code,d.line),(code,2),"{input}");
    }
    assert_eq!(encode_listing("# no program").unwrap_err().code,"ASM_EMPTY");
    assert_eq!(encode_listing(&" ".repeat(1_048_577)).unwrap_err().code,"ASM_LIMIT");
}
#[test]
fn translated_numeric_program_executes_actual_encoded_words(){
    // 256 distinct initial data pairs, including overflow. Expected result is
    // calculated independently using a 32-bit sum; no translator as oracle.
    let rtl="AC ← M[300]\nAC ← AC + M[301]\nM[302] ← AC\nS ← 0";
    let lines=translate_auto(rtl).unwrap().into_iter().map(|l|l.assembly).collect::<Vec<_>>().join("\n");
    let words=encode_listing(&lines).unwrap().into_iter().map(|w|w.word).collect::<Vec<_>>();
    assert_eq!(words,[0x2300,0x1301,0x3302,0x7001]);
    for i in 0..256u32{
        let a=((i*257)^0xffff) as u16;
        let b=(i*1009) as u16;
        let sum=u32::from(a)+u32::from(b);
        let mut c=Computer::default();c.load_words(0x100,&words).unwrap();c.set_pc(0x100).unwrap();
        c.memory[0x300]=a;c.memory[0x301]=b;
        for _ in 0..4{c.step().unwrap();}
        assert_eq!(c.ac,sum as u16);assert_eq!(c.e,sum>65535);
        assert_eq!(c.memory[0x302],sum as u16);assert_eq!(c.pc(),0x104);assert!(!c.running);
    }
}
#[test]
fn loader_rejects_overflow_without_mutation(){
    let mut c=Computer::default();c.memory[4095]=0xbeef;
    let before=c.clone();
    assert_eq!(c.load_words(4095,&[0x7800,0x7001]),Err(LoadError::OutOfRange));
    assert_eq!(c.load_words(4096,&[0x7001]),Err(LoadError::OutOfRange));
    assert_eq!(c.load_words(0,&[]),Err(LoadError::Empty));
    assert_eq!(c,before);
    c.load_words(4095,&[0x7001]).unwrap();assert_eq!(c.memory[4095],0x7001);
    assert_eq!(c.pc(),0);
}

#[test]
fn comment_grammar_is_shared_across_numeric_symbolic_and_reverse(){
    use mano_core::{assembly::assemble_program,rtl::{assembly_to_rtl,ReverseMode}};
    for delimiter in ["/","//",";","#"] {
        let source=format!("\u{feff}{delimiter} comment: ORG 999\r\n\r\n lda 0xabc {delimiter} annotation, DEC 3\r\n CLA{delimiter} no space\r\n HLT");
        let expected=[(3,0x2abc),(4,0x7800),(5,0x7001)];
        let numeric=encode_listing(&source).unwrap();
        assert_eq!(numeric.iter().map(|w|(w.line,w.word)).collect::<Vec<_>>(),expected);
        let symbolic=assemble_program(&source).unwrap();
        assert_eq!(symbolic.words.iter().map(|w|(w.line,w.word)).collect::<Vec<_>>(),expected);
        let reverse=assembly_to_rtl(&source,ReverseMode::Compact).unwrap();
        assert!(!reverse.symbolic);
        assert_eq!(reverse.blocks.iter().map(|w|(w.line,w.word)).collect::<Vec<_>>(),expected);
        let broken=format!("{delimiter} comment\nCLA\nADD X {delimiter} unresolved\nHLT");
        let e=encode_listing(&broken).unwrap_err();
        assert_eq!((e.code,e.line),("ASM_UNRESOLVED",3));
        let e=assemble_program(&broken).unwrap_err();
        assert_eq!((e.code,e.line),("ASM_UNRESOLVED",3));
        let e=assembly_to_rtl(&broken,ReverseMode::Compact).unwrap_err();
        assert_eq!((e.code,e.line),("ASM_UNRESOLVED",3));
    }
}

#[test]
fn numeric_and_symbolic_assemblers_share_bom_boundary(){
    use mano_core::assembly::assemble_program;
    for (source,line) in [
        ("\u{feff}\u{feff}HLT",1),
        (" \u{feff}HLT",1),
        ("CLA\r\n\u{feff}HLT",2),
        ("CLA\n H\u{feff}LT",2),
        ("LDA 1\u{feff}\nHLT",1),
    ] {
        let a=encode_listing(source).unwrap_err();
        let b=assemble_program(source).unwrap_err();
        assert_eq!((a.code,a.line),("ASM_BOM",line));
        assert_eq!(a,b);
    }
    for source in ["\u{feff}CLA\nHLT", "CLA # \u{feff} comment\nHLT"] {
        let a=encode_listing(source).unwrap();
        let b=assemble_program(source).unwrap();
        assert_eq!(a.iter().map(|w|w.word).collect::<Vec<_>>(),[0x7800,0x7001]);
        assert_eq!(b.words.iter().map(|w|w.word).collect::<Vec<_>>(),[0x7800,0x7001]);
    }
    let e=assemble_program("ORG 100\nA, \u{feff}HLT\nEND").unwrap_err();
    assert_eq!((e.code,e.line),("ASM_BOM",2));
}

#[test]
fn memory_operand_diagnostics_point_at_the_first_unexpected_existing_token() {
    use mano_core::assembly::assemble_program;
    use mano_core::rtl::{assembly_to_program_rtl,assembly_to_rtl,ReverseMode};
    for (tokens, unexpected) in [
        ("LDA I I", "I"),
        ("ADD 100 200", "200"),
        ("BUN 123 I I", "I"),
        ("ISZ I 123 EXTRA", "EXTRA"),
        ("AND 010 I 😀", "😀"),
    ] {
        let listing = format!("\u{feff}\t  {tokens} ; keep this comment\r\nHLT");
        let body = listing.strip_prefix('\u{feff}').unwrap();
        let byte = body.split(';').next().unwrap().trim_end().rfind(unexpected).unwrap();
        let column = body[..byte].chars().count() + 1;
        for error in [encode_listing(&listing).unwrap_err(),assemble_program(&listing).unwrap_err()] {
            assert_eq!((error.code,error.line,error.column),("ASM_OPERAND",1,Some(column)), "{listing:?}");
        }
        let error=assembly_to_rtl(&listing,ReverseMode::Compact).unwrap_err();
        assert_eq!((error.code,error.line,error.column),("ASM_OPERAND",1,column));

        for separator in [',', ':'] {
            let row = format!("\t  Loop{separator} {tokens} / no operand here");
            let byte = row.split('/').next().unwrap().trim_end().rfind(unexpected).unwrap();
            let column = row[..byte].chars().count() + 1;
            let source = format!("ORG 100\r\n\r{row}\rHLT\rEND");
            let error = assemble_program(&source).unwrap_err();
            assert_eq!((error.code,error.line,error.column),("ASM_OPERAND",3,Some(column)), "{source:?}");
            let error=assembly_to_program_rtl(&source).unwrap_err();
            assert_eq!((error.code,error.line,error.column),("ASM_OPERAND",3,column));
        }
    }
    for source in ["LDA","LDA I"] {
        let error=encode_listing(source).unwrap_err();
        assert_eq!((error.code,error.line,error.column),("ASM_OPERAND",1,None));
    }
}
