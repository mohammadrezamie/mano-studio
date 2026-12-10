//! ISZ clock-domain oracle, including intentional memory aliases.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::translate_auto,
};

fn translated_word(field: u16, indirect: bool) -> u16 {
    let cell = if indirect {
        format!("M[M[{field:03X}]]")
    } else {
        format!("M[{field:03X}]")
    };
    let source = format!("{cell} ← {cell} + 1, IF {cell} = 0 THEN PC ← PC + 1");
    let expected = format!("ISZ {}{field:03X}", if indirect { "I " } else { "" });
    let word = (if indirect { 0xe000 } else { 0x6000 }) + field;
    let listing = translate_auto(&source).unwrap();
    assert_eq!(listing.len(), 1);
    assert_eq!(listing[0].assembly, expected);
    let encoded = encode_listing(&listing[0].assembly).unwrap();
    assert_eq!(encoded.len(), 1);
    assert_eq!(encoded[0].word, word);
    encoded[0].word
}

fn verify(word: u16, indirect: bool, field: u16, target: u16, pc: u16, data: u16, e: bool) {
    let pointer_word = (data / 4096) * 4096 + target;
    let mut initial = Computer::default();
    initial.set_pc(pc).unwrap();
    initial.ac = data ^ 0xa55a;
    initial.e = e;
    initial.input = 0x31;
    initial.output = 0x72;
    initial.fgi = data % 2 == 0;
    initial.fgo = data % 3 == 0;
    initial.ien = !initial.fgi && !initial.fgo;
    initial.memory[0xbbb] = 0x5a5a;
    initial.memory[usize::from(target)] = data;
    if indirect {
        initial.memory[usize::from(field)] = pointer_word;
    }
    initial.memory[usize::from(pc)] = word;
    let pointer = indirect.then(|| initial.memory[usize::from(field)]);
    assert_eq!(pointer.map_or(field, |p| p % 4096), target);
    let old_data = initial.memory[usize::from(target)];
    let result = ((u32::from(old_data) + 1) % 65_536) as u16;
    let fetch_pc = (pc + 1) % 4096;
    let final_pc = (fetch_pc + u16::from(result == 0)) % 4096;
    let mut expected = initial.clone();
    expected.memory[usize::from(target)] = result;
    expected.set_pc(final_pc).unwrap();

    let mut instruction = initial.clone();
    let step = instruction.step().unwrap();
    assert_eq!((step.address, step.word, step.effective_address), (pc, word, Some(target)));
    assert!(instruction == expected, "field={field:03X}, data={old_data:04X}, I={indirect}, PC={pc:03X}");
    let mut micro = MicroComputer::new(initial);
    for time in 0..7 {
        let before = micro.registers();
        let tick = micro.tick().unwrap();
        assert_eq!(tick.before, before);
        assert_eq!(tick.timing, time);
        assert_eq!(tick.after.sc, (time + 1) % 7);
        assert_eq!(tick.after.pc, match time { 0 => pc, 6 => final_pc, _ => fetch_pc });
        assert_eq!(tick.after.ar, match time { 0 | 1 => pc, 2 => field, _ => target });
        assert_eq!(tick.after.ir, if time == 0 { 0 } else { word });
        assert_eq!(tick.after.i, time >= 2 && indirect);
        assert_eq!(tick.after.dr, match time { 0..=3 => 0, 4 => old_data, _ => result });
        assert_eq!(tick.memory_read, match time {
            1 => Some((pc, word)),
            3 => pointer.map(|value| (field, value)),
            4 => Some((target, old_data)),
            _ => None,
        });
        assert_eq!(tick.memory_write, (time == 6).then_some((target, result)));
        assert_eq!(micro.machine().memory[usize::from(target)], if time == 6 { result } else { old_data });
        assert_eq!((tick.after.ac, tick.after.e), (expected.ac, e));
        assert_eq!((tick.after.input, tick.after.output, tick.after.fgi, tick.after.fgo, tick.after.ien, tick.after.running),
                   (expected.input, expected.output, expected.fgi, expected.fgo, expected.ien, true));
    }
    assert!(micro.machine() == &expected);
}

#[test]
fn isz_all_data_values_at_every_clock_in_both_address_modes() {
    let mut cases = 0;
    for indirect in [false, true] {
        let words: Vec<u16> = (0..4096u16).map(|field| translated_word(field, indirect)).collect();
        for data in 0..=u16::MAX {
            let field = data % 4096;
            let target = if indirect { (field + 0x619) % 4096 } else { field };
            let pc = (field + 1) % 4096;
            for e in [false, true] {
                verify(words[usize::from(field)], indirect, field, target, pc, data, e);
                cases += 1;
            }
        }
    }
    assert_eq!(cases, 262_144);
}

#[test]
fn isz_fetch_pointer_and_data_aliases_use_the_original_word_before_writing() {
    let mut cases = 0;
    for field in 0..4096u16 {
        let direct = translated_word(field, false);
        let indirect = translated_word(field, true);
        // Instruction and data are the same word.
        verify(direct, false, field, field, field, 0, false);
        // The instruction, pointer and data all occupy one cell.
        verify(indirect, true, field, field, field, 0, true);
        // Pointer and data are the same word, but the fetched instruction is distinct.
        // At FFF this is FFFF, so the overwritten pointer becomes zero and the PC skips.
        verify(indirect, true, field, field, (field + 1) % 4096, 0xffff, false);
        cases += 3;
    }
    assert_eq!(cases, 12_288);
}
