//! Verify the documented named-instruction execution domain, not arbitrary
//! hardware control combinations. Every 16-bit word is classified independently.
use mano_core::basic::{Computer, MicroComputer, StepError};

fn expected_clocks(word: u16) -> Option<u8> {
    let high = word / 4096;
    let field = word % 4096;
    match high {
        0..=6 | 8..=14 => Some([6, 6, 6, 5, 5, 6, 7][usize::from(high % 8)]),
        // Register-reference: exactly one of the twelve control bits.
        7 if field.count_ones() == 1 => Some(4),
        // I/O: only the six named high control bits are implemented.
        15 if field.count_ones() == 1 && field >= 64 => Some(4),
        _ => None,
    }
}

fn initial(word: u16) -> Computer {
    let mut cpu = Computer::default();
    cpu.set_pc(0xfff).unwrap();
    cpu.ac = word ^ 0xa55a;
    cpu.e = word % 2 == 0;
    cpu.input = 0x37;
    cpu.output = 0x92;
    cpu.fgi = true;
    cpu.fgo = true;
    cpu.ien = false;
    cpu.memory[0x123] = 0xa456;
    cpu.memory[0x456] = 0xbeef;
    cpu.memory[usize::from(word % 4096)] = 0xd234;
    cpu.memory[0xfff] = word;
    cpu
}

#[test]
fn every_machine_word_is_accepted_or_rejected_by_both_cpu_models() {
    let mut accepted = 0;
    let mut rejected = 0;
    for word in 0..=u16::MAX {
        let start = initial(word);
        let mut instruction = start.clone();
        let mut micro = MicroComputer::new(start.clone());
        if let Some(clocks) = expected_clocks(word) {
            let step = instruction.step().unwrap_or_else(|e| panic!("{word:04X}: {e:?}"));
            assert_eq!((step.address, step.word), (0xfff, word));
            if word / 4096 % 8 < 7 {
                let field = word % 4096;
                let target = if word >= 0x8000 { start.memory[usize::from(field)] % 4096 } else { field };
                assert_eq!(step.effective_address, Some(target), "{word:04X}");
            } else {
                assert_eq!(step.effective_address, None, "{word:04X}");
            }
            for time in 0..clocks {
                let tick = micro.tick().unwrap_or_else(|e| panic!("{word:04X} T{time}: {e:?}"));
                assert_eq!(tick.timing, time, "{word:04X}");
                assert_eq!(tick.after.sc, (time + 1) % clocks, "{word:04X}");
            }
            assert!(micro.machine() == &instruction, "{word:04X}");
            accepted += 1;
        } else {
            let snapshot = micro.clone();
            assert_eq!(instruction.step(), Err(StepError::UnsupportedWord(word)));
            assert_eq!(micro.tick(), Err(StepError::UnsupportedWord(word)));
            assert!(instruction == start, "{word:04X}");
            assert!(micro == snapshot, "{word:04X}");
            rejected += 1;
        }
    }
    assert_eq!((accepted, rejected), (57_362, 8_174));
}

#[test]
fn every_unsupported_control_word_preserves_a_noninitial_clock_boundary() {
    let mut cases = 0;
    for word in 0..=u16::MAX {
        if expected_clocks(word).is_some() { continue; }
        let mut start = initial(word);
        start.set_pc(0x100).unwrap();
        start.memory[0x100] = 0xa123; // LDA I 123
        start.memory[0x101] = word;
        start.memory[0x123] = 0xd456;
        start.memory[0x456] = 0x9876;
        let mut instruction = start.clone();
        instruction.step().unwrap();
        let mut micro = MicroComputer::new(start);
        for time in 0..6 {
            assert_eq!(micro.tick().unwrap().timing, time);
        }
        let regs = micro.registers();
        assert_eq!((regs.pc, regs.sc, regs.ar, regs.ir, regs.dr, regs.i, regs.ac),
                   (0x101, 0, 0x456, 0xa123, 0x9876, true, 0x9876));
        assert!(micro.machine() == &instruction);
        let before_instruction = instruction.clone();
        let before_micro = micro.clone();
        // Repeated rejection must not advance, reset or partially execute.
        for _ in 0..2 {
            assert_eq!(instruction.step(), Err(StepError::UnsupportedWord(word)));
            assert_eq!(micro.tick(), Err(StepError::UnsupportedWord(word)));
            assert!(instruction == before_instruction && micro == before_micro, "{word:04X}");
        }
        cases += 1;
    }
    assert_eq!(cases, 8_174);
}
