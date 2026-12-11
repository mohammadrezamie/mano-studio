//! Clock-by-clock Basic Computer model with optional textbook interrupt cycles.
//! Separate clock-level state transitions for memory, register and I/O operations.
use super::{Computer,StepError,MASK};
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Registers{
    pub ar:u16,pub dr:u16,pub ir:u16,pub i:bool,pub sc:u8,
    pub ac:u16,pub pc:u16,pub e:bool,pub running:bool,
    pub input:u8,pub output:u8,pub fgi:bool,pub fgo:bool,pub ien:bool,
    pub r:bool,pub tr:u16,
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Tick{
    pub timing:u8,pub before:Registers,pub after:Registers,
    pub interrupt:bool,
    pub memory_write:Option<(u16,u16)>,
    pub memory_read:Option<(u16,u16)>,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct MicroComputer{
    machine:Computer,ar:u16,dr:u16,ir:u16,i:bool,sc:u8,
    interrupt_service:bool,r:bool,tr:u16,
}
impl MicroComputer{
    pub fn new(machine:Computer)->Self{Self{machine,ar:0,dr:0,ir:0,i:false,sc:0,interrupt_service:false,r:false,tr:0}}
    /// Opt in to the synchronous Mano R-latch model. The original constructor
    /// retains fail-closed behavior for existing non-interrupt callers.
    pub fn with_interrupts(machine:Computer)->Self{Self{interrupt_service:true,..Self::new(machine)}}
    pub fn interrupt_next(&self)->bool{self.interrupt_service&&self.r}
    pub fn machine(&self)->&Computer{&self.machine}
    /// Explicit instruction-boundary memory adapter; never exposes mutable RAM
    /// to a device while a microinstruction is in flight.
    pub(crate) fn dma_word(&mut self,address:u16,write:Option<u16>)->Result<(u16,u16),&'static str>{
        if self.sc!=0{return Err("DMA_BOUNDARY");}
        let slot=self.machine.memory.get_mut(usize::from(address)).ok_or("DMA_RANGE")?;
        let old=*slot;if let Some(value)=write{*slot=value;}Ok((old,*slot))
    }
    /// Device input is accepted only at an instruction boundary with an empty
    /// input latch. Never overwrite an unread byte or mutate a partial clock.
    pub fn offer_input(&mut self,byte:u8)->bool{
        if self.sc!=0||!self.machine.running||self.machine.fgi{return false;}
        self.machine.input=byte;self.machine.fgi=true;true
    }
    /// A device acknowledges the outstanding output byte at a boundary.
    pub fn acknowledge_output(&mut self)->Option<u8>{
        if self.sc!=0||!self.machine.running||self.machine.fgo{return None;}
        self.machine.fgo=true;Some(self.machine.output)
    }
    pub fn registers(&self)->Registers{
        let m=&self.machine;
        Registers{ar:self.ar,dr:self.dr,ir:self.ir,i:self.i,sc:self.sc,
            ac:m.ac,pc:m.pc,e:m.e,running:m.running,input:m.input,output:m.output,
            fgi:m.fgi,fgo:m.fgo,ien:m.ien,r:self.r,tr:self.tr}
    }
    /// Reject unsupported words and unimplemented interrupts at T0 before
    /// modifying state. External devices cannot mutate a running microcycle.
    pub fn tick(&mut self)->Result<Tick,StepError>{
        let before=self.registers();let timing=self.sc;
        let mut write=None;let mut read=None;let mut done=false;
        if timing==0&&!self.machine.running{return Err(StepError::Halted);}
        // R remains latched throughout RT0/RT1 and is cleared by RT2.
        if self.interrupt_next()&&timing<=2{
            match timing{
                0=>{self.ar=0;self.tr=self.machine.pc;self.sc=1;},
                1=>{self.machine.memory[0]=self.tr;write=Some((0,self.tr));self.machine.pc=0;self.sc=2;},
                2=>{self.machine.pc=1;self.machine.ien=false;self.r=false;self.sc=0;},
                _=>unreachable!("interrupt cycle is RT0–RT2"),
            }
            return Ok(Tick{timing,before,after:self.registers(),interrupt:true,memory_write:write,memory_read:None});
        }
        if timing==0{
            if !self.machine.running{return Err(StepError::Halted);}
            if !self.interrupt_service&&self.machine.ien&&(self.machine.fgi||self.machine.fgo){return Err(StepError::InterruptPending);}
            let w=self.machine.memory[usize::from(self.machine.pc)];
            if (w>>12)&7==7&&!matches!(w,0x7800|0x7400|0x7200|0x7100|0x7080|0x7040|
                0x7020|0x7010|0x7008|0x7004|0x7002|0x7001|
                0xf800|0xf400|0xf200|0xf100|0xf080|0xf040){
                return Err(StepError::UnsupportedWord(w));
            }
        }
        let m=&mut self.machine;
        let op=(self.ir>>12)&7;
        match timing{
            0=>self.ar=m.pc,
            1=>{self.ir=m.memory[usize::from(self.ar)];read=Some((self.ar,self.ir));m.skip();},
            2=>{self.ar=self.ir&MASK;self.i=self.ir&0x8000!=0;},
            3 if op<7=>{if self.i{let word=m.memory[usize::from(self.ar)];read=Some((self.ar,word));self.ar=word&MASK;}},
            3=>{
                // Register and I/O control signals act simultaneously at T3.
                match self.ir{
                    0x7800=>m.ac=0,0x7400=>m.e=false,
                    0x7200=>m.ac^=0xffff,0x7100=>m.e=!m.e,
                    0x7080|0x7040=>{
                        let wide=(u32::from(m.e)<<16)|u32::from(m.ac);
                        let rotated=if self.ir==0x7080{(wide>>1)|((wide&1)<<16)}
                            else{((wide<<1)&0x1ffff)|(wide>>16)};
                        m.ac=rotated as u16;m.e=rotated&0x10000!=0;
                    },
                    0x7020=>m.ac=m.ac.wrapping_add(1),
                    0x7010=>{if m.ac<0x8000{m.skip();}},
                    0x7008=>{if m.ac>=0x8000{m.skip();}},
                    0x7004=>{if m.ac==0{m.skip();}},
                    0x7002=>{if !m.e{m.skip();}},
                    0x7001=>m.running=false,
                    0xf800=>{m.ac=(m.ac&0xff00)|u16::from(m.input);m.fgi=false;},
                    0xf400=>{m.output=m.ac as u8;m.fgo=false;},
                    0xf200=>{if m.fgi{m.skip();}},
                    0xf100=>{if m.fgo{m.skip();}},
                    0xf080=>m.ien=true,0xf040=>m.ien=false,
                    _=>unreachable!("word validated at T0"),
                }
                done=true;
            },
            4=>match op{
                0|1|2|6=>{self.dr=m.memory[usize::from(self.ar)];read=Some((self.ar,self.dr));},
                3=>{m.memory[usize::from(self.ar)]=m.ac;write=Some((self.ar,m.ac));done=true;},
                4=>{m.pc=self.ar;done=true;},
                5=>{m.memory[usize::from(self.ar)]=m.pc;write=Some((self.ar,m.pc));self.ar=(self.ar+1)&MASK;},
                _=>unreachable!(),
            },
            5=>match op{
                0=>{m.ac&=self.dr;done=true;},
                1=>{let wide=u32::from(m.ac)+u32::from(self.dr);m.ac=wide as u16;m.e=wide>0xffff;done=true;},
                2=>{m.ac=self.dr;done=true;},
                5=>{m.pc=self.ar;done=true;},
                6=>self.dr=self.dr.wrapping_add(1),
                _=>unreachable!(),
            },
            6=>{m.memory[usize::from(self.ar)]=self.dr;write=Some((self.ar,self.dr));if self.dr==0{m.skip();}done=true;},
            _=>unreachable!(),
        }
        // Sample pre-edge flags, even for INP, OUT and IOF. ION cannot
        // latch R on its own enabling edge. R stays latched until RT2.
        if self.interrupt_service&&timing>=3&&before.ien&&(before.fgi||before.fgo){self.r=true;}
        self.sc=if done{0}else{timing+1};
        Ok(Tick{timing,before,after:self.registers(),interrupt:false,memory_write:write,memory_read:read})
    }
}

impl Tick{
    /// Control-action description for the actual recorded clock. Conditional
    /// skip descriptions intentionally retain the condition, not an unconditional PC write.
    pub fn rtl(&self)->&'static str{
        if self.interrupt{return match self.timing{0=>"AR ← 0, TR ← PC",1=>"M[AR] ← TR, PC ← 0",2=>"PC ← PC + 1, IEN ← 0, R ← 0",_=>"—"};}
        let ir=self.before.ir;
        let op=(ir>>12)&7;
        match self.timing{
            0=>"AR ← PC",
            1=>"IR ← M[AR], PC ← PC + 1",
            2=>"AR ← IR(0-11), I ← IR(15), Decode IR(12-14)",
            3 if op<7=>if self.before.i{"AR ← M[AR](0-11)"}else{"—"},
            3=>match ir{
                0x7800=>"AC ← 0",0x7400=>"E ← 0",
                0x7200=>"AC ← AC′",0x7100=>"E ← E′",
                0x7080=>"AC ← SHR AC, AC(15) ← E, E ← AC(0)",
                0x7040=>"AC ← SHL AC, AC(0) ← E, E ← AC(15)",
                0x7020=>"AC ← AC + 1",0x7010=>"IF AC(15) = 0 THEN PC ← PC + 1",
                0x7008=>"IF AC(15) = 1 THEN PC ← PC + 1",0x7004=>"IF AC = 0 THEN PC ← PC + 1",
                0x7002=>"IF E = 0 THEN PC ← PC + 1",0x7001=>"S ← 0",
                0xf800=>"AC(0-7) ← INPR, FGI ← 0",0xf400=>"OUTR ← AC(0-7), FGO ← 0",
                0xf200=>"IF FGI = 1 THEN PC ← PC + 1",0xf100=>"IF FGO = 1 THEN PC ← PC + 1",
                0xf080=>"IEN ← 1",0xf040=>"IEN ← 0",_=>"—",
            },
            4=>match op{0|1|2|6=>"DR ← M[AR]",3=>"M[AR] ← AC",4=>"PC ← AR",5=>"M[AR] ← PC, AR ← AR + 1",_=>"—"},
            5=>match op{0=>"AC ← AC ∧ DR",1=>"AC ← AC + DR, E ← Cout",2=>"AC ← DR",5=>"PC ← AR",6=>"DR ← DR + 1",_=>"—"},
            6=>"M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1",
            _=>"—",
        }
    }
}
