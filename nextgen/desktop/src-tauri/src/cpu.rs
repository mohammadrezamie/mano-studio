//! Bounded offline native trace. No host code execution or filesystem access.
use mano_core::{assembly::assemble_program,basic::{Computer,MicroComputer,Registers,StepError}};
#[derive(serde::Serialize)]
pub struct Frame{
    pub timing:u8,
    pub registers:Snapshot,
    pub memory_write:Option<(u16,u16)>,
    pub memory_read:Option<(u16,u16)>,
    pub rtl:&'static str,
    pub source_line:Option<usize>,
}
#[derive(serde::Serialize)]
pub struct Snapshot{
    ar:u16,dr:u16,ir:u16,ac:u16,pc:u16,sc:u8,i:bool,e:bool,
    running:bool,fgi:bool,fgo:bool,ien:bool,input:u8,output:u8,
}
impl From<Registers> for Snapshot{
    fn from(r:Registers)->Self{Self{ar:r.ar,dr:r.dr,ir:r.ir,ac:r.ac,pc:r.pc,sc:r.sc,i:r.i,e:r.e,running:r.running,fgi:r.fgi,fgo:r.fgo,ien:r.ien,input:r.input,output:r.output}}
}
#[derive(serde::Serialize)]
pub struct Trace{
    initial:Snapshot,
    image:Vec<(u16,u16)>,
    frames:Vec<Frame>,
    stop:&'static str,
}
#[derive(serde::Serialize)]
pub struct Fault{line:usize,column:Option<usize>,code:&'static str,message:&'static str}
#[tauri::command]
pub fn trace_cpu(source:String,limit:u16)->Result<Trace,Fault>{
    if limit==0||limit>512{return Err(Fault{line:1,column:None,code:"CPU_LIMIT",message:"Trace limit must be 1–512 clocks"});}
    let program=assemble_program(&source).map_err(|d|Fault{line:d.line,column:d.column,code:d.code,message:d.message})?;
    let image=program.words.iter().map(|w|(w.address,w.word)).collect();
    let source_lines=program.words.iter().map(|w|(w.address,w.line,w.word)).collect::<Vec<_>>();
    let mut fetched=None;
    let mut machine=Computer::default();
    machine.load_program(&program).map_err(|_|Fault{line:1,column:None,code:"CPU_LOAD",message:"Cannot load program image"})?;
    let mut cpu=MicroComputer::new(machine);
    let initial=cpu.registers().into();
    let mut frames=Vec::with_capacity(usize::from(limit));
    let mut stop="LIMIT";
    for _ in 0..limit{
        match cpu.tick(){
            Ok(t)=>{
                let halted=!t.after.running;
                if t.timing==0{fetched=None;}
                if t.timing==1{
                    if let Some((address,word))=t.memory_read{
                        fetched=source_lines.iter().find(|&&(a,_,w)|a==address&&w==word).map(|&(_,l,_)|l);
                    }
                }
                frames.push(Frame{timing:t.timing,registers:t.after.into(),memory_write:t.memory_write,memory_read:t.memory_read,rtl:t.rtl(),source_line:fetched});
                if halted{stop="HALT";break;}
            }
            Err(e)=>{
                stop=match e{StepError::Halted=>"HALT",StepError::InterruptPending=>"INTERRUPT_PENDING",StepError::UnsupportedWord(_)=>"UNSUPPORTED_WORD",StepError::InvalidPc=>"INVALID_PC"};
                break;
            }
        }
    }
    Ok(Trace{initial,image,frames,stop})
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn academy_add_programs_match_actual_native_trace() {
        // Independent literal cases: positive overflow, unsigned carry,
        // negative overflow with carry, and ordinary addition.
        for (a, b, ac, carry, overflow) in [
            (0x7fffu16, 0x0001u16, 0x8000u16, false, true),
            (0xffff, 0x0001, 0x0000, true, false),
            (0x8000, 0x8000, 0x0000, true, true),
            (0x0005, 0x0002, 0x0007, false, false),
        ] {
            let source = format!("ORG 100\nLDA A\nADD B\nHLT\nORG 300\nA, HEX {a:04X}\nB, HEX {b:04X}\nEND");
            let trace = trace_cpu(source, 32).unwrap_or_else(|fault| panic!("{} at line {}: {}", fault.code, fault.line, fault.message));
            assert_eq!(trace.stop, "HALT");
            assert_eq!(trace.initial.pc, 0x100);
            assert_eq!(trace.frames.len(), 16);
            assert_eq!(trace.image.len(), 5);
            for (address, word) in [(0x100,0x2300),(0x101,0x1301),(0x102,0x7001),(0x300,a),(0x301,b)] {
                assert!(trace.image.contains(&(address,word)), "missing image word at {address:03X}");
            }
            let (index, frame) = trace.frames.iter().enumerate()
                .find(|(_, f)| f.timing == 5 && f.source_line == Some(3)).expect("completed ADD");
            assert_eq!(trace.frames.iter().filter(|f| f.timing == 5 && f.source_line == Some(3)).count(), 1);
            assert_eq!(index, 11);
            let before = &trace.frames[index-1].registers;
            assert_eq!(before.ac, a);
            assert_eq!(before.dr, b);
            assert_eq!((frame.registers.ac, frame.registers.e, frame.registers.sc), (ac,carry,0));
            assert_eq!(frame.registers.dr, b);
            assert!(frame.registers.running);
            let signed_sum = i32::from(a as i16) + i32::from(b as i16);
            assert_eq!(!(-32768..=32767).contains(&signed_sum), overflow);
            assert_eq!(frame.memory_read, None);
            assert_eq!(frame.memory_write, None);
            assert_eq!(trace.frames[index-1].memory_read, Some((0x301,b)));
            assert_eq!(trace.frames[index-1].source_line, Some(3));
            let last = trace.frames.last().unwrap();
            assert!(!last.registers.running);
            assert_eq!(last.source_line, Some(4));
            assert_eq!(last.registers.ac, ac);
            assert_eq!(last.registers.e, carry);
            assert!(trace.frames.iter().all(|f| f.memory_write.is_none()));
        }
    }

    #[test]
    fn academy_add_trace_does_not_claim_completion_when_truncated() {
        let source = "ORG 100\nLDA A\nADD B\nHLT\nORG 300\nA, HEX 7FFF\nB, HEX 0001\nEND";
        for limit in 1..16 {
            let trace = trace_cpu(source.into(), limit).unwrap_or_else(|fault| panic!("{}", fault.code));
            assert_eq!(trace.stop, "LIMIT");
            assert_eq!(trace.frames.len(), usize::from(limit));
            assert!(trace.frames.last().unwrap().registers.running);
            let add_completed = trace.frames.iter().any(|f| f.timing == 5 && f.source_line == Some(3));
            assert_eq!(add_completed, limit >= 12);
        }
    }
}
