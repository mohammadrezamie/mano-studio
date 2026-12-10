//! Replay of the legacy classroom's ideal four-bit bus, not CPU microcode.
use crate::{fault, Fault};

pub const HISTORY_LIMIT: usize = 64;
const MASK: u8 = 0x0f;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Source { Ar, R0, R1, Ram, External, Alu }
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Destination { Ar, R0, R1, Ram }
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Operation { Add, Adc, Sub, Inc, Dec, And, Or, Xor, Not, Shl, Shr, Asr, Rol, Ror, Cil, Cir }

impl Source {
    pub fn parse(name: &str) -> Option<Self> {
        Some(match name { "AR"=>Self::Ar, "R0"=>Self::R0, "R1"=>Self::R1, "RAM"=>Self::Ram, "EXT"=>Self::External, "ALU"=>Self::Alu, _=>return None })
    }
}
impl Destination {
    pub fn parse(name: &str) -> Option<Self> {
        Some(match name { "AR"=>Self::Ar, "R0"=>Self::R0, "R1"=>Self::R1, "RAM"=>Self::Ram, _=>return None })
    }
}
impl Operation {
    pub fn parse(name: &str) -> Option<Self> {
        Some(match name {
            "ADD"=>Self::Add,"ADC"=>Self::Adc,"SUB"=>Self::Sub,"INC"=>Self::Inc,"DEC"=>Self::Dec,
            "AND"=>Self::And,"OR"=>Self::Or,"XOR"=>Self::Xor,"NOT"=>Self::Not,
            "SHL"=>Self::Shl,"SHR"=>Self::Shr,"ASR"=>Self::Asr,"ROL"=>Self::Rol,"ROR"=>Self::Ror,"CIL"=>Self::Cil,"CIR"=>Self::Cir,
            _=>return None,
        })
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Controls {
    pub sources: Vec<Source>,
    pub destinations: Vec<Destination>,
    pub external: u8,
    pub operation: Operation,
    pub carry: u8,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Checkpoint {
    /// Ordered AR, R0, R1 as recorded by the Qt writer.
    pub registers: [u8; 3],
    pub ram: [u8; 16],
    pub events: Vec<Controls>,
    pub controls: Controls,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct AluWord {
    pub word: u8,
    pub carry: Option<u8>,
    pub overflow: Option<bool>,
    pub zero: bool,
    pub negative: bool,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Bus {
    /// Most significant bit first; Z is undriven, X is disagreeing drivers.
    pub bits: String,
    pub drivers: usize,
    pub word: Option<u8>,
    pub arithmetic: Option<AluWord>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MemoryWrite { pub address: u8, pub before: u8, pub after: u8 }
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Cycle {
    pub before: [u8; 3],
    pub after: [u8; 3],
    pub address: u8,
    pub bus: Bus,
    pub write: Option<MemoryWrite>,
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Replay {
    pub cycles: Vec<Cycle>,
    pub registers: [u8; 3],
    pub ram: [u8; 16],
    pub staged: Bus,
    pub staged_can_clock: bool,
}

fn signed(word:u8)->i16{
    if word&8!=0 {i16::from(word)-16}else{i16::from(word)}
}
fn alu(operation:Operation,a:u8,b:u8,carry_in:u8)->AluWord{
    use Operation::*;
    let (word,carry,overflow)=match operation {
        Add|Adc|Sub|Inc|Dec=>{
            let (rhs,c,signed_wide)=match operation {
                Add=>(b,0,signed(a)+signed(b)),
                Adc=>(b,carry_in,signed(a)+signed(b)+i16::from(carry_in)),
                Sub=>(b^MASK,1,signed(a)-signed(b)),
                Inc=>(0,1,signed(a)+1),
                Dec=>(MASK,0,signed(a)-1),
                _=>unreachable!(),
            };
            let sum=a+rhs+c;
            (sum&MASK,Some(sum>>4),Some(!(-8..=7).contains(&signed_wide)))
        },
        And=>(a&b,None,None),
        Or=>(a|b,None,None),
        Xor=>(a^b,None,None),
        Not=>(a^MASK,None,None),
        Shl|Rol|Cil=>{
            let bit=a>>3;
            let entered=if operation==Rol{bit}else if operation==Cil{carry_in}else{0};
            (((a<<1)|entered)&MASK,Some(bit),None)
        },
        Shr|Asr|Ror|Cir=>{
            let bit=a&1;
            let entered=match operation {Asr=>a>>3,Ror=>bit,Cir=>carry_in,_=>0};
            ((a>>1)|(entered<<3),Some(bit),None)
        },
    };
    AluWord {word,carry,overflow,zero:word==0,negative:word&8!=0}
}

fn distinct<T:Eq>(items:&[T])->bool{
    items.iter().enumerate().all(|(i,value)|!items[..i].contains(value))
}
fn resolve(registers:[u8;3], ram:&[u8;16], controls:&Controls, location:&str)->Result<Bus,Fault>{
    if controls.external>MASK||controls.carry>1 {
        return Err(fault("BUS_CONTROL",location));
    }
    if controls.sources.len()>6||controls.destinations.len()>4||
        !distinct(&controls.sources)||!distinct(&controls.destinations){
        return Err(fault("BUS_PINS",location));
    }
    let arithmetic=controls.sources.contains(&Source::Alu)
        .then(||alu(controls.operation,registers[1],registers[2],controls.carry));
    let address=registers[0] as usize;
    let (mut ones,mut zeros)=(0,0);
    for driver in &controls.sources{
        let word=match driver {
            Source::Ar=>registers[0], Source::R0=>registers[1], Source::R1=>registers[2],
            Source::Ram=>ram[address], Source::External=>controls.external,
            Source::Alu=>arithmetic.expect("ALU source computed").word,
        };
        ones |= word; zeros |= word^MASK;
    }
    let bits=(0..4).rev().map(|bit|match ((ones>>bit)&1,(zeros>>bit)&1){
        (0,0)=>'Z',(1,0)=>'1',(0,1)=>'0',_=>'X',
    }).collect();
    let drivers=controls.sources.len();
    let word=(drivers>0&&ones&zeros==0).then_some(ones);
    Ok(Bus{bits,drivers,word,arithmetic})
}

/// Validate and replay the whole checkpoint without mutating its saved data.
/// A staged control may intentionally show X or Z; it is never clocked.
pub fn replay(saved:&Checkpoint)->Result<Replay,Fault>{
    if saved.events.len()>HISTORY_LIMIT {return Err(fault("BUS_LIMIT", "At most 64 saved clock events"));}
    if saved.registers.iter().chain(&saved.ram).any(|&v|v>MASK){
        return Err(fault("BUS_WORD", "Saved register and RAM words must fit four bits"));
    }
    let (mut registers,mut ram)=(saved.registers,saved.ram);
    let mut cycles=Vec::with_capacity(saved.events.len());
    for (i, event) in saved.events.iter().enumerate() {
        let location=format!("event {}",i+1);
        let before=registers;
        let address=before[0];
        let bus=resolve(before,&ram,event,&location)?;
        if !event.destinations.is_empty()&&bus.drivers!=1 {
            return Err(fault("BUS_DRIVER",location));
        }
        let mut write=None;
        for destination in &event.destinations{
            let value=bus.word.expect("single valid driver");
            match destination{
                Destination::Ar=>registers[0]=value,Destination::R0=>registers[1]=value,
                Destination::R1=>registers[2]=value,Destination::Ram=>{
                    write=Some(MemoryWrite{address,before:ram[address as usize],after:value});
                    ram[address as usize]=value;
                },
            }
        }
        cycles.push(Cycle{before,after:registers,address,bus,write});
    }
    let staged=resolve(registers,&ram,&saved.controls,"staged controls")?;
    let staged_can_clock=saved.controls.destinations.is_empty()||staged.drivers==1;
    Ok(Replay{cycles,registers,ram,staged,staged_can_clock})
}
