//! Independent literal ISZ oracle, driven through RTL translation and assembly encoding.
use mano_core::{assembly::encode_listing,basic::{Computer,MicroComputer},rtl::translate_auto};

fn translated_word(indirect:bool)->u16{
    let source=if indirect{
        "M[M[123]] ← M[M[123]] + 1, IF M[M[123]] = 0 THEN PC ← PC + 1"
    }else{
        "M[123] ← M[123] + 1, IF M[123] = 0 THEN PC ← PC + 1"
    };
    let listing=translate_auto(source).unwrap();
    assert_eq!(listing.len(),1);
    let expected=if indirect{"ISZ I 123"}else{"ISZ 123"};
    assert_eq!(listing[0].assembly,expected);
    let encoded=encode_listing(&listing[0].assembly).unwrap();
    assert_eq!(encoded.len(),1);
    let word=encoded[0].word;
    assert_eq!(word,if indirect{0xe123}else{0x6123});
    word
}

fn machine(indirect:bool,word:u16,pc:u16)->(Computer,usize){
    let mut cpu=Computer::default();
    cpu.memory[usize::from(pc)]=word;
    cpu.memory[0x124]=0xbeef;
    let target=if indirect{
        // Nonzero high bits in the pointer must not enter the 12-bit address.
        cpu.memory[0x123]=0xa234;
        0x234
    }else{0x123};
    (cpu,target)
}

#[test]
fn translated_isz_all_memory_values_and_both_pc_wrap_boundaries(){
    let mut cases=0usize;
    for indirect in [false,true]{
        let word=translated_word(indirect);
        for pc in [0xffeu16,0xfff]{
            let (mut cpu,target)=machine(indirect,word,pc);
            for initial in 0..=u16::MAX{
                cpu.set_pc(pc).unwrap();
                cpu.memory[target]=initial;
                // Exercise both E values and varying AC, without depending on CPU internals.
                cpu.ac=initial^0xa55a;
                cpu.e=initial&1!=0;
                let ac=cpu.ac;
                let e=cpu.e;
                let result=(u32::from(initial)+1)%65536;
                let expected_pc=((u32::from(pc)+1+u32::from(result==0))%4096) as u16;
                let executed=cpu.step().unwrap();
                assert_eq!((executed.address,executed.word,executed.effective_address),
                    (pc,word,Some(target as u16)));
                assert_eq!((cpu.memory[target],cpu.pc(),cpu.ac,cpu.e),
                    (result as u16,expected_pc,ac,e),
                    "indirect={indirect}, pc={pc:03X}, initial={initial:04X}");
                assert!(cpu.running);
                assert_eq!(cpu.memory[0x124],0xbeef);
                assert_eq!(cpu.memory[usize::from(pc)],word);
                if indirect{assert_eq!(cpu.memory[0x123],0xa234);}
                cases+=1;
            }
        }
    }
    assert_eq!(cases,262_144);
}

#[test]
fn translated_isz_microcycles_write_only_at_t6_and_test_the_incremented_value(){
    let mut cases=0usize;
    for indirect in [false,true]{
        let word=translated_word(indirect);
        for pc in [0xffeu16,0xfff]{
            for initial in [0u16,1,0x7fff,0x8000,0xfffe,0xffff]{
                for e in [false,true]{
                    let (mut cpu,target)=machine(indirect,word,pc);
                    cpu.set_pc(pc).unwrap();
                    cpu.memory[target]=initial;
                    cpu.ac=0x5aa5;
                    cpu.e=e;
                    let mut micro=MicroComputer::new(cpu);
                    let result=((u32::from(initial)+1)%65536) as u16;
                    let expected_pc=((u32::from(pc)+1+u32::from(result==0))%4096) as u16;
                    for timing in 0..=6{
                        let tick=micro.tick().unwrap();
                        assert_eq!(tick.timing,timing);
                        assert_eq!(tick.memory_write,if timing==6{Some((target as u16,result))}else{None});
                        assert_eq!(micro.machine().memory[target],if timing==6{result}else{initial});
                        assert_eq!(tick.after.ac,0x5aa5);
                        assert_eq!(tick.after.e,e);
                        if timing==4{assert_eq!(tick.after.dr,initial);}
                        if timing>=5{assert_eq!(tick.after.dr,result);}
                        if timing==6{
                            assert_eq!(tick.after.pc,expected_pc);
                            assert_eq!(tick.after.sc,0);
                        }
                    }
                    assert_eq!(micro.machine().memory[0x124],0xbeef);
                    if indirect{assert_eq!(micro.machine().memory[0x123],0xa234);}
                    cases+=1;
                }
            }
        }
    }
    assert_eq!(cases,48);
}
