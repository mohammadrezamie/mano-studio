//! Independent all-values oracle for explicit guided logical shift lowering.
use mano_core::{assembly::encode_listing,basic::Computer,rtl::{translate_auto,translate_guided}};

#[test]
fn all_16_bit_values_both_directions_all_counts_and_initial_carries(){
    let mut cases=0usize;
    for left in [false,true]{
        for count in 0..=16u32{
            let op=if left{"<<"}else{">>"};
            let source=format!("AC ← AC {op} {count}");
            assert!(translate_auto(&source).is_err(),"strict ISA must not accept {source}");
            let r=translate_guided(&source).unwrap();
            assert_eq!(r.guidance,Some(if count==0{"MANO_SEQUENCE_WRAP16"}else{"MANO_SEQUENCE_SHIFT_E"}));
            let expected=if count==0{vec!["CMA","CMA"]}else{
                (0..count).flat_map(|_|["CLE",if left{"CIL"}else{"CIR"}]).collect()
            };
            assert_eq!(r.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>(),expected);
            assert!(r.lines.iter().all(|l|l.line==1));
            // Interpret the emitted words with a separate 17-bit ring oracle.
            let listing=r.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
            let words=encode_listing(&listing).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
            for ac in 0..=u16::MAX{
                for e in [0u32,1]{
                    let mut state=(e<<16)|u32::from(ac);
                    for &word in &words{
                        state=match word{
                            0x7400=>state&0xffff,
                            0x7200=>state^0xffff,
                            0x7040=>((state<<1)|(state>>16))&0x1ffff,
                            0x7080=>(state>>1)|((state&1)<<16),
                            _=>panic!("Unexpected synthesized word {word:04X}"),
                        };
                    }
                    let value=if left{(u32::from(ac)<<count) as u16}else{(u32::from(ac)>>count) as u16};
                    let carry=if count==0{e}else if left{u32::from(ac>>(16-count))&1}else{u32::from(ac>>(count-1))&1};
                    assert_eq!(state,(carry<<16)|u32::from(value),"{source}: {ac:04X}, {e}");
                    cases+=1;
                }
            }
            // Cross-check the actual Computer executor at representative edges.
            for ac in [0,1,0x8000,0x8001,0x5555,0xffff]{
                for e in [false,true]{
                    let mut c=Computer::default();c.ac=ac;c.e=e;
                    c.load_words(0x100,&words).unwrap();c.set_pc(0x100).unwrap();
                    for _ in &words{c.step().unwrap();}
                    let expected=if left{(u32::from(ac)<<count) as u16}else{(u32::from(ac)>>count) as u16};
                    let carry=if count==0{e}else if left{(ac>>(16-count))&1!=0}else{(ac>>(count-1))&1!=0};
                    assert_eq!((c.ac,c.e),(expected,carry));
                }
            }
        }
    }
    assert_eq!(cases,4_456_448);
}

#[test]
fn explicit_shift_notation_and_diagnostics_never_guess(){
    for source in ["ac := ac << (2 + 3)","AC <- AC << 0b101","AC ← AC << ۵","AC ← AC << 0x5"]{
        let r=translate_guided(source).unwrap();
        assert_eq!(r.lines.len(),10);
        assert!(r.lines.chunks_exact(2).all(|p|p[0].assembly=="CLE"&&p[1].assembly=="CIL"));
    }
    for (source,code) in [
        ("AC ← AC << 17","RTL_SHIFT_COUNT"),("AC ← AC >> -1","RTL_SHIFT_COUNT"),
        ("AC ← AC >> (4 / 0)","RTL_DIV_ZERO"),("AC ← AC << 2 + 1","RTL_RUNTIME_FORM"),
        ("AC ← AC >>> 2","RTL_RUNTIME_FORM"),("AC ← AC << 2 USING M[300]","RTL_RUNTIME_FORM"),
    ]{
        let e=translate_guided(source).unwrap_err();assert_eq!(e.code,code,"{source}: {e:?}");
    }
    for source in ["AC ← AC < 2","AC ← AC >>","AC ← AC << DR","E ← AC << 2","T3: AC ← AC << 2, SC ← 0","AC ← AC << 2\nS ← 0"]{
        assert!(translate_guided(source).is_err(),"{source}");
    }
    for (source,token) in [
        ("AC←AC<<17","17"),
        ("  AC ← AC >> 17","17"),
        ("AC <- AC <<    ۱۷","۱۷"),
        ("AC := AC >> −1","−1"),
        ("AC ← AC >>  (16 + 1)","("),
    ] {
        let e=translate_guided(source).unwrap_err();
        let byte=source.find(token).unwrap();
        assert_eq!((e.code,e.line,e.column),("RTL_SHIFT_COUNT",1,source[..byte].chars().count()+1),"{source}: {e:?}");
    }
}

#[test]
fn classroom_shift_previews_match_independent_engine_outputs(){
    for (source,expected) in [
        ("AC ← AC << 3","CLE\nCIL\nCLE\nCIL\nCLE\nCIL"),
        ("AC ← AC >> 2","CLE\nCIR\nCLE\nCIR"),
        ("AC ← AC << 0","CMA\nCMA"),
        ("AC ← AC >> 16","CLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR"),
    ]{
        let r=translate_guided(source).unwrap();assert!(r.guidance.is_some());
        assert_eq!(r.lines.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n"),expected);
    }
}
