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
