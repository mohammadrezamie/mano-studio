//! Escalating whole-program tests. Literal fixture outputs are the oracle,
//! never a successful translation of a shorter program.
use mano_core::rtl::{translate_auto,translate_timed,translate_untimed,translate_shorthand};
use std::collections::BTreeSet;

fn fixture()->Vec<(String,String)>{
    let raw=include_str!("../../../examples/textbook_decoder_qualified.rtl");
    let expected=include_str!("../../../examples/textbook_decoder_qualified.asm");
    let mut blocks=Vec::<Vec<&str>>::new();
    for line in raw.lines().filter(|l|!l.trim().is_empty()){
        if line.starts_with("T0:"){blocks.push(Vec::new());}
        blocks.last_mut().expect("fetch begins fixture").push(line);
    }
    assert_eq!(blocks.len(),32);
    assert_eq!(expected.lines().count(),32);
    blocks.into_iter().zip(expected.lines()).map(|(b,e)|(b.join("\n"),e.to_owned())).collect()
}
fn compact_fixture()->Vec<(&'static str,&'static str)>{
    include_str!("fixtures/rtl-shorthand.tsv").lines().map(|l|l.split_once('\t').unwrap()).collect()
}
fn pick(seed:&mut u32,len:usize)->usize{
    // Fixed reproducible xorshift, no dependency or nondeterministic failures.
    *seed^=*seed<<13;*seed^=*seed>>17;*seed^=*seed<<5;
    (*seed as usize)%len
}
fn notation(s:&str,variant:usize)->String{
    let mut t=s.to_owned();
    if variant&1!=0{t=t.to_ascii_lowercase().replace("←","<-");}
    if variant&2!=0{t=t.replace('[',"(").replace(']',")");}
    if variant&4!=0{t=t.replace("←",":=").replace("<-",":=");}
    if variant&8!=0{t=t.replace(' ',"\t").replace("'","′");}
    t
}
fn check_auto(text:&str,expected:&[String],label:&str){
    let out=translate_auto(text).unwrap_or_else(|e|panic!("{label}: {e:?}"));
    assert_eq!(out.len(),expected.len(),"{label}: instruction count");
    let line_count=text.lines().count();
    for (i,(a,b)) in out.iter().zip(expected).enumerate(){
        assert_eq!(&a.assembly,b,"{label}: instruction {i}");
        assert!(a.line>=1&&a.line<=line_count,"{label}: source line");
        if i>0{assert!(a.line>out[i-1].line,"{label}: source order");}
    }
}
#[test]
fn escalating_timed_programs_64_cases(){
    let rows=fixture();
    let mut seen=BTreeSet::new();
    for count in [1,2,4,8,16,32,64,128,256,512,1024,2048,3,7,31,127]{
        for variant in 0..4{
            let mut rng=0x9E3779B9u32^(count as u32*7919)^(variant as u32+1);
            let mut blocks=Vec::new();let mut expected=Vec::new();
            for i in 0..count{
                let (body,asm)=&rows[pick(&mut rng,rows.len())];
                blocks.push(format!("{}\n# block {i}",notation(body,(variant*4+i)%16)));
                expected.push(asm.clone());
            }
            let text=blocks.join(if variant%2==0{"\n\n"}else{"\r\n"});
            assert!(text.len()<=1_048_576,"fixture exceeded supported input size");
            assert!(seen.insert(text.clone()));
            check_auto(&text,&expected,"timed long program");
            let strict=translate_timed(&text).unwrap();
            assert_eq!(strict.iter().map(|i|i.assembly()).collect::<Vec<_>>(),expected);
        }
    }
    assert_eq!(seen.len(),64);
}
#[test]
fn escalating_untimed_and_compact_programs_64_cases(){
    let timed=fixture();let compact=compact_fixture();assert_eq!(compact.len(),32);
    let mut seen=BTreeSet::new();
    for count in [1,2,4,8,16,32,64,128,256,512,1024,2048,3,7,31,127]{
        for variant in 0..4{
            let mut rng=0xA341316Cu32^(count as u32*1237)^(variant as u32+1);
            let mut bodies=Vec::new();let mut expected=Vec::new();
            for i in 0..count{
                let (body,asm)=if (i+variant)%3==0{
                    let (t,e)=&timed[pick(&mut rng,timed.len())];
                    let body=t.lines().map(|l|l.split_once(':').unwrap().1.trim()).collect::<Vec<_>>().join("\n");
                    (body,e.clone())
                }else{
                    let (t,e)=compact[pick(&mut rng,compact.len())];(t.to_owned(),e.to_owned())
                };
                bodies.push(format!("{}\n// row {i}",notation(&body,(i+variant)%16)));
                expected.push(asm);
            }
            let text=bodies.join("\n");
            assert!(text.len()<=1_048_576);
            assert!(seen.insert(text.clone()));
            check_auto(&text,&expected,"untimed mixed program");
            assert_eq!(translate_untimed(&text).unwrap().into_iter().map(|i|i.assembly).collect::<Vec<_>>(),expected);
        }
    }
    assert_eq!(seen.len(),64);
}
#[test]
fn single_fault_at_start_middle_end_96_cases(){
    let rows=fixture();
    for length in [1,2,5,16,32,64,128,256]{
        for (index,fault) in [(0,"D9T4: M[AR] ← AC, SC ← 0"),(length/2,"D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0, E ← 0"),(length-1,"D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, SC ← 0")]{
            for variant in 0..4{
                let mut blocks=(0..length).map(|i|rows[(i+variant)%32].0.clone()).collect::<Vec<_>>();
                blocks[index]=fault.to_owned();
                let text=blocks.join("\n");
                let err=translate_auto(&text).expect_err("no partial assembly may escape");
                assert!(err.line>=1&&err.line<=text.lines().count(),"{err:?}");
                assert!(translate_timed(&text).is_err());
            }
        }
    }
}
#[test]
fn byte_limit_and_large_valid_program(){
    let exact=format!("AC ← 0\n#{}", "x".repeat(1_048_576-"AC ← 0\n#".len()));
    assert_eq!(exact.len(),1_048_576);
    assert_eq!(translate_auto(&exact).unwrap()[0].assembly,"CLA");
    assert_eq!(translate_shorthand(&exact).unwrap()[0].assembly(),"CLA");
    let oversized=exact+"x";
    assert_eq!(translate_auto(&oversized).unwrap_err().code,"RTL_LIMIT");
    assert_eq!(translate_shorthand(&oversized).unwrap_err().code,"RTL_LIMIT");
    let count=16_384;
    let text="AC ← 0\n".repeat(count);
    let out=translate_auto(&text).unwrap();
    assert_eq!(out.len(),count);
    for (i,item) in out.iter().enumerate(){assert_eq!(item.assembly,"CLA");assert_eq!(item.line,i+1);}
}

#[test]
fn untimed_decode_assignment_is_not_a_timing_label(){
 let source="AR := PC\nIR := M[AR], PC := PC + 1\nD0-D7 := Decode IR(12-14), AR := IR(0-11), I := IR(15)\nDR := M[AR]\nAC := DR, SC := 0";
 assert_eq!(translate_auto(source).unwrap()[0].assembly,"LDA X");
 // Preserve fail-closed timed detection for malformed timing labels.
 assert!(translate_auto("D9T4: M[AR] := AC, SC := 0").is_err());
}
