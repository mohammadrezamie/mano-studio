//! Independent branch target and bus-activity oracle for BUN.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::translate_auto,
};

fn translated_word(field: u16, indirect: bool) -> u16 {
    let source = if indirect {
        format!("PC ← M[{field:03X}]")
    } else {
        format!("PC ← {field:03X}")
    };
    let expected = if indirect {
        format!("BUN I {field:03X}")
    } else {
        format!("BUN {field:03X}")
    };
    let word = (if indirect { 0xc000 } else { 0x4000 }) + field;
    let listing = translate_auto(&source).unwrap();
    assert_eq!(listing.len(), 1, "{source}");
    assert_eq!(listing[0].assembly, expected, "{source}");
    let encoded = encode_listing(&listing[0].assembly).unwrap();
    assert_eq!(encoded.len(), 1);
    assert_eq!(encoded[0].word, word);
    encoded[0].word
}

fn verify(field: u16, indirect: bool, word: u16, pc: u16, e: bool) -> u16 {
    let mut initial = Computer::default();
    initial.set_pc(pc).unwrap();
    initial.ac = 0x9ca5 ^ field;
    initial.e = e;
    initial.input = 0x31;
    initial.output = 0x72;
    initial.fgi = field % 2 == 0;
    initial.fgo = field % 3 == 0;
    initial.ien = !initial.fgi && !initial.fgo;
    let pointer_target = (field + 0x619) % 4096;
    let pointer_word = (field % 16) * 4096 + pointer_target;
    initial.memory[0xbbb] = 0x5a5a;
    if indirect {
        initial.memory[usize::from(field)] = pointer_word;
    }
    // When the pointer aliases the fetched instruction, that word itself
    // provides the address. It must not be dereferenced a second time.
    initial.memory[usize::from(pc)] = word;
    let pointer = if indirect {
        Some(if field == pc { word } else { pointer_word })
    } else {
        None
    };
    let target = if indirect && field != pc { pointer_target } else { field };
    let mut expected = initial.clone();
    expected.set_pc(target).unwrap();
    let mut instruction = initial.clone();
    let result = instruction.step().unwrap();
    assert_eq!((result.address, result.word, result.effective_address), (pc, word, Some(target)));
    assert!(instruction == expected, "field={field:03X}, I={indirect}, PC={pc:03X}");

    let fetch_pc = (pc + 1) % 4096;
    let mut micro = MicroComputer::new(initial);
    for time in 0..5 {
        let before = micro.registers();
        let tick = micro.tick().unwrap();
        assert_eq!(tick.before, before);
        assert_eq!(tick.timing, time);
        assert_eq!(tick.after.sc, (time + 1) % 5);
        assert_eq!(tick.after.pc, match time { 0 => pc, 4 => target, _ => fetch_pc });
        assert_eq!(tick.after.ar, match time { 0 | 1 => pc, 2 => field, _ => target });
        assert_eq!(tick.after.ir, if time == 0 { 0 } else { word });
        assert_eq!(tick.after.i, time >= 2 && indirect);
        assert_eq!(tick.after.dr, 0);
        let read = match time {
            1 => Some((pc, word)),
            3 => pointer.map(|value| (field, value)),
            _ => None,
        };
        assert_eq!(tick.memory_read, read);
        assert_eq!(tick.memory_write, None);
        assert_eq!((tick.after.ac, tick.after.e), (expected.ac, e));
        assert_eq!((tick.after.input, tick.after.output, tick.after.fgi, tick.after.fgo, tick.after.ien, tick.after.running),
                   (expected.input, expected.output, expected.fgi, expected.fgo, expected.ien, true));
    }
    assert!(micro.machine() == &expected);
    target
}

#[test]
fn bun_covers_every_encoded_and_effective_address_in_both_modes() {
    let mut cases = 0;
    for indirect in [false, true] {
        let mut reached = [false; 4096];
        for field in 0..4096u16 {
            let word = translated_word(field, indirect);
            for pc in [0, 0x155, 0xffe, 0xfff] {
                for e in [false, true] {
                    let target = verify(field, indirect, word, pc, e);
                    reached[usize::from(target)] = true;
                    cases += 1;
                }
            }
        }
        assert!(reached.iter().all(|seen| *seen));
    }
    assert_eq!(cases, 65_536);
}

#[test]
fn bun_self_branch_and_instruction_pointer_alias_across_the_address_space() {
    for field in 0..4096u16 {
        for indirect in [false, true] {
            let word = translated_word(field, indirect);
            assert_eq!(verify(field, indirect, word, field, true), field);
        }
    }
}
