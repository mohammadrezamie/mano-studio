//! Independent finite-domain oracle for complement and rotate-through-E.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::{assembly_to_rtl, translate_auto, ReverseMode},
};

const FORMS: [(&str, u16, &str); 4] = [
    ("CMA", 0x7200, "D7I'T3rB9: AC ← AC′, SC ← 0"),
    ("CME", 0x7100, "D7I'T3rB8: E ← E′, SC ← 0"),
    ("CIR", 0x7080, "D7I'T3rB7: AC(0-14) ← AC(1-15), AC(15) ← E, E ← AC(0), SC ← 0"),
    ("CIL", 0x7040, "D7I'T3rB6: AC(1-15) ← AC(0-14), AC(0) ← E, E ← AC(15), SC ← 0"),
];

fn check_encoding(source: &str, mnemonic: &str, word: u16) -> u16 {
    let instructions = translate_auto(source).unwrap_or_else(|e| panic!("{source}: {e:?}"));
    assert_eq!(instructions.len(), 1);
    assert_eq!(instructions[0].assembly, mnemonic);
    let listing = encode_listing(&instructions[0].assembly).unwrap();
    assert_eq!(listing.len(), 1);
    assert_eq!(listing[0].word, word);
    listing[0].word
}

// Arithmetic oracle: a rotate moves a bit across the boundary of the
// 17-bit E:AC ring. No production shift or complement helpers are used.
fn expected_pair(mnemonic: &str, ac: u16, e: bool) -> (u16, bool) {
    let n = u32::from(ac);
    let carry = u32::from(e);
    match mnemonic {
        "CMA" => ((65_535 - n) as u16, e),
        "CME" => (ac, !e),
        "CIR" => ((n / 2 + 32_768 * carry) as u16, n % 2 == 1),
        "CIL" => (((2 * n + carry) % 65_536) as u16, n / 32_768 == 1),
        _ => unreachable!(),
    }
}

#[test]
fn every_complement_and_rotate_state_matches_literal_rtl_and_both_cpu_models() {
    let mut cases = 0;
    for (mnemonic, expected_word, rtl) in FORMS {
        let word = check_encoding(rtl, mnemonic, expected_word);
        for mode in [ReverseMode::Compact, ReverseMode::Addressed] {
            let reverse = assembly_to_rtl(mnemonic, mode).unwrap();
            assert_eq!(reverse.blocks.len(), 1);
            assert_eq!(reverse.blocks[0].word, word);
            check_encoding(&reverse.rtl, mnemonic, word);
        }
        // Every AC/E combination; PC and device state sampled across AC.
        for ac in 0..=u16::MAX {
            let pc = ac % 4096;
            let next_pc = (pc + 1) % 4096;
            for e in [false, true] {
                let mut initial = Computer::default();
                initial.set_pc(pc).unwrap();
                initial.ac = ac;
                initial.e = e;
                initial.input = (ac / 256) as u8;
                initial.output = (ac % 256) as u8;
                initial.fgi = ac & 0x1000 != 0;
                initial.fgo = ac & 0x2000 != 0;
                initial.ien = !initial.fgi && !initial.fgo && ac & 0x4000 != 0;
                initial.memory[0x053] = 0xbeef;
                initial.memory[usize::from(next_pc)] = 0x7001;
                initial.memory[usize::from(pc)] = word;

                let (result_ac, result_e) = expected_pair(mnemonic, ac, e);
                let mut expected = initial.clone();
                expected.set_pc(next_pc).unwrap();
                expected.ac = result_ac;
                expected.e = result_e;

                let mut instruction = initial.clone();
                let step = instruction.step().unwrap();
                assert_eq!((step.address, step.word, step.effective_address), (pc, word, None));
                assert!(instruction == expected, "{mnemonic} AC={ac:04X} E={e}");

                let mut micro = MicroComputer::new(initial);
                for time in 0..4 {
                    let before = micro.registers();
                    let tick = micro.tick().unwrap();
                    assert_eq!(tick.before, before);
                    assert_eq!(tick.timing, time);
                    assert_eq!(tick.after.sc, (time + 1) % 4);
                    assert_eq!(tick.after.pc, if time == 0 { pc } else { next_pc });
                    assert_eq!(tick.after.ar, if time < 2 { pc } else { word % 4096 });
                    assert_eq!(tick.after.ir, if time == 0 { 0 } else { word });
                    assert_eq!(tick.after.dr, 0);
                    assert!(!tick.after.i);
                    assert_eq!(tick.memory_read, (time == 1).then_some((pc, word)));
                    assert_eq!(tick.memory_write, None);
                    assert_eq!((tick.after.ac, tick.after.e), if time == 3 { (result_ac, result_e) } else { (ac, e) });
                    assert_eq!((tick.after.input, tick.after.output, tick.after.fgi, tick.after.fgo, tick.after.ien, tick.after.running),
                               (expected.input, expected.output, expected.fgi, expected.fgo, expected.ien, true));
                }
                assert!(micro.machine() == &expected, "{mnemonic} AC={ac:04X} E={e}");
                cases += 1;
            }
        }
    }
    assert_eq!(cases, 524_288);
}

#[test]
fn incomplete_or_wrong_selector_complements_and_rotates_fail_closed() {
    for source in [
        "D7I'T3rB8: AC ← AC′, SC ← 0",
        "D7I'T3rB9: E ← E′, SC ← 0",
        "D7I'T3rB7: AC(0-14) ← AC(1-15), AC(15) ← E, SC ← 0",
        "D7I'T3rB6: AC(1-15) ← AC(0-14), AC(0) ← E, E ← AC(0), SC ← 0",
        "T3: AC ← SHR AC, AC(15) ← E; T4: E ← AC(0), SC ← 0",
    ] {
        assert!(translate_auto(source).is_err(), "{source}");
    }
}
