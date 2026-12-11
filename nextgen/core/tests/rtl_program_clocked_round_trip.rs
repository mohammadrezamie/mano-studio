//! Full-program interchange: execute original and rebuilt sparse images on the
//! real clocked CPU, then assert independent, literal execution expectations.
use mano_core::{
    assembly::assemble_program,
    basic::{Computer, MicroComputer, StepError, Tick},
    rtl::{assembly_to_program_rtl, rtl_program_to_assembly},
};

fn boot(source: &str, input: Option<u8>) -> MicroComputer {
    let mut machine = Computer::default();
    machine.load_program(&assemble_program(source).unwrap()).unwrap();
    if let Some(byte) = input {
        machine.fgo = false;
        let mut cpu = MicroComputer::with_interrupts(machine);
        assert!(cpu.offer_input(byte));
        cpu
    } else {
        MicroComputer::new(machine)
    }
}

fn round_trip(source: &str, input: Option<u8>) -> (MicroComputer, Vec<Tick>) {
    let mut original = boot(source, input);
    let rtl = assembly_to_program_rtl(source).unwrap();
    let rebuilt_source = rtl_program_to_assembly(&rtl.rtl).unwrap().assembly;
    let mut rebuilt = boot(&rebuilt_source, input);
    assert_eq!(original, rebuilt, "entry, registers and memory before execution");
    let mut trace = Vec::new();
    for _ in 0..96 {
        let clock = original.tick().unwrap();
        assert_eq!(rebuilt.tick().unwrap(), clock, "clock {}", trace.len());
        assert_eq!(original.machine(), rebuilt.machine(), "entire RAM and machine state");
        trace.push(clock);
        if !clock.after.running {
            assert_eq!(original.tick(), Err(StepError::Halted));
            assert_eq!(rebuilt.tick(), Err(StepError::Halted));
            return (rebuilt, trace);
        }
    }
    panic!("a short classroom fixture did not halt");
}

fn fetch_addresses(trace: &[Tick]) -> Vec<u16> {
    trace.iter().filter(|clock| !clock.interrupt && clock.timing == 0)
        .map(|clock| clock.before.pc).collect()
}

fn writes(trace: &[Tick]) -> Vec<(u16, u16)> {
    trace.iter().filter_map(|clock| clock.memory_write).collect()
}

fn subroutine(lhs: u16, rhs: u16, counter: u16) -> String {
    format!("ORG 320\nSUBP, HEX F200\nADDP, HEX F301\nCOUNTP, HEX F302\n        ORG 100\nLDA 300\nADD I ADDP\nBSA I SUBP\nSTA 303\nHLT\n        ORG 200\nRET, HEX FFFF\nISZ I COUNTP\nBUN 204\nCMA\nBUN I RET\n        ORG 300\nHEX {lhs:04X}\nHEX {rhs:04X}\nHEX {counter:04X}\nHEX 7001\nEND")
}

#[test]
fn sparse_data_indirection_and_subroutine_writes_match_literal_oracle() {
    let edges = [0, 1, 0x7fff, 0x8000, 0xa55a, 0xffff];
    for lhs in edges {
        for rhs in edges {
            for counter in [0, 0xfffe, 0xffffu16] {
                let (cpu, trace) = round_trip(&subroutine(lhs, rhs, counter), None);
                let wide = u32::from(lhs) + u32::from(rhs);
                let skipped = counter == 0xffff;
                let ac = if skipped { !(wide as u16) } else { wide as u16 };
                let expected_branch = if skipped { 0x203 } else { 0x202 };
                assert_eq!(fetch_addresses(&trace), [0x100, 0x101, 0x102, 0x201, expected_branch, 0x204, 0x103, 0x104]);
                assert_eq!(writes(&trace), [(0x200, 0x103), (0x302, counter.wrapping_add(1)), (0x303, ac)]);
                assert_eq!((cpu.registers().ac, cpu.registers().e, cpu.registers().pc), (ac, wide > 0xffff, 0x105));
                assert_eq!(cpu.machine().memory[0x321], 0xf301);
            }
        }
    }
}

#[test]
fn interrupt_return_and_input_survive_round_trip_for_every_byte() {
    let source = "ORG 000\nHEX 7001\nORG 100\nION\nCLA\nHLT\n        ORG 001\nINP\nION\nBUN I 000\nEND";
    for byte in 0..=u8::MAX {
        let (cpu, trace) = round_trip(source, Some(byte));
        assert_eq!(fetch_addresses(&trace), [0x100, 0x101, 1, 2, 3, 0x102]);
        assert_eq!(trace.iter().filter(|clock| clock.interrupt).map(|clock| clock.timing)
            .collect::<Vec<_>>(), [0, 1, 2]);
        assert_eq!(writes(&trace), [(0, 0x102)]);
        let final_state = cpu.registers();
        assert_eq!((final_state.ac, final_state.pc), (u16::from(byte), 0x103));
        assert!(final_state.ien && !final_state.fgi && !final_state.r);
    }
}

#[test]
fn sparse_execution_wraps_twelve_bit_pc_and_treats_code_shaped_data_as_data() {
    let source = "ORG 002\nHEX C000\nORG FFE\nLDA 002\nINC\n        ORG 000\nSTA 003\nHLT\nORG 003\nHEX 7001\nEND";
    let (cpu, trace) = round_trip(source, None);
    assert_eq!(fetch_addresses(&trace), [0xffe, 0xfff, 0, 1]);
    assert_eq!(writes(&trace), [(3, 0xc001)]);
    assert_eq!((cpu.registers().ac, cpu.registers().pc), (0xc001, 2));
}

#[test]
fn a_valid_changed_data_pointer_changes_execution_instead_of_reusing_old_output() {
    let source = subroutine(1, 0xffff, 0);
    let rtl = assembly_to_program_rtl(&source).unwrap().rtl;
    assert!(rtl.contains("DATA 321 F301"));
    let changed = rtl.replacen("DATA 321 F301", "DATA 321 F300", 1);
    let decoded = rtl_program_to_assembly(&changed).unwrap();
    let (cpu, trace) = round_trip(&decoded.assembly, None);
    assert_eq!(writes(&trace), [(0x200, 0x103), (0x302, 1), (0x303, 2)]);
    assert!(!cpu.registers().e);
}
