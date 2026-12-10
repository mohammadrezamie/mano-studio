//! Independent literal synchronous interrupt oracle, following the Mano RT0–RT2 cycle.
use mano_core::basic::{Computer,MicroComputer,StepError};

fn finish(cpu:&mut MicroComputer)->Vec<mano_core::basic::Tick>{
    let mut result=Vec::new();
    for _ in 0..7{
        let tick=cpu.tick().unwrap();
        result.push(tick);
        if tick.after.sc==0{return result;}
    }
    panic!("cycle did not finish");
}

#[test]
fn every_return_address_and_pending_flag_combination_services_exact_three_clocks(){
    let mut cases=0;
    for next_pc in 0..4096u16{
        for (fgi,fgo) in [(true,false),(false,true),(true,true)]{
            let pc=next_pc.wrapping_sub(1)&0xfff;
            let mut initial=Computer::default();
            initial.set_pc(pc).unwrap();initial.memory[usize::from(pc)]=0x7800;
            initial.ac=0x5aa5;initial.e=true;initial.ien=true;initial.fgi=fgi;initial.fgo=fgo;
            let mut cpu=MicroComputer::with_interrupts(initial);
            let normal=finish(&mut cpu);
            assert_eq!(normal.len(),4);
            assert!(normal.iter().all(|t|!t.interrupt));
            assert!(!normal[2].after.r&&normal[3].after.r);
            assert_eq!(cpu.registers().pc,next_pc);
            let before=cpu.machine().clone();
            let rt0=cpu.tick().unwrap();
            assert!(rt0.interrupt);assert_eq!((rt0.timing,rt0.after.ar,rt0.after.tr,rt0.after.pc,rt0.after.sc),(0,0,next_pc,next_pc,1));
            assert_eq!(rt0.memory_read,None);assert_eq!(rt0.memory_write,None);
            assert!(cpu.machine()==&before);
            let rt1=cpu.tick().unwrap();
            assert!(rt1.interrupt);assert_eq!((rt1.timing,rt1.after.pc,rt1.after.sc),(1,0,2));
            assert_eq!(rt1.memory_write,Some((0,next_pc)));assert_eq!(rt1.memory_read,None);
            let rt2=cpu.tick().unwrap();
            assert!(rt2.interrupt);assert_eq!((rt2.timing,rt2.after.pc,rt2.after.sc),(2,1,0));
            assert!(!rt2.after.ien&&!rt2.after.r);assert_eq!(rt2.memory_write,None);
            assert_eq!(rt0.after,rt1.before);assert_eq!(rt1.after,rt2.before);
            let mut expected=before;expected.memory[0]=next_pc;expected.set_pc(1).unwrap();expected.ien=false;
            assert!(cpu.machine()==&expected);
            cases+=1;
        }
    }
    assert_eq!(cases,12_288);
}

#[test]
fn ion_delays_request_and_inp_iof_sample_old_flags(){
    let mut c=Computer::default();c.fgo=true;c.memory[0]=0xf080;c.memory[1]=0x7800;
    let mut cpu=MicroComputer::with_interrupts(c);
    let ion=finish(&mut cpu);
    assert!(ion[3].after.ien&&!ion[3].after.r);
    let cla=finish(&mut cpu);
    assert!(cla[3].after.r);
    assert_eq!(finish(&mut cpu).len(),3);
    for word in [0xf040,0xf800,0xf400]{
        let mut c=Computer::default();c.ien=true;c.fgi=word!=0xf400;c.fgo=word==0xf400;c.memory[0]=word;
        let mut cpu=MicroComputer::with_interrupts(c);
        assert!(finish(&mut cpu).last().unwrap().after.r);
        assert_eq!(finish(&mut cpu).len(),3);
    }
}

#[test]
fn request_latched_during_memory_instruction_does_not_preempt_remaining_clocks(){
    let mut c=Computer::default();c.ien=true;c.memory[0]=0x2100;c.memory[0x100]=0xa55a;
    let mut cpu=MicroComputer::with_interrupts(c);
    let lda=finish(&mut cpu);
    assert_eq!(lda.len(),6);assert!(lda[3].after.r);
    assert!(lda.iter().all(|t|!t.interrupt));
    assert_eq!(lda[4].memory_read,Some((0x100,0xa55a)));
    assert_eq!(lda[5].after.ac,0xa55a);
    assert_eq!(finish(&mut cpu)[1].memory_write,Some((0,1)));
}

#[test]
fn handler_consumes_input_and_returns_indirectly_without_spurious_request(){
    let mut c=Computer::default();c.set_pc(0x100).unwrap();c.fgo=false;c.fgi=true;c.input=0x42;
    c.memory[0x100]=0xf080;c.memory[0x101]=0x7800;c.memory[0x102]=0x7001;
    c.memory[1]=0xf800;c.memory[2]=0xf080;c.memory[3]=0xc000;
    let mut cpu=MicroComputer::with_interrupts(c);
    assert!(!finish(&mut cpu)[3].after.r);
    assert!(finish(&mut cpu)[3].after.r);
    assert_eq!(finish(&mut cpu)[1].memory_write,Some((0,0x102)));
    assert_eq!(finish(&mut cpu)[3].after.ac,0x42);
    assert!(!cpu.registers().fgi);
    finish(&mut cpu);
    let ret=finish(&mut cpu);
    assert_eq!(ret[3].memory_read,Some((0,0x102)));
    assert_eq!(cpu.registers().pc,0x102);
    assert!(!cpu.registers().r);
    finish(&mut cpu);assert!(!cpu.registers().running);
    assert_eq!(cpu.tick(),Err(StepError::Halted));
}

#[test]
fn old_constructor_still_refuses_pending_interrupt_and_no_request_when_flags_clear(){
    let mut c=Computer::default();c.ien=true;c.memory[0]=0x7800;
    let mut legacy=MicroComputer::new(c.clone());assert_eq!(legacy.tick(),Err(StepError::InterruptPending));
    c.fgo=false;let mut cpu=MicroComputer::with_interrupts(c);
    assert!(!finish(&mut cpu)[3].after.r);
}
