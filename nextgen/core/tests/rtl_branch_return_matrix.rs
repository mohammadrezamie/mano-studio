//! Exercise source RTL, encoded operation words, and both execution views
//! against an independent return-address and 12-bit wrap oracle.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::translate_auto,
};

fn translated_word(source: &str, mnemonic: &str, expected: u16) -> u16 {
    let instructions = translate_auto(source).unwrap();
    assert_eq!(instructions.len(), 1, "{source}");
    assert_eq!(instructions[0].assembly, mnemonic, "{source}");
    let listing = encode_listing(&instructions[0].assembly).unwrap();
    assert_eq!(listing.len(), 1, "{source}");
    assert_eq!(listing[0].word, expected, "{source}");
    listing[0].word
}

fn call_word(operand: u16, indirect: bool) -> u16 {
    let operand_rtl = if indirect {
        format!("M[{operand:03X}]")
    } else {
        format!("{operand:03X}")
    };
    let source = format!("M[{operand_rtl}] ← PC, PC ← {operand_rtl} + 1");
    let mnemonic = if indirect {
        format!("BSA I {operand:03X}")
    } else {
        format!("BSA {operand:03X}")
    };
    let opcode = if indirect { 0xd000 } else { 0x5000 };
    translated_word(&source, &mnemonic, opcode | operand)
}

fn return_word(slot: u16) -> u16 {
    translated_word(
        &format!("PC ← M[{slot:03X}]"),
        &format!("BUN I {slot:03X}"),
        0xc000 | slot,
    )
}

fn next_address(address: u16) -> u16 {
    (u32::from(address) + 1).rem_euclid(4096) as u16
}

fn verify_call_return(
    call_pc: u16,
    slot: u16,
    pointer: Option<u16>,
    call_word: u16,
    return_word: u16,
) {
    let entry = next_address(slot);
    let return_pc = next_address(call_pc);
    let old_pointer = pointer.map(|address| (address, 0xa000 | slot));
    let mut initial = Computer::default();
    initial.set_pc(call_pc).unwrap();
    initial.ac = call_pc ^ 0xcafe;
    initial.e = (call_pc ^ slot) & 1 != 0;
    initial.memory[usize::from(slot)] = 0xdead;
    if let Some((address, value)) = old_pointer {
        initial.memory[usize::from(address)] = value;
    }
    initial.memory[usize::from(call_pc)] = call_word;
    initial.memory[usize::from(entry)] = return_word;
    let original_slot = initial.memory[usize::from(slot)];

    let mut after_call = initial.clone();
    after_call.set_pc(entry).unwrap();
    after_call.memory[usize::from(slot)] = return_pc;
    let mut after_return = after_call.clone();
    after_return.set_pc(return_pc).unwrap();

    let mut machine = initial.clone();
    let call = machine.step().unwrap();
    assert_eq!(
        (call.address, call.word, call.effective_address),
        (call_pc, call_word, Some(slot)),
    );
    assert_eq!(machine, after_call);
    let resume = machine.step().unwrap();
    assert_eq!(
        (resume.address, resume.word, resume.effective_address),
        (entry, return_word, Some(return_pc)),
    );
    assert_eq!(machine, after_return);

    let mut micro = MicroComputer::new(initial);
    for timing in 0..=5 {
        let tick = micro.tick().unwrap();
        assert_eq!(tick.timing, timing);
        assert_eq!(tick.memory_write, (timing == 4).then_some((slot, return_pc)));
        assert_eq!(
            micro.machine().memory[usize::from(slot)],
            if timing < 4 { original_slot } else { return_pc },
        );
        if timing == 3 {
            assert_eq!(tick.memory_read, old_pointer);
        }
        if timing == 4 {
            assert_eq!((tick.after.ar, tick.after.pc), (entry, return_pc));
        }
        if timing == 5 {
            assert_eq!((tick.after.sc, tick.after.pc), (0, entry));
        }
    }
    assert_eq!(micro.machine(), &after_call);
    for timing in 0..=4 {
        let tick = micro.tick().unwrap();
        assert_eq!(tick.timing, timing);
        assert_eq!(tick.memory_write, None);
        if timing == 3 {
            assert_eq!(tick.memory_read, Some((slot, return_pc)));
        }
        if timing == 4 {
            assert_eq!((tick.after.sc, tick.after.pc), (0, return_pc));
        }
    }
    assert_eq!(micro.machine(), &after_return);
}

#[test]
fn rtl_call_return_covers_every_slot_and_both_addressing_modes() {
    let mut cases = 0;
    for slot in 0..0x1000 {
        let entry = next_address(slot);
        let ret = return_word(slot);
        for call_pc in [0x000, 0x155, 0xffe, 0xfff] {
            // The call and return instructions must occupy distinct cells.
            if call_pc == slot || call_pc == entry {
                continue;
            }
            let pointer = (0..0x1000)
                .find(|addr| ![slot, entry, call_pc].contains(addr))
                .unwrap();
            verify_call_return(call_pc, slot, None, call_word(slot, false), ret);
            verify_call_return(call_pc, slot, Some(pointer), call_word(pointer, true), ret);
            cases += 2;
        }
    }
    assert_eq!(cases, 32_752);
}

#[test]
fn a_wrapping_call_can_overwrite_its_fetched_word_or_resolved_pointer() {
    // At FFF, fetch increments PC to zero before BSA writes the return slot.
    verify_call_return(
        0xfff,
        0xfff,
        None,
        call_word(0xfff, false),
        return_word(0xfff),
    );
    // The full pointer word is read at T3 before T4 overwrites that same cell.
    verify_call_return(
        0xffe,
        0xfff,
        Some(0xfff),
        call_word(0xfff, true),
        return_word(0xfff),
    );
}

#[test]
fn rtl_does_not_invent_a_call_from_incomplete_or_inconsistent_transfers() {
    for source in [
        "M[123] ← PC, PC ← 124 + 1",
        "M[M[123]] ← PC, PC ← M[124] + 1",
        "M[M[123]] ← PC, PC ← 123 + 1",
        "M[123] ← PC; PC ← 123 + 1",
        "M[123] ← PC, PC ← 123 + 2",
        "M[123] ← AC, PC ← 123 + 1",
        "T4: M[AR] ← PC, AR ← AR + 1",
        "D5T4: M[AR] ← PC, AR ← AR + 1; D4T5: PC ← AR, SC ← 0",
    ] {
        assert!(translate_auto(source).is_err(), "{source}");
    }
}
