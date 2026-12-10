//! Independent ADD boundary oracle: unsigned carry is replaced, not added in.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::translate_auto,
};

fn translated_word(field: u16, indirect: bool) -> u16 {
    let source = if indirect {
        format!("AC ← AC + M[M[{field:03X}]]")
    } else {
        format!("AC ← AC + M[{field:03X}]")
    };
    let expected = format!("ADD {}{field:03X}", if indirect { "I " } else { "" });
    let word = (if indirect { 0x9000 } else { 0x1000 }) + field;
    let listing = translate_auto(&source).unwrap();
    assert_eq!(listing.len(), 1);
    assert_eq!(listing[0].assembly, expected);
    let encoded = encode_listing(&listing[0].assembly).unwrap();
    assert_eq!(encoded.len(), 1);
    assert_eq!(encoded[0].word, word);
    encoded[0].word
}

fn verify(word: u16, ac: u16, operand: u16, e: bool, indirect: bool) {
    let field = word % 4096;
    let target = if indirect { (field + 0x619) % 4096 } else { field };
    // These offsets avoid collisions with the data and pointer slots, and
    // cover every PC, encoded field and effective address across the matrix.
    let pc = (field + 1) % 4096;
    let next_pc = (pc + 1) % 4096;
    let pointer_word = (ac / 4096) * 4096 + target;
    let mut initial = Computer::default();
    initial.set_pc(pc).unwrap();
    initial.ac = ac;
    initial.e = e;
    initial.input = 0x31;
    initial.output = 0x72;
    initial.fgi = ac % 2 == 0;
    initial.fgo = ac % 3 == 0;
    initial.ien = !initial.fgi && !initial.fgo;
    initial.memory[0xbbb] = 0x5a5a;
    initial.memory[usize::from(target)] = operand;
    if indirect {
        initial.memory[usize::from(field)] = pointer_word;
    }
    initial.memory[usize::from(pc)] = word;

    // Independent arithmetic reference. The previous E never contributes.
    let sum = u32::from(ac) + u32::from(operand);
    let result_ac = (sum % 65_536) as u16;
    let result_e = sum / 65_536 != 0;
    let mut expected = initial.clone();
    expected.set_pc(next_pc).unwrap();
    expected.ac = result_ac;
    expected.e = result_e;
    let mut instruction = initial.clone();
    let step = instruction.step().unwrap();
    assert_eq!((step.address, step.word, step.effective_address), (pc, word, Some(target)));
    assert!(instruction == expected, "AC={ac:04X} DR={operand:04X} E={e} I={indirect}");

    let mut micro = MicroComputer::new(initial);
    for time in 0..6 {
        let before = micro.registers();
        let tick = micro.tick().unwrap();
        assert_eq!(tick.before, before);
        assert_eq!(tick.timing, time);
        assert_eq!(tick.after.sc, (time + 1) % 6);
        assert_eq!(tick.after.pc, if time == 0 { pc } else { next_pc });
        assert_eq!(tick.after.ar, match time { 0 | 1 => pc, 2 => field, _ => target });
        assert_eq!(tick.after.ir, if time == 0 { 0 } else { word });
        assert_eq!(tick.after.i, time >= 2 && indirect);
        assert_eq!(tick.after.dr, if time >= 4 { operand } else { 0 });
        assert_eq!(tick.memory_read, match time {
            1 => Some((pc, word)),
            3 if indirect => Some((field, pointer_word)),
            4 => Some((target, operand)),
            _ => None,
        });
        assert_eq!(tick.memory_write, None);
        assert_eq!((tick.after.ac, tick.after.e), if time == 5 { (result_ac, result_e) } else { (ac, e) });
        assert_eq!((tick.after.input, tick.after.output, tick.after.fgi, tick.after.fgo, tick.after.ien, tick.after.running),
                   (expected.input, expected.output, expected.fgi, expected.fgo, expected.ien, true));
    }
    assert!(micro.machine() == &expected);
}

#[test]
fn add_checks_every_accumulator_at_the_carry_boundary_in_both_address_modes() {
    let mut cases = 0;
    for indirect in [false, true] {
        let words: Vec<u16> = (0..4096u16).map(|field| translated_word(field, indirect)).collect();
        for ac in 0..=u16::MAX {
            let below = u16::MAX - ac;
            // For AC=0 a carry is impossible; use zero and the maximum word.
            // Otherwise these two operands yield exactly FFFF and 10000.
            let above = if ac == 0 { 0 } else { below + 1 };
            for operand in [below, above] {
                for e in [false, true] {
                    verify(words[usize::from(ac % 4096)], ac, operand, e, indirect);
                    cases += 1;
                }
            }
        }
    }
    assert_eq!(cases, 524_288);
}
