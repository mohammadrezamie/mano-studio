use mano_core::{
    assembly::encode_listing,
    basic::Computer,
    rtl::{translate_auto, translate_guided, translate_shorthand, translate_timed, translate_untimed},
};

#[test]
fn complement_spellings_keep_one_whole_register_and_instruction() {
    for (register, bit, word, expected) in [("AC", 9, 0x7200, "CMA"), ("E", 8, 0x7100, "CME")] {
        for rhs in [
            format!("{register}′"),
            format!("~{register}"),
            format!("¬ ({})", register.to_ascii_lowercase()),
            format!("~({register})"),
            format!("NOT({register})"),
            format!("not {}", register.to_ascii_lowercase()),
        ] {
            for arrow in ["←", ":=", "=", "<-"] {
                let body = format!("{register} {arrow} {rhs}");
                let scoped = format!("D7I′T3rB{bit}: {body}, SC ← 0");
                let split = format!("T3: SC ← 0; T3: {body}");
                let addressed = format!("#@mano-word {word:04X}\n{scoped}");
                let outputs = [
                    translate_shorthand(&body).map(|t| t[0].assembly()),
                    translate_auto(&body).map(|t| t[0].assembly.clone()),
                    translate_untimed(&body).map(|t| t[0].assembly.clone()),
                    translate_timed(&scoped).map(|t| t[0].assembly()),
                    translate_timed(&split).map(|t| t[0].assembly()),
                    translate_auto(&addressed).map(|t| t[0].assembly.clone()),
                ];
                for output in outputs {
                    let output = output.unwrap_or_else(|error| panic!("{body}: {error:?}"));
                    assert_eq!(output, expected);
                    assert_eq!(encode_listing(&output).unwrap()[0].word, word);
                }
                let guided = translate_guided(&body).unwrap();
                assert_eq!(guided.lines[0].assembly, expected);
                assert!(guided.guidance.is_none());
            }
        }
    }
}

#[test]
fn complement_aliases_never_override_operand_or_control_constraints() {
    for body in [
        "AC ← ~(E)", "E ← NOT(AC)", "AC ← NOT(AC(15))", "AC(15) ← NOT(AC(15))",
        "AC ← NOT(NOT(AC))", "AC ← ~((AC))", "AC ← NOT[AC]", "AC ← ~(AC + 1)",
        "AC ← ~(AC), E ← NOT(E)", "AC ← NOT(AC), AC ← NOT(AC)", "AC ← NOT(AC))", "E ← NOT(E E)",
    ] {
        for source in [body.to_owned(), format!("T3: {body}, SC ← 0")] {
            assert!(translate_auto(&source).is_err(), "{source}");
            assert!(translate_guided(&source).is_err(), "{source}");
        }
    }
    for source in [
        "T3: AC ← ~(AC)", "D7I′T3rB8: AC ← ~(AC), SC ← 0",
        "D7I T3: E ← NOT(E), SC ← 0", "T4: E ← NOT(E), SC ← 0",
        "#@mano-word 7200\nT3: E ← NOT(E), SC ← 0",
    ] {
        assert!(translate_timed(source).is_err(), "{source}");
        assert!(translate_auto(source).is_err(), "{source}");
    }
}

#[test]
fn machine_words_complement_only_the_expected_bits_for_every_ac_and_e() {
    let instructions = translate_auto("AC ← ~(AC); E ← NOT(E)").unwrap();
    let words = encode_listing(&instructions.iter().map(|r| r.assembly.as_str()).collect::<Vec<_>>().join("\n")).unwrap();
    let mut machine = Computer::default();
    machine.memory[0x100] = words[0].word;
    machine.memory[0x101] = words[1].word;
    machine.memory[0x200] = 0xabc8;
    for ac in 0..=u16::MAX {
        for e in [false, true] {
            machine.ac = ac;
            machine.e = e;
            machine.fgi = true;
            machine.fgo = false;
            machine.set_pc(0x100).unwrap();
            assert_eq!(machine.step().unwrap().word, 0x7200);
            assert_eq!((machine.ac, machine.e, machine.pc()), (!ac, e, 0x101));
            assert_eq!(machine.step().unwrap().word, 0x7100);
            assert_eq!((machine.ac, machine.e, machine.pc()), (!ac, !e, 0x102));
            assert_eq!(machine.memory[0x200], 0xabc8);
            assert!(machine.fgi && !machine.fgo && !machine.ien && machine.running);
        }
    }
}
