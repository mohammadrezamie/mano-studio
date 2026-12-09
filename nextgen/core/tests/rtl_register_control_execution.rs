//! Check register-control equations independently of both execution engines.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer, StepError},
    rtl::{assembly_to_rtl, translate_auto, ReverseMode},
};

const FORMS: [(&str, u16, &str); 4] = [
    ("CLA", 0x7800, "D7I'T3rB11: AC ← 0, SC ← 0"),
    ("CLE", 0x7400, "D7I'T3rB10: E ← 0, SC ← 0"),
    ("INC", 0x7020, "D7I'T3rB5: AC ← AC + 1, SC ← 0"),
    ("HLT", 0x7001, "D7I'T3rB0: S ← 0, SC ← 0"),
];

fn assert_encoding(source: &str, mnemonic: &str, word: u16) {
    let instructions = translate_auto(source).unwrap();
    assert_eq!(instructions.len(), 1, "{source}");
    assert_eq!(instructions[0].assembly, mnemonic, "{source}");
    let listing = encode_listing(&instructions[0].assembly).unwrap();
    assert_eq!(listing.len(), 1);
    assert_eq!(listing[0].word, word);
}

#[test]
fn reset_increment_and_halt_act_only_at_t3_without_other_changes() {
    let mut cases = 0;
    for (mnemonic, word, rtl) in FORMS {
        assert_encoding(rtl, mnemonic, word);
        for mode in [ReverseMode::Compact, ReverseMode::Addressed] {
            let reverse = assembly_to_rtl(mnemonic, mode).unwrap();
            assert_eq!(reverse.blocks.len(), 1);
            assert_eq!(reverse.blocks[0].word, word);
            assert_encoding(&reverse.rtl, mnemonic, word);
        }
        // Each AC value, both carry values, and all 12-bit PC locations are
        // covered; PC and I/O states are sampled across the AC domain.
        for ac in 0..=u16::MAX {
            let pc = ac % 4096;
            let next_pc = ((u32::from(pc) + 1) % 4096) as u16;
            for e in [false, true] {
                let mut initial = Computer::default();
                initial.set_pc(pc).unwrap();
                initial.ac = ac;
                initial.e = e;
                initial.input = 0xa5;
                initial.output = 0x5a;
                initial.fgi = ac & 0x1000 != 0;
                initial.fgo = ac & 0x2000 != 0;
                initial.ien = !initial.fgi && !initial.fgo && ac & 0x4000 != 0;
                initial.memory[0x053] = 0xbeef;
                initial.memory[usize::from(next_pc)] = 0x7200;
                initial.memory[usize::from(pc)] = word;

                let mut expected = initial.clone();
                expected.set_pc(next_pc).unwrap();
                match mnemonic {
                    "CLA" => expected.ac = 0,
                    "CLE" => expected.e = false,
                    "INC" => expected.ac = ((u32::from(ac) + 1) % 65_536) as u16,
                    "HLT" => expected.running = false,
                    _ => unreachable!(),
                }
                let mut direct = initial.clone();
                let step = direct.step().unwrap();
                assert_eq!((step.address, step.word, step.effective_address), (pc, word, None));
                assert!(direct == expected, "{mnemonic}, AC={ac:04X}, E={e}");

                let mut micro = MicroComputer::new(initial);
                for time in 0..4 {
                    let before = micro.registers();
                    let tick = micro.tick().unwrap();
                    assert_eq!(tick.before, before);
                    assert_eq!(tick.timing, time);
                    assert_eq!(tick.after.sc, (time + 1) % 4);
                    assert_eq!(tick.after.pc, if time == 0 { pc } else { next_pc });
                    assert_eq!(tick.memory_read, (time == 1).then_some((pc, word)));
                    assert_eq!(tick.memory_write, None);
                    assert_eq!(tick.after.ac, if time == 3 { expected.ac } else { ac });
                    assert_eq!(tick.after.e, if time == 3 { expected.e } else { e });
                    assert_eq!(tick.after.running, time < 3 || expected.running);
                }
                assert!(micro.machine() == &expected, "{mnemonic}, AC={ac:04X}, E={e}");
                if !expected.running {
                    let halted = micro.clone();
                    assert_eq!(micro.tick(), Err(StepError::Halted));
                    assert_eq!(direct.step(), Err(StepError::Halted));
                    assert!(direct == expected && micro == halted, "No fetch after HLT");
                }
                cases += 1;
            }
        }
    }
    assert_eq!(cases, 524_288);
}
