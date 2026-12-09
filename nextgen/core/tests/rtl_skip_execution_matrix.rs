//! Test real skip encodings and execution without using either CPU as the oracle.
use mano_core::{
    assembly::encode_listing,
    basic::{Computer, MicroComputer},
    rtl::{assembly_to_rtl, translate_auto, ReverseMode},
};

const FORMS: [(&str, u16, &str); 6] = [
    ("SPA", 0x7010, "AC(15) = 0"),
    ("SNA", 0x7008, "AC(15) = 1"),
    ("SZA", 0x7004, "AC = 0"),
    ("SZE", 0x7002, "E = 0"),
    ("SKI", 0xf200, "FGI = 1"),
    ("SKO", 0xf100, "FGO = 1"),
];

fn encode(source: &str, mnemonic: &str) -> u16 {
    let asm = translate_auto(source).unwrap();
    assert_eq!(asm.len(), 1, "{source}");
    assert_eq!(asm[0].assembly, mnemonic, "{source}");
    let listing = encode_listing(&asm[0].assembly).unwrap();
    assert_eq!(listing.len(), 1);
    listing[0].word
}

fn next(pc: u16, count: u32) -> u16 {
    ((u32::from(pc) + count) % 4096) as u16
}

fn verify(word: u16, pc: u16, ac: u16, flags: u8, skip: bool) {
    let mut before = Computer::default();
    before.set_pc(pc).unwrap();
    before.ac = ac;
    before.e = flags & 1 != 0;
    before.fgi = flags & 2 != 0;
    before.fgo = flags & 4 != 0;
    before.input = 0x5a;
    before.output = 0xa5;
    let fallthrough = next(pc, 1);
    let target = next(pc, 1 + u32::from(skip));
    before.memory[usize::from(pc)] = word;
    before.memory[usize::from(fallthrough)] = 0x7001;
    before.memory[usize::from(next(pc, 2))] = 0x7800;

    let mut expected = before.clone();
    expected.set_pc(target).unwrap();
    let mut cpu = before.clone();
    let result = cpu.step().unwrap();
    assert_eq!((result.address, result.word, result.effective_address), (pc, word, None));
    assert!(
        cpu == expected,
        "instruction state mismatch: IR={word:04X} PC={pc:03X} AC={ac:04X} flags={flags}"
    );

    let mut micro = MicroComputer::new(before);
    for timing in 0..=3 {
        let tick = micro.tick().unwrap();
        assert_eq!(tick.timing, timing);
        assert_eq!(tick.after.sc, (timing + 1) % 4);
        assert_eq!(tick.after.pc, [pc, fallthrough, fallthrough, target][usize::from(timing)]);
        assert_eq!(tick.memory_read, (timing == 1).then_some((pc, word)));
        assert_eq!(tick.memory_write, None);
    }
    assert!(micro.machine() == &expected, "microcycle state mismatch: IR={word:04X} PC={pc:03X} AC={ac:04X} flags={flags}");
}

#[test]
fn all_six_skip_forms_round_trip_and_wrap_at_every_program_counter() {
    // All truth combinations for E, FGI and FGO; distinguish unsigned zero,
    // a strictly positive value, and a negative two's-complement value.
    let mut cases = 0;
    for (index, (mnemonic, expected_word, predicate)) in FORMS.into_iter().enumerate() {
        let source = format!("IF {predicate} THEN PC ← PC + 1");
        let word = encode(&source, mnemonic);
        assert_eq!(word, expected_word, "{source}");
        for mode in [ReverseMode::Compact, ReverseMode::Addressed] {
            let reverse = assembly_to_rtl(mnemonic, mode).unwrap();
            assert_eq!(reverse.blocks[0].word, expected_word);
            assert_eq!(encode(&reverse.rtl, mnemonic), expected_word);
        }
        for pc in 0..4096 {
            for (ac, nonnegative, zero) in [(0, true, true), (7, true, false), (0xffff, false, false)] {
                for flags in 0..8 {
                    let skip = [nonnegative, !nonnegative, zero, flags & 1 == 0,
                        flags & 2 != 0, flags & 4 != 0][index];
                    verify(word, pc, ac, flags, skip);
                    cases += 1;
                }
            }
        }
    }
    assert_eq!(cases, 589_824);
}

#[test]
fn accumulator_predicates_cover_all_65536_values_at_the_page_wrap() {
    for (index, (mnemonic, expected_word, predicate)) in FORMS.into_iter().take(3).enumerate() {
        let word = encode(&format!("IF {predicate} THEN PC ← PC + 1"), mnemonic);
        assert_eq!(word, expected_word);
        // FFE isolates a skip wrapping to 000 from the ordinary fetch to FFF.
        for value in i16::MIN..=i16::MAX {
            let skip = [value >= 0, value < 0, value == 0][index];
            verify(word, 0xffe, value as u16, (value as u8) & 7, skip);
        }
    }
}
