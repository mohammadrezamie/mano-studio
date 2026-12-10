//! Bounded offline native trace and resumable debug session. No host code execution.
use mano_core::{assembly::assemble_program,basic::{Computer,MicroComputer,Registers,StepError}};
use std::sync::Mutex;

const MAX_BATCH:u16=512;
const MAX_SESSION_CLOCKS:usize=4096;

#[derive(Clone,serde::Serialize)]
pub struct Frame{
    pub timing:u8,
    pub registers:Snapshot,
    pub memory_write:Option<(u16,u16)>,
    pub memory_read:Option<(u16,u16)>,
    pub rtl:&'static str,
    pub source_line:Option<usize>,
}
#[derive(Clone,serde::Serialize)]
pub struct Snapshot{
    ar:u16,dr:u16,ir:u16,ac:u16,pc:u16,sc:u8,i:bool,e:bool,
    running:bool,fgi:bool,fgo:bool,ien:bool,input:u8,output:u8,
}
impl From<Registers> for Snapshot{
    fn from(r:Registers)->Self{Self{ar:r.ar,dr:r.dr,ir:r.ir,ac:r.ac,pc:r.pc,sc:r.sc,i:r.i,e:r.e,running:r.running,fgi:r.fgi,fgo:r.fgo,ien:r.ien,input:r.input,output:r.output}}
}
#[derive(Clone,serde::Serialize)]
pub struct Trace{
    initial:Snapshot,
    image:Vec<(u16,u16)>,
    frames:Vec<Frame>,
    stop:&'static str,
}
#[derive(Debug,serde::Serialize)]
pub struct Fault{line:usize,column:Option<usize>,code:&'static str,message:&'static str}
fn fault(code:&'static str,message:&'static str)->Fault{Fault{line:1,column:None,code,message}}

