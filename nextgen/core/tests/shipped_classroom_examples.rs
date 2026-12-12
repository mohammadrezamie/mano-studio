use mano_core::{
    assembly::{assemble_program, encode_listing},
    basic::Computer,
    rtl::{
        assembly_to_program_rtl, rtl_program_to_assembly, translate_auto, translate_timed,
        translate_untimed,
    },
};

const ADD: &str = include_str!("../../../examples/add.rtl");
const ADD_ASSEMBLY: &str = include_str!("../../../examples/add.asm");
const TIMED: &str = include_str!("../../../examples/add_store_timed.rtl");
const UNTIMED: &str = include_str!("../../../examples/add_store_untimed.rtl");
const GENERIC_ASSEMBLY: &str = include_str!("../../../examples/add_store.asm");

fn variants(source: &str) -> Vec<String> {
    let rows = source.lines().collect::<Vec<_>>();
    ["\n", "\r\n", "\r"].into_iter().flat_map(|ending| {
        let body = rows.join(ending);
        [body.clone(), format!("\u{feff}{body}{ending}")]
    }).collect()
}

#[test]
fn shipped_generic_add_store_examples_are_equivalent_without_inventing_addresses() {
    let expected = ["ADD X", "STA X"];
    assert_eq!(GENERIC_ASSEMBLY.lines().collect::<Vec<_>>(), expected);
    for source in variants(TIMED) {
        let items = translate_auto(&source).expect("shipped timed source must open in automatic mode");
        let explicit = translate_timed(&source).expect("shipped source must work in timed mode");
        let actual: Vec<_> = items.iter().map(|row| row.assembly.as_str()).collect();
        assert_eq!(actual, expected);
        assert_eq!(explicit.iter().map(|row| row.assembly()).collect::<Vec<_>>(), expected);
        assert_eq!(encode_listing(&actual.join("\n")).unwrap_err().code, "ASM_UNRESOLVED");
    }
    for source in variants(UNTIMED) {
        for items in [translate_auto(&source), translate_untimed(&source)] {
            let items = items.expect("shipped unlabeled source must open without timing labels");
            let actual: Vec<_> = items.iter().map(|row| row.assembly.as_str()).collect();
            assert_eq!(actual, expected);
            assert_eq!(encode_listing(&actual.join("\n")).unwrap_err().code, "ASM_UNRESOLVED");
        }
    }
}

#[test]
fn shipped_add_example_round_trips_the_executable_image_and_runs_real_carry_cases() {
    let expected_words = [0x2100, 0x1101, 0x3102, 0x7001];
    let expected = ADD_ASSEMBLY.lines().collect::<Vec<_>>();
    for source in variants(ADD) {
        let result = translate_auto(&source).unwrap();
        assert_eq!(result.iter().map(|row| row.line).collect::<Vec<_>>(), [2, 3, 4, 5]);
        assert_eq!(result.iter().map(|row| row.assembly.as_str()).collect::<Vec<_>>(), expected);
        let source = result.iter().map(|row| row.assembly.as_str()).collect::<Vec<_>>().join("\n");
        let timed = assembly_to_program_rtl(&source).unwrap();
        let backward = rtl_program_to_assembly(&timed.rtl).unwrap();
        let program = assemble_program(&backward.assembly).unwrap();
        assert_eq!(program.entry, 0);
        assert_eq!((timed.words, timed.data_words), (4, 0));
        assert_eq!(program.words.iter().map(|row| row.word).collect::<Vec<_>>(), expected_words);
        for (lhs, rhs) in [(0u16, 0u16), (0x1234, 0x4321), (0xFFFF, 1), (0x8000, 0x8000)] {
            let mut cpu = Computer::default();
            cpu.load_program(&program).unwrap();
            cpu.memory[0x100] = lhs;
            cpu.memory[0x101] = rhs;
            cpu.memory[0x102] = 0x5555;
            cpu.memory[0x103] = 0xA55A;
            for expected_word in expected_words {
                assert_eq!(cpu.step().unwrap().word, expected_word);
            }
            let sum = u32::from(lhs) + u32::from(rhs);
            assert_eq!((cpu.pc(), cpu.running, cpu.ac, cpu.e), (4, false, sum as u16, sum > 0xFFFF));
            assert_eq!(&cpu.memory[0x100..=0x103], &[lhs, rhs, sum as u16, 0xA55A]);
        }
    }
}

#[test]
fn shipped_non_equivalent_fragment_stays_out_of_the_strict_instruction_path() {
    let source = include_str!("../../../examples/non_equivalent_microoperations.rtl");
    for variant in variants(source) {
        let fault = translate_auto(&variant).unwrap_err();
        assert_eq!((fault.code, fault.line), ("RTL_UNTIMED_NO_EQUIVALENT", 3));
    }
}
