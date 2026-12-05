//! Instruction-boundary Basic Computer model (Mano, 16-bit words, 12-bit addresses).
//! Independent of RTL recognition. No clock-level trace or interrupt servicing yet.
pub const MEMORY_WORDS:usize=4096;
const MASK:u16=0x0fff;
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Computer {
    pub memory:Box<[u16;MEMORY_WORDS]>,
    pub ac:u16,
    pc:u16,
    pub e:bool,
    pub input:u8,
    pub output:u8,
    pub fgi:bool,
    pub fgo:bool,
    pub ien:bool,
    pub running:bool,
}
impl Default for Computer{
    fn default()->Self{
        Self{memory:Box::new([0;MEMORY_WORDS]),ac:0,pc:0,e:false,input:0,output:0,
            fgi:false,fgo:true,ien:false,running:true}
    }
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum StepError{Halted,InvalidPc,UnsupportedWord(u16),InterruptPending}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum LoadError{OutOfRange,Empty,Overlap,InvalidEntry}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Executed{pub address:u16,pub word:u16,pub effective_address:Option<u16>}
impl Computer{
    /// Load words without wrapping or partially overwriting memory on error.
    /// Loading does not reset registers or change PC.
    pub fn load_words(&mut self,start:u16,words:&[u16])->Result<(),LoadError>{
        if words.is_empty(){return Err(LoadError::Empty);}
        let start=usize::from(start);
        let end=start.checked_add(words.len()).filter(|n|*n<=MEMORY_WORDS)
            .ok_or(LoadError::OutOfRange)?;
        self.memory[start..end].copy_from_slice(words);Ok(())
    }
    /// Validate every sparse word and entry before applying the program.
    /// Memory outside the image and existing register values are preserved.
    pub fn load_program(&mut self,program:&crate::assembly::Program)->Result<(),LoadError>{
        if program.words.is_empty(){return Err(LoadError::Empty);}
        let mut seen=[false;MEMORY_WORDS];
        for w in &program.words{
            let i=usize::from(w.address);
            if i>=MEMORY_WORDS{return Err(LoadError::OutOfRange);}
            if seen[i]{return Err(LoadError::Overlap);}
            seen[i]=true;
        }
        let entry=usize::from(program.entry);
        if entry>=MEMORY_WORDS||!seen[entry]{return Err(LoadError::InvalidEntry);}
        for w in &program.words{self.memory[usize::from(w.address)]=w.word;}
        self.pc=program.entry;Ok(())
    }
    pub fn pc(&self)->u16{self.pc}
    pub fn set_pc(&mut self,pc:u16)->Result<(),StepError>{
        if pc>MASK{return Err(StepError::InvalidPc);}
        self.pc=pc;Ok(())
    }
    fn skip(&mut self){self.pc=self.pc.wrapping_add(1)&MASK;}
    /// Execute exactly one named standard instruction. Invalid/reserved or
    /// combined control words leave state unchanged. Pending enabled interrupt
    /// is refused rather than silently pretending interrupts are implemented.
    pub fn step(&mut self)->Result<Executed,StepError>{
        if !self.running{return Err(StepError::Halted);}
        if self.ien&&(self.fgi||self.fgo){return Err(StepError::InterruptPending);}
        let address=self.pc;
        let word=self.memory[usize::from(address)];
        let op=(word>>12)&7;
        if op==7&&!matches!(word,0x7800|0x7400|0x7200|0x7100|0x7080|0x7040|
            0x7020|0x7010|0x7008|0x7004|0x7002|0x7001|
            0xf800|0xf400|0xf200|0xf100|0xf080|0xf040){
            return Err(StepError::UnsupportedWord(word));
        }
        self.skip(); // fetch advances PC modulo 4096
        let mut effective_address=None;
        if op<7{
            let field=word&MASK;
            let ea=if word&0x8000!=0{self.memory[usize::from(field)]&MASK}else{field};
            effective_address=Some(ea);
            let slot=usize::from(ea);
            match op{
                0=>self.ac&=self.memory[slot],
                1=>{let (sum,carry)=self.ac.overflowing_add(self.memory[slot]);self.ac=sum;self.e=carry;},
                2=>self.ac=self.memory[slot],
                3=>self.memory[slot]=self.ac,
                4=>self.pc=ea,
                5=>{self.memory[slot]=self.pc;self.pc=ea.wrapping_add(1)&MASK;},
                6=>{self.memory[slot]=self.memory[slot].wrapping_add(1);if self.memory[slot]==0{self.skip();}},
                _=>unreachable!(),
            }
        }else{
            match word{
                0x7800=>self.ac=0,
                0x7400=>self.e=false,
                0x7200=>self.ac=!self.ac,
                0x7100=>self.e=!self.e,
                0x7080=>{let old=self.ac;self.ac=(old>>1)|(u16::from(self.e)<<15);self.e=old&1!=0;},
                0x7040=>{let old=self.ac;self.ac=(old<<1)|u16::from(self.e);self.e=old&0x8000!=0;},
                0x7020=>self.ac=self.ac.wrapping_add(1),
                0x7010=>{if self.ac&0x8000==0{self.skip();}},
                0x7008=>{if self.ac&0x8000!=0{self.skip();}},
                0x7004=>{if self.ac==0{self.skip();}},
                0x7002=>{if !self.e{self.skip();}},
                0x7001=>self.running=false,
                0xf800=>{self.ac=(self.ac&0xff00)|u16::from(self.input);self.fgi=false;},
                0xf400=>{self.output=self.ac as u8;self.fgo=false;},
                0xf200=>{if self.fgi{self.skip();}},
                0xf100=>{if self.fgo{self.skip();}},
                0xf080=>self.ien=true,
                0xf040=>self.ien=false,
                _=>unreachable!(),
            }
        }
        Ok(Executed{address,word,effective_address})
    }
}

mod micro;
pub use micro::{MicroComputer,Registers,Tick};