#[derive(Clone,Copy,serde::Deserialize)]
pub struct InitialState{
    ac:u16,e:bool,input:u8,fgi:bool,fgo:bool,
}
impl Default for InitialState{
    fn default()->Self{Self{ac:0,e:false,input:0,fgi:false,fgo:true}}
}
struct Execution{
    cpu:MicroComputer,
    trace:Trace,
    // Address-indexed original source identity; a runtime replacement is not
    // attributed to the old line unless its actual fetched word matches.
    source_lines:Vec<Option<(u16,usize)>>,
    fetched:Option<usize>,
}
fn terminal_error(e:StepError)->&'static str{
    match e{StepError::Halted=>"HALT",StepError::InterruptPending=>"INTERRUPT_PENDING",StepError::UnsupportedWord(_)=>"UNSUPPORTED_WORD",StepError::InvalidPc=>"INVALID_PC"}
}
impl Execution{
    fn new(source:&str,config:InitialState)->Result<Self,Fault>{
        let program=assemble_program(source).map_err(|d|Fault{line:d.line,column:d.column,code:d.code,message:d.message})?;
        let mut machine=Computer::default();
        machine.load_program(&program).map_err(|_|fault("CPU_LOAD","Cannot load program image"))?;
        machine.ac=config.ac;machine.e=config.e;machine.input=config.input;
        machine.fgi=config.fgi;machine.fgo=config.fgo;
        let image=program.words.iter().map(|w|(w.address,w.word)).collect();
        let mut source_lines=vec![None;4096];
        for w in &program.words{source_lines[usize::from(w.address)]=Some((w.word,w.line));}
        let cpu=MicroComputer::new(machine);
        let initial=cpu.registers().into();
        Ok(Self{cpu,trace:Trace{initial,image,frames:Vec::new(),stop:"READY"},source_lines,fetched:None})
    }
    fn tick(&mut self)->Result<bool,StepError>{
        let t=self.cpu.tick()?;
        if t.timing==0{self.fetched=None;}
        if t.timing==1{
            if let Some((address,word))=t.memory_read{
                self.fetched=self.source_lines[usize::from(address)].filter(|(original,_)|*original==word).map(|(_,line)|line);
            }
        }
        let halted=!t.after.running;
        self.trace.frames.push(Frame{timing:t.timing,registers:t.after.into(),memory_write:t.memory_write,memory_read:t.memory_read,rtl:t.rtl(),source_line:self.fetched});
        Ok(halted)
    }
    fn advance(&mut self,budget:u16,breakpoint:Option<u16>,until_boundary:bool)->Result<(),Fault>{
        if budget==0||budget>MAX_BATCH||breakpoint.is_some_and(|pc|pc>0xfff){
            return Err(fault("CPU_DEBUG_ARGUMENT","Invalid clock budget or breakpoint address"));
        }
        if !matches!(self.trace.stop,"READY"|"PAUSED"|"INSTRUCTION"|"BREAKPOINT"){
            return Err(fault("CPU_DEBUG_TERMINAL","This session cannot advance; start a new session"));
        }
        // A second Continue at the same stopped boundary bypasses the stop
        // exactly once, never a later visit to the same address.
        let regs=self.cpu.registers();
        let bypass=self.trace.stop=="BREAKPOINT"&&regs.sc==0&&breakpoint==Some(regs.pc);
        self.trace.stop="PAUSED";
        for i in 0..budget{
            if self.trace.frames.len()>=MAX_SESSION_CLOCKS{self.trace.stop="CAPACITY";break;}
            let regs=self.cpu.registers();
            if regs.sc==0&&breakpoint==Some(regs.pc)&&!(bypass&&i==0){
                self.trace.stop="BREAKPOINT";break;
            }
            match self.tick(){
                Ok(true)=>{self.trace.stop="HALT";break;}
                Ok(false)=>{
                    if self.trace.frames.len()>=MAX_SESSION_CLOCKS{self.trace.stop="CAPACITY";break;}
                    if until_boundary&&self.cpu.registers().sc==0{self.trace.stop="INSTRUCTION";break;}
                }
                Err(e)=>{self.trace.stop=terminal_error(e);break;}
            }
        }
        Ok(())
    }
}
#[tauri::command]
pub fn trace_cpu(source:String,limit:u16)->Result<Trace,Fault>{
    if limit==0||limit>MAX_BATCH{return Err(fault("CPU_LIMIT","Trace limit must be 1–512 clocks"));}
    let mut execution=Execution::new(&source,InitialState::default())?;
    execution.advance(limit,None,false)?;
    if execution.trace.stop=="PAUSED"{execution.trace.stop="LIMIT";}
    Ok(execution.trace)
}

