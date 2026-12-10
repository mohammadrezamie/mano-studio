//! Verify that actual translated programs fetch newly written instruction words.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer, StepError},
    rtl::translate_auto,
};

fn translated(source: &str, expected: &[String], words: &[u16]) -> Vec<u16> {
    let instructions = translate_auto(source).unwrap();
    let listing: Vec<String> = instructions.into_iter().map(|line| line.assembly).collect();
    assert_eq!(listing, expected);
    let encoded = encode_listing(&listing.join("\n")).unwrap();
    let actual: Vec<u16> = encoded.into_iter().map(|line| line.word).collect();
    assert_eq!(actual, words);
    actual
}

#[derive(Clone, Copy)]
struct Stage {
    pc: u16,
    word: u16,
    clocks: u8,
    effective: Option<u16>,
    pointer: Option<(u16, u16)>,
    operand: Option<(u16, u16)>,
    write: Option<(u16, u16)>,
    final_pc: u16,
    ac: u16,
    running: bool,
}

fn execute_stage(cpu: &mut Computer, micro: &mut MicroComputer, stage: Stage) {
    let before = cpu.clone();
    let mut expected = before.clone();
    expected.set_pc(stage.final_pc).unwrap();
    expected.ac = stage.ac;
    expected.running = stage.running;
    if let Some((address, value)) = stage.write {
        expected.memory[usize::from(address)] = value;
    }
    let executed = cpu.step().unwrap();
    assert_eq!((executed.address, executed.word, executed.effective_address),
               (stage.pc, stage.word, stage.effective));
    assert!(cpu == &expected);
    for time in 0..stage.clocks {
        let regs = micro.registers();
        let tick = micro.tick().unwrap();
        assert_eq!(tick.before, regs);
        assert_eq!(tick.timing, time);
        assert_eq!(tick.after.sc, (time + 1) % stage.clocks);
        assert_eq!(tick.memory_read, match time {
            1 => Some((stage.pc, stage.word)),
            3 => stage.pointer,
            4 => stage.operand,
            _ => None,
        });
        assert_eq!(tick.memory_write, if time == 4 { stage.write } else { None });
        let final_clock = time + 1 == stage.clocks;
        assert_eq!(tick.after.pc, if final_clock { stage.final_pc } else if time == 0 { stage.pc } else { (stage.pc + 1) % 4096 });
        assert_eq!(tick.after.ac, if final_clock { stage.ac } else { before.ac });
        assert_eq!(tick.after.running, if final_clock { stage.running } else { before.running });
        assert_eq!(tick.after.e, before.e);
        if time >= 1 { assert_eq!(tick.after.ir, stage.word); }
        if let Some((address, value)) = stage.write {
            assert_eq!(micro.machine().memory[usize::from(address)],
                       if time >= 4 { value } else { before.memory[usize::from(address)] });
        }
    }
    assert!(micro.machine() == &expected);
}

#[test]
fn translated_store_replaces_the_next_instruction_before_fetch() {
    let mut cases = 0;
    for start in 0..4096u16 {
        let store = (start + 1) % 4096;
        let modified = (start + 2) % 4096;
        let following = (start + 3) % 4096;
        let data = (start + 0x100) % 4096;
        let pointer = (start + 0x200) % 4096;
        for indirect in [false, true] {
            let field = if indirect { pointer } else { modified };
            let cell = if indirect { format!("M[M[{field:03X}]]") } else { format!("M[{field:03X}]") };
            let source = format!("AC ← M[{data:03X}]\n{cell} ← AC\nAC ← 0\nS ← 0");
            let store_word = (if indirect { 0xb000 } else { 0x3000 }) + field;
            let words = translated(&source,
                &[format!("LDA {data:03X}"), format!("STA {}{field:03X}", if indirect { "I " } else { "" }), "CLA".into(), "HLT".into()],
                &[0x2000 + data, store_word, 0x7800, 0x7001]);
            for replacement in [0x7001u16, 0x7020, 0x7000] {
                let mut initial = Computer::default();
                initial.set_pc(start).unwrap();
                initial.ac = 0x4321;
                initial.e = start % 2 == 0;
                initial.input = 0x31;
                initial.output = 0x72;
                initial.memory[usize::from(data)] = replacement;
                let ptr_value = 0xa000 + modified;
                if indirect { initial.memory[usize::from(pointer)] = ptr_value; }
                // Place each translated word independently to exercise PC wrap.
                for (offset, word) in words.iter().enumerate() {
                    initial.load_words((start + offset as u16) % 4096, &[*word]).unwrap();
                }
                let mut cpu = initial.clone();
                let mut micro = MicroComputer::new(initial);
                execute_stage(&mut cpu, &mut micro, Stage {
                    pc: start, word: words[0], clocks: 6, effective: Some(data),
                    pointer: None, operand: Some((data, replacement)), write: None,
                    final_pc: store, ac: replacement, running: true,
                });
                execute_stage(&mut cpu, &mut micro, Stage {
                    pc: store, word: store_word, clocks: 5, effective: Some(modified),
                    pointer: indirect.then_some((pointer, ptr_value)), operand: None,
                    write: Some((modified, replacement)), final_pc: modified, ac: replacement, running: true,
                });
                if replacement == 0x7000 {
                    let before = cpu.clone();
                    let before_micro = micro.clone();
                    assert_eq!(cpu.step(), Err(StepError::UnsupportedWord(replacement)));
                    assert_eq!(micro.tick(), Err(StepError::UnsupportedWord(replacement)));
                    assert!(cpu == before && micro == before_micro);
                } else {
                    let ac = if replacement == 0x7020 { 0x7021 } else { replacement };
                    execute_stage(&mut cpu, &mut micro, Stage {
                        pc: modified, word: replacement, clocks: 4, effective: None,
                        pointer: None, operand: None, write: None, final_pc: following, ac,
                        running: replacement == 0x7020,
                    });
                    if replacement == 0x7020 {
                        execute_stage(&mut cpu, &mut micro, Stage {
                            pc: following, word: 0x7001, clocks: 4, effective: None,
                            pointer: None, operand: None, write: None,
                            final_pc: (following + 1) % 4096, ac, running: false,
                        });
                    }
                    let before = cpu.clone();
                    let before_micro = micro.clone();
                    assert_eq!(cpu.step(), Err(StepError::Halted));
                    assert_eq!(micro.tick(), Err(StepError::Halted));
                    assert!(cpu == before && micro == before_micro);
                }
                cases += 1;
            }
        }
    }
    assert_eq!(cases, 24_576);
}
