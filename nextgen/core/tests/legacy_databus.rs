use mano_core::databus::{replay,Checkpoint,Controls,Destination as D,Operation as O,Source as S};

fn control(sources:&[S],destinations:&[D],external:u8)->Controls{
    Controls{sources:sources.to_vec(),destinations:destinations.to_vec(),external,operation:O::Add,carry:0}
}
fn base()->Checkpoint{
    Checkpoint{registers:[3,5,5],ram:[0;16],events:vec![],controls:control(&[],&[],0)}
}

#[test]
fn parallel_transfer_and_memory_reads_use_the_old_address(){
    let mut saved=base();saved.ram[3]=9;
    saved.events=vec![control(&[S::Ram],&[D::Ar,D::R1,D::Ram],0),
                      control(&[S::External],&[D::Ar,D::Ram],6)];
    saved.controls=control(&[S::Ram],&[D::R0],0);
    let output=replay(&saved).unwrap();
    assert_eq!(output.cycles[0].before,[3,5,5]);
    assert_eq!(output.cycles[0].after,[9,5,9]);
    let first=output.cycles[0].write.unwrap();
    assert_eq!((first.address,first.before,first.after),(3,9,9));
    let second=output.cycles[1].write.unwrap();
    assert_eq!((second.address,second.before,second.after),(9,0,6));
    assert_eq!(output.registers,[6,5,9]);assert_eq!(output.ram[6],0);
    assert_eq!(output.staged.word,Some(0));assert!(output.staged_can_clock);
    assert_eq!((saved.registers,saved.ram[9]),([3,5,5],0));
}

#[test]
fn observed_bus_preserves_z_disagreement_and_non_clocked_staging(){
    let mut saved=base();
    saved.events=vec![control(&[],&[],0),control(&[S::R0,S::R1],&[],0),control(&[S::R0,S::External],&[],6)];
    saved.controls=control(&[S::R0,S::R1],&[D::Ar],0);
    let output=replay(&saved).unwrap();
    assert_eq!(output.cycles.iter().map(|x|x.bus.bits.as_str()).collect::<Vec<_>>(),["ZZZZ","0101","01XX"]);
    assert_eq!(output.staged.word,Some(5));
    assert_eq!(output.staged.drivers,2);
    assert!(!output.staged_can_clock);
    assert_eq!(output.registers,saved.registers);
    assert_eq!(output.ram,saved.ram);
}

#[test]
fn reject_invalid_bus_checkpoints_before_returning_any_transfers(){
    let mut saved=base();
    saved.events=vec![control(&[S::External],&[D::R0],5),control(&[S::R0,S::R1],&[D::Ar],0)];
    let error=replay(&saved).unwrap_err();
    assert_eq!((error.code,error.detail.as_str()),("BUS_DRIVER","event 2"));
    saved.events=vec![control(&[],&[D::R1],0)];assert_eq!(replay(&saved).unwrap_err().code,"BUS_DRIVER");
    saved.events=vec![control(&[S::Ar,S::Ar],&[],0)];assert_eq!(replay(&saved).unwrap_err().code,"BUS_PINS");
    saved.events=vec![control(&[S::Ar],&[D::Ram,D::Ram],0)];assert_eq!(replay(&saved).unwrap_err().code,"BUS_PINS");
    saved.events=vec![control(&[S::Ar],&[D::Ram],16)];assert_eq!(replay(&saved).unwrap_err().code,"BUS_CONTROL");
    saved.events=vec![control(&[],&[],0);64];assert_eq!(replay(&saved).unwrap().cycles.len(),64);
    saved.events.push(control(&[],&[],0));assert_eq!(replay(&saved).unwrap_err().code,"BUS_LIMIT");
    saved.events.clear();saved.controls.carry=2;assert_eq!(replay(&saved).unwrap_err().code,"BUS_CONTROL");
    saved.ram[15]=16;assert_eq!(replay(&saved).unwrap_err().code,"BUS_WORD");
}

#[test]
fn arithmetic_reads_pre_edge_operands_and_preserves_flags(){
    let mut saved=base();saved.registers=[1,7,0];saved.controls=control(&[S::Alu],&[],0);
    let mut event=control(&[S::Alu],&[D::R0,D::R1],0);event.operation=O::Adc;event.carry=1;
    saved.events=vec![event];let actual=replay(&saved).unwrap();
    let a=actual.cycles[0].bus.arithmetic.unwrap();
    assert_eq!((a.word,a.carry,a.overflow,a.negative,a.zero),(8,Some(0),Some(true),true,false));
    assert_eq!(actual.registers,[1,8,8]);
    let stage=actual.staged.arithmetic.unwrap();
    assert_eq!((stage.word,stage.carry,stage.overflow,stage.negative,stage.zero),(0,Some(1),Some(true),false,true));
}