#[derive(Default)]
struct DebugSlot{generation:u32,revision:u32,execution:Option<Execution>}
#[derive(Default)]
pub struct DebugRuntime(Mutex<DebugSlot>);
#[derive(serde::Serialize)]
pub struct SessionResponse{session:u32,revision:u32,trace:Trace}
impl DebugSlot{
    fn start(&mut self,source:&str,config:InitialState)->Result<SessionResponse,Fault>{
        let execution=Execution::new(source,config)?;
        let generation=self.generation.checked_add(1).ok_or_else(||fault("CPU_DEBUG_SESSION","Session identifier exhausted; restart the application"))?;
        let trace=execution.trace.clone();
        self.generation=generation;
        self.revision=0;
        self.execution=Some(execution);
        Ok(SessionResponse{session:generation,revision:0,trace})
    }
    fn advance(&mut self,session:u32,expected_clocks:usize,budget:u16,breakpoint:Option<u16>,until_boundary:bool)->Result<SessionResponse,Fault>{
        if session!=self.generation{return Err(fault("CPU_DEBUG_STALE","The debug session is no longer current"));}
        let execution=self.execution.as_mut().ok_or_else(||fault("CPU_DEBUG_STALE","No active debug session"))?;
        if expected_clocks!=execution.trace.frames.len(){return Err(fault("CPU_DEBUG_STALE","The debug session has advanced; start again"));}
        let revision=self.revision.checked_add(1).ok_or_else(||fault("CPU_DEBUG_SESSION","Session revision exhausted; start again"))?;
        execution.advance(budget,breakpoint,until_boundary)?;
        self.revision=revision;
        Ok(SessionResponse{session,revision,trace:execution.trace.clone()})
    }
    fn advance_checked(&mut self,session:u32,expected_revision:u32,expected_clocks:usize,budget:u16,breakpoint:Option<u16>,until_boundary:bool)->Result<SessionResponse,Fault>{
        if expected_revision!=self.revision{return Err(fault("CPU_DEBUG_STALE","The debug session has advanced; start again"));}
        self.advance(session,expected_clocks,budget,breakpoint,until_boundary)
    }
}
#[tauri::command]
pub fn cpu_debug_start(source:String,config:InitialState,state:tauri::State<'_,DebugRuntime>)->Result<SessionResponse,Fault>{
    state.inner().0.lock().map_err(|_|fault("CPU_DEBUG_SESSION","Debug session unavailable"))?.start(&source,config)
}
#[tauri::command]
pub fn cpu_debug_advance(session:u32,expected_revision:u32,expected_clocks:usize,budget:u16,breakpoint:Option<u16>,until_boundary:bool,state:tauri::State<'_,DebugRuntime>)->Result<SessionResponse,Fault>{
    state.inner().0.lock().map_err(|_|fault("CPU_DEBUG_SESSION","Debug session unavailable"))?.advance_checked(session,expected_revision,expected_clocks,budget,breakpoint,until_boundary)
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

#[cfg(test)]
mod live_tests{
    use super::*;
    fn config()->InitialState{InitialState{ac:0xab00,e:true,input:0x42,fgi:true,fgo:true}}
    #[test]
    fn native_session_preserves_state_and_stops_before_execution(){
        let mut slot=DebugSlot::default();
        let first=slot.start("ORG 100\nINP\nSTA 300\nOUT\nBUN 100\nEND",config()).unwrap();
        let id=first.session;
        assert_eq!((first.trace.initial.ac,first.trace.initial.input,first.trace.initial.e),(0xab00,0x42,true));
        assert_eq!(first.trace.frames.len(),0);
        let stopped=slot.advance(id,0,32,Some(0x100),false).unwrap();
        assert_eq!(stopped.trace.stop,"BREAKPOINT");
        assert!(stopped.trace.frames.is_empty());
        let tick=slot.advance(id,0,1,Some(0x100),false).unwrap();
        assert_eq!((tick.trace.frames.len(),tick.trace.frames[0].timing),(1,0));
        let input=slot.advance(id,1,7,None,true).unwrap();
        assert_eq!((input.trace.stop,input.trace.frames.len()),("INSTRUCTION",4));
        let last=input.trace.frames.last().unwrap();
        assert_eq!((last.registers.ac,last.registers.fgi,last.source_line),(0xab42,false,Some(2)));
        let written=slot.advance(id,4,32,Some(0x102),false).unwrap();
        assert_eq!((written.trace.stop,written.trace.frames.len()),("BREAKPOINT",9));
        assert_eq!(written.trace.frames[8].memory_write,Some((0x300,0xab42)));
        assert_eq!((written.trace.frames[8].registers.pc,written.trace.frames[8].registers.sc),(0x102,0));
        let output=slot.advance(id,9,7,None,true).unwrap();
        assert_eq!(output.trace.frames.len(),13);
        assert_eq!((output.trace.frames[12].registers.output,output.trace.frames[12].registers.fgo),(0x42,false));
        let branch=slot.advance(id,13,32,Some(0x100),false).unwrap();
        assert_eq!((branch.trace.stop,branch.trace.frames.len()),("BREAKPOINT",18));
        assert_eq!(slot.execution.as_ref().unwrap().cpu.machine().memory[0x300],0xab42);
        assert!(slot.advance(id,13,1,None,false).is_err());
        assert_eq!(slot.execution.as_ref().unwrap().trace.frames.len(),18);
    }
    #[test]
    fn native_session_rejects_stale_requests_and_invalid_arguments_atomically(){
        let mut slot=DebugSlot::default();
        let a=slot.start("INC\nHLT",config()).unwrap();
        let b=slot.start("HLT",InitialState::default()).unwrap();
        assert_ne!(a.session,b.session);
        assert!(slot.advance(a.session,0,1,None,false).is_err());
        assert!(slot.advance(b.session,0,0,None,false).is_err());
        assert!(slot.advance(b.session,0,513,None,false).is_err());
        assert!(slot.advance(b.session,0,1,Some(4096),false).is_err());
        assert!(slot.start("???",config()).is_err());
        let done=slot.advance(b.session,0,32,None,false).unwrap();
        assert_eq!((done.trace.stop,done.trace.frames.len()),("HALT",4));
        assert!(slot.advance(b.session,4,1,None,false).is_err());
        assert_eq!(slot.execution.as_ref().unwrap().trace.frames.len(),4);
    }
    #[test]
    fn zero_clock_breakpoint_still_invalidates_duplicate_requests(){
        let mut slot=DebugSlot::default();
        let id=slot.start("BUN 000",InitialState::default()).unwrap().session;
        let stopped=slot.advance_checked(id,0,0,32,Some(0),false).unwrap();
        assert_eq!((stopped.revision,stopped.trace.frames.len()),(1,0));
        assert!(slot.advance_checked(id,0,0,32,Some(0),false).is_err());
        let next=slot.advance_checked(id,1,0,32,Some(0),false).unwrap();
        assert_eq!((next.revision,next.trace.frames.len()),(2,5));
    }
    #[test]
    fn native_session_bounds_loops_and_breakpoint_bypass_is_single_visit(){
        let mut slot=DebugSlot::default();
        let start=slot.start("BUN 000",InitialState::default()).unwrap();
        let id=start.session;
        assert_eq!(slot.advance(id,0,512,Some(0),false).unwrap().trace.stop,"BREAKPOINT");
        let looped=slot.advance(id,0,512,Some(0),false).unwrap();
        assert_eq!((looped.trace.stop,looped.trace.frames.len()),("BREAKPOINT",5));
        let mut count=5;
        while count<MAX_SESSION_CLOCKS{
            let next=slot.advance(id,count,512,None,false).unwrap();
            count=next.trace.frames.len();
        }
        assert_eq!(count,MAX_SESSION_CLOCKS);
        assert_eq!(slot.execution.as_ref().unwrap().trace.stop,"CAPACITY");
        assert!(slot.advance(id,count,1,None,false).is_err());
    }
    #[test]
    fn split_native_session_matches_one_shot_at_every_clock(){
        let source="ORG 100\nLDA PATCH\nSTA TARGET\nTARGET, CLA\nHLT\nPATCH, HEX 7020\nEND";
        let expected=trace_cpu(source.into(),32).unwrap();
        for size in 1..=7{
            let mut slot=DebugSlot::default();
            let id=slot.start(source,InitialState::default()).unwrap().session;
            let mut count=0;
            loop{
                let got=slot.advance(id,count,size,None,false).unwrap();
                count=got.trace.frames.len();
                if got.trace.stop=="HALT"{
                    assert_eq!(serde_json::to_value(got.trace).unwrap(),serde_json::to_value(&expected).unwrap());
                    break;
                }
                assert!(count<32);
            }
        }
    }
    #[test]
    fn unsupported_and_interrupt_boundaries_are_not_silently_executed(){
        let mut slot=DebugSlot::default();
        let id=slot.start("ION\nHLT",config()).unwrap().session;
        let result=slot.advance(id,0,32,None,false).unwrap();
        assert_eq!((result.trace.stop,result.trace.frames.len()),("INTERRUPT_PENDING",4));
        let id=slot.start("LDA BAD\nSTA TARGET\nTARGET, CLA\nHLT\nBAD, HEX 7000",config()).unwrap().session;
        let result=slot.advance(id,0,32,None,false).unwrap();
        assert_eq!((result.trace.stop,result.trace.frames.len()),("UNSUPPORTED_WORD",11));
    }
}
