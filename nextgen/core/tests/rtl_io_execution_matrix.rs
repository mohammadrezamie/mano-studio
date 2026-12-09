//! Independent byte-transfer and interrupt-boundary checks for named Mano I/O.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer, StepError},
    rtl::{assembly_to_rtl, translate_auto, ReverseMode},
};

fn word_for(mnemonic: &str, word: u16, source: &str) -> u16 {
    for mode in [ReverseMode::Compact, ReverseMode::Addressed] {
        let reverse = assembly_to_rtl(mnemonic, mode).unwrap();
        assert_eq!(reverse.blocks.len(), 1);
        assert_eq!(reverse.blocks[0].word, word);
        let round_trip = translate_auto(&reverse.rtl).unwrap();
        assert_eq!(round_trip.len(), 1);
        assert_eq!(round_trip[0].assembly, mnemonic);
        assert_eq!(encode_listing(&round_trip[0].assembly).unwrap()[0].word, word);
    }
    let from_literal = translate_auto(source).unwrap();
    assert_eq!(from_literal.len(), 1);
    assert_eq!(from_literal[0].assembly, mnemonic);
    let entry = encode_listing(&from_literal[0].assembly).unwrap();
    assert_eq!(entry.len(), 1);
    assert_eq!(entry[0].word, word);
    word
}

fn machine(pc: u16, word: u16, ac: u16, flags: u8, input: u8) -> Computer {
    let mut cpu = Computer::default();
    cpu.set_pc(pc).unwrap();
    cpu.ac = ac;
    cpu.input = input;
    cpu.output = 0xa5;
    cpu.e = flags & 1 != 0;
    cpu.fgi = flags & 2 != 0;
    cpu.fgo = flags & 4 != 0;
    cpu.ien = flags & 8 != 0;
    cpu.memory[0x053] = 0xbeef;
    cpu.memory[usize::from((pc + 1) % 4096)] = 0x7001;
    cpu.memory[usize::from(pc)] = word;
    cpu
}

fn execute(input: Computer, expected: &Computer, word: u16) -> (Computer, MicroComputer) {
    let pc = input.pc();
    let mut direct = input.clone();
    let operation = direct.step().unwrap();
    assert_eq!((operation.address, operation.word, operation.effective_address), (pc, word, None));
    assert!(
        &direct == expected,
        "instruction state differs, word={word:04X} PC={pc:03X} AC={:04X}",
        input.ac,
    );

    let mut micro = MicroComputer::new(input);
    let initial = micro.registers();
    for timing in 0..=3 {
        let frame = micro.tick().unwrap();
        assert_eq!(frame.timing, timing);
        assert_eq!(frame.after.pc, if timing == 0 { pc } else { expected.pc() });
        assert_eq!(frame.after.sc, (timing + 1) % 4);
        assert_eq!(frame.memory_read, (timing == 1).then_some((pc, word)));
        assert_eq!(frame.memory_write, None);
        assert_eq!(frame.after.e, expected.e);
        assert_eq!(frame.after.running, expected.running);
        let active = timing == 3;
        assert_eq!(frame.after.ac, if active { expected.ac } else { initial.ac });
        assert_eq!(frame.after.input, expected.input);
        assert_eq!(frame.after.output, if active { expected.output } else { initial.output });
        assert_eq!(frame.after.fgi, if active { expected.fgi } else { initial.fgi });
        assert_eq!(frame.after.fgo, if active { expected.fgo } else { initial.fgo });
        assert_eq!(frame.after.ien, if active { expected.ien } else { initial.ien });
    }
    assert!(micro.machine() == expected, "microcycle state differs, word={word:04X} PC={pc:03X}");
    (direct, micro)
}

fn refuse_interrupt(direct: &mut Computer, micro: &mut MicroComputer) {
    let prior = direct.clone();
    let prior_micro = micro.clone();
    assert_eq!(direct.step(), Err(StepError::InterruptPending));
    assert_eq!(micro.tick(), Err(StepError::InterruptPending));
    assert!(*direct == prior);
    assert!(*micro == prior_micro);
}

#[test]
fn input_and_output_are_byte_transfers_only_at_t3() {
    let inp = word_for("INP", 0xf800, "D7IT3pB11: AC(0-7) ← INPR, FGI ← 0, SC ← 0");
    let out = word_for("OUT", 0xf400, "D7IT3pB10: OUTR ← AC(0-7), FGO ← 0, SC ← 0");
    let mut cases = 0;
    for ac in 0..=u16::MAX {
        let [high, low] = ac.to_be_bytes();
        // For each high byte, visit every possible input and every prior low
        // byte once. This is not the Cartesian product of both low bytes.
        let input = low.wrapping_add(high).wrapping_add(1);
        let pc = ac % 4096;
        for flags in 0..8 {
            let from_input = machine(pc, inp, ac, flags, input);
            let mut in_result = from_input.clone();
            in_result.set_pc((pc + 1) % 4096).unwrap();
            in_result.ac = u16::from_be_bytes([high, input]);
            in_result.fgi = false;
            execute(from_input, &in_result, inp);

            let mut to_output = machine(pc, out, ac, flags, input);
            to_output.output = low.wrapping_add(1);
            let mut out_result = to_output.clone();
            out_result.set_pc((pc + 1) % 4096).unwrap();
            out_result.output = low;
            out_result.fgo = false;
            execute(to_output, &out_result, out);
            cases += 2;
        }
    }
    assert_eq!(cases, 1_048_576);

    // Data transfers must also preserve enabled IEN when neither ready flag
    // is set, so there is no pending interrupt at the boundary.
    for pc in [0x000, 0x123, 0xffe, 0xfff] {
        for word in [inp, out] {
            let cpu = machine(pc, word, 0xabcd, 9, 0xef);
            let mut expected = cpu.clone();
            expected.set_pc((pc + 1) % 4096).unwrap();
            if word == inp {
                expected.ac = 0xabef;
            } else {
                expected.output = 0xcd;
            }
            execute(cpu, &expected, word);
        }
    }
}

#[test]
fn enabling_and_disabling_respect_the_unimplemented_interrupt_boundary() {
    let ion = word_for("ION", 0xf080, "D7IT3pB7: IEN ← 1, SC ← 0");
    let iof = word_for("IOF", 0xf040, "D7IT3pB6: IEN ← 0, SC ← 0");
    let mut cases = 0;
    let mut preempted = 0;
    let mut newly_pending = 0;
    for pc in 0..4096 {
        for flags in 0..16 {
            for word in [ion, iof] {
                let initial = machine(pc, word, 0x1234, flags, 0xdc);
                if initial.ien && (initial.fgi || initial.fgo) {
                    let mut direct = initial.clone();
                    let mut micro = MicroComputer::new(initial);
                    refuse_interrupt(&mut direct, &mut micro);
                    preempted += 1;
                } else {
                    let mut expected = initial.clone();
                    expected.set_pc((pc + 1) % 4096).unwrap();
                    expected.ien = word == ion;
                    let (mut direct, mut micro) = execute(initial, &expected, word);
                    if expected.ien && (expected.fgi || expected.fgo) {
                        // ION completed at T3. The next T0 refuses rather than
                        // pretending that this model can service an interrupt.
                        refuse_interrupt(&mut direct, &mut micro);
                        newly_pending += 1;
                    }
                }
                cases += 1;
            }
        }
    }
    assert_eq!(cases, 131_072);
    assert_eq!(preempted, 49_152);
    assert_eq!(newly_pending, 24_576);
}