#[test]
#[ignore = "requires independently generated legacy four-bit ALU parity TSV"]
fn actual_legacy_alu_matches_every_four_bit_operands_and_carry(){
    let path=std::env::var("MANO_DATABUS_ALU_ORACLE").unwrap();
    let data=std::fs::read_to_string(path).unwrap();
    for line in data.lines(){
        let row:Vec<_>=line.split('\t').collect();
        let mut saved=base();
        saved.registers=[0,row[1].parse().unwrap(),row[2].parse().unwrap()];
        saved.controls=control(&[S::Alu],&[],0);
        saved.controls.operation=O::parse(row[0]).unwrap();saved.controls.carry=row[3].parse().unwrap();
        let a=replay(&saved).unwrap().staged.arithmetic.unwrap();
        let flag=|x:Option<u8>|x.map_or("-".to_owned(),|v| v.to_string());
        assert_eq!([a.word.to_string(),flag(a.carry),flag(a.overflow.map(u8::from)),
            u8::from(a.negative).to_string(),u8::from(a.zero).to_string()],row[4..],"{line}");
    }
    assert_eq!(data.lines().count(),8192);
}

#[test]
#[ignore = "requires Qt-generated checkpoint replay TSV"]
fn actual_legacy_checkpoints_match_every_saved_side_effect_and_staged_bus(){
    fn digits(words:&[u8])->String{words.iter().map(|x|char::from_digit(u32::from(*x),16).unwrap()).collect()}
    fn parse_digits<const N:usize>(text:&str)->[u8;N]{
        text.chars().map(|c|c.to_digit(16).unwrap() as u8).collect::<Vec<_>>().try_into().unwrap()
    }
    fn flags(a:Option<mano_core::databus::AluWord>)->String{
        let f=|v:Option<u8>|v.map_or("-".to_owned(),|v|v.to_string());
        a.map_or("-".to_owned(),|a|format!("{},{},{},{},{}",a.word,f(a.carry),
            f(a.overflow.map(u8::from)),u8::from(a.zero),u8::from(a.negative)))
    }
    fn parse_controls(text:&str)->Controls{
        let fields:Vec<_>=text.split(',').collect();
        let pins=|i:usize|fields[i].split('_').filter(|x|*x!="-");
        Controls{
            sources:pins(0).map(|p|S::parse(p).unwrap()).collect(),
            destinations:pins(1).map(|p|D::parse(p).unwrap()).collect(),
            external:fields[2].parse().unwrap(),operation:O::parse(fields[3]).unwrap(),
            carry:fields[4].parse().unwrap(),
        }
    }
    let data=std::fs::read_to_string(std::env::var("MANO_DATABUS_CHECKPOINT_ORACLE").unwrap()).unwrap();
    let mut total=0;
    for line in data.lines(){
        let row:Vec<_>=line.split('\t').collect();
        let saved=Checkpoint{
            registers:parse_digits(row[0]),ram:parse_digits(row[1]),
            events:row[2].split(';').map(parse_controls).collect(),controls:parse_controls(row[3]),
        };
        let observed=replay(&saved).unwrap();
        let cycles:Vec<_>=observed.cycles.iter().map(|c|format!(
            "{}:{}:{:x}:{}:{}:{}",digits(&c.before),digits(&c.after),c.address,c.bus.bits,
            c.write.map_or("-".to_owned(),|w|digits(&[w.address,w.before,w.after])),flags(c.bus.arithmetic)
        )).collect();
        assert_eq!(cycles.join(";"),row[4]);
        assert_eq!(digits(&observed.registers),row[5]);
        assert_eq!(digits(&observed.ram),row[6]);
        assert_eq!(format!("{}:{}:{}:{}:{}",observed.staged.bits,observed.staged.drivers,
            observed.staged.word.map_or("-".to_owned(),|w|w.to_string()),u8::from(observed.staged_can_clock),
            flags(observed.staged.arithmetic)),row[7]);
        total+=cycles.len();
    }
    assert_eq!(total,6144);
}
