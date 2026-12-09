//! Check independent memory-transfer semantics through RTL, word encoding,
//! instruction execution, and the separate clock trace.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::translate_auto,
};

#[derive(Clone, Copy, Debug)]
enum Transfer {
    And,
    Load,
    Store,
}

impl Transfer {
    fn translated_word(self, field: u16, indirect: bool) -> u16 {
        let address = format!("{field:03X}");
        let cell = if indirect {
            format!("M[M[{address}]]")
        } else {
            format!("M[{address}]")
        };
        let (mnemonic, opcode, rtl) = match self {
            Self::And => ("AND", 0x0000, format!("AC ← {cell} ∧ AC")),
            Self::Load => ("LDA", 0x2000, format!("AC ← {cell}")),
            Self::Store => ("STA", 0x3000, format!("{cell} ← AC")),
        };
        let expected = format!("{mnemonic} {}{address}", if indirect { "I " } else { "" });
        let word = opcode | field | if indirect { 0x8000 } else { 0 };
        let translated = translate_auto(&rtl).unwrap();
        assert_eq!(translated.len(), 1, "{rtl}");
        assert_eq!(translated[0].assembly, expected, "{rtl}");
        let encoded = encode_listing(&translated[0].assembly).unwrap();
        assert_eq!(encoded.len(), 1, "{rtl}");
        assert_eq!(encoded[0].word, word, "{rtl}");
        encoded[0].word
    }
}

#[derive(Clone, Copy)]
struct Addressing {
    pc: u16,
    field: u16,
    target: u16,
    indirect: bool,
}

fn verify(operation: Transfer, word: u16, addressing: Addressing, initial_ac: u16, e: bool) {
    let Addressing { pc, field, target, indirect } = addressing;
    let store = matches!(operation, Transfer::Store);
    let mut initial = Computer::default();
    initial.set_pc(pc).unwrap();
    initial.ac = initial_ac;
    initial.e = e;
    initial.memory[0xbbb] = 0x5a5a;
    initial.memory[usize::from(target)] = 0xa53c ^ target.rotate_left(5);
    if indirect {
        // The high nibble is data, never part of the 12-bit effective address.
        initial.memory[usize::from(field)] = 0xd000 | target;
    }
    initial.memory[usize::from(pc)] = word;

    let old_data = initial.memory[usize::from(target)];
    let pointer = indirect.then(|| initial.memory[usize::from(field)]);
    if let Some(value) = pointer {
        assert_eq!(value % 4096, target);
    } else {
        assert_eq!(field, target);
    }
    let next_pc = ((u32::from(pc) + 1) % 4096) as u16;
    let mut expected = initial.clone();
    expected.set_pc(next_pc).unwrap();
    match operation {
        Transfer::And => expected.ac = initial_ac & old_data,
        Transfer::Load => expected.ac = old_data,
        Transfer::Store => expected.memory[usize::from(target)] = initial_ac,
    }

    let mut instruction = initial.clone();
    let result = instruction.step().unwrap();
    assert_eq!(
        (result.address, result.word, result.effective_address),
        (pc, word, Some(target)),
    );
    assert_eq!(instruction, expected, "{operation:?}, field {field:03X}");

    let mut micro = MicroComputer::new(initial);
    let last = if store { 4 } else { 5 };
    for clock in 0..=last {
        let tick = micro.tick().unwrap();
        assert_eq!(tick.timing, clock);
        let read = match clock {
            1 => Some((pc, word)),
            3 => pointer.map(|value| (field, value)),
            4 if !store => Some((target, old_data)),
            _ => None,
        };
        assert_eq!(tick.memory_read, read);
        assert_eq!(tick.memory_write, (store && clock == 4).then_some((target, initial_ac)));
        assert_eq!(tick.after.e, e);
        assert_eq!(tick.after.pc, if clock == 0 { pc } else { next_pc });
        assert_eq!(tick.after.ac, if clock == last { expected.ac } else { initial_ac });
        assert_eq!(
            micro.machine().memory[usize::from(target)],
            if store && clock == 4 { initial_ac } else { old_data },
        );
        if clock == 3 {
            assert_eq!(tick.after.ar, target);
        }
        if clock == 4 && !store {
            assert_eq!(tick.after.dr, old_data);
        }
        if clock == last {
            assert_eq!(tick.after.sc, 0);
        }
    }
    assert_eq!(micro.machine(), &expected, "{operation:?}, field {field:03X}");
}

#[test]
fn three_rtl_memory_transfers_cover_all_addresses_and_both_carry_states() {
    let mut cases = 0;
    for operation in [Transfer::And, Transfer::Load, Transfer::Store] {
        for field in 0u16..4096 {
            for indirect in [false, true] {
                let word = operation.translated_word(field, indirect);
                // Offset maps every field to a distinct effective address,
                // covering the complete 12-bit domain in both address modes.
                let target = if indirect { (field + 0x619) % 4096 } else { field };
                let pc = if indirect && field == 0xfff { 0x000 } else { 0xfff };
                for e in [false, true] {
                    let ac = field.rotate_left(3) ^ if e { 0xa5a5 } else { 0x5a5a };
                    verify(operation, word, Addressing { pc, field, target, indirect }, ac, e);
                    cases += 1;
                }
            }
        }
    }
    assert_eq!(cases, 49_152);
}

#[test]
fn instruction_pointer_and_operand_can_intentionally_share_a_word() {
    for operation in [Transfer::And, Transfer::Load, Transfer::Store] {
        for cell in [0x000, 0xfff] {
            for indirect in [false, true] {
                let word = operation.translated_word(cell, indirect);
                // The fetched instruction is also the data/pointer word.
                // When indirect, its low 12 bits point back to the same cell.
                verify(operation, word, Addressing { pc: cell, field: cell, target: cell, indirect }, 0x3c96, true);
            }
            let word = operation.translated_word(cell, true);
            // The pointer is itself the data word, but the code is elsewhere.
            verify(operation, word, Addressing { pc: cell ^ 0xfff, field: cell, target: cell, indirect: true }, 0xa639, false);
        }
    }
}
