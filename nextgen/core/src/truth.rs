//! Bounded truth table of the same ideal combinational netlist.
use super::{simulate, fault, Fault, Gate, Node, Wire};
pub const MAX_TABLE_INPUTS:usize=8;
pub const MAX_TABLE_PROBES:usize=32;
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct TruthRow{pub inputs:Vec<u8>,pub outputs:Vec<Option<u8>>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct TruthTable{pub inputs:Vec<String>,pub probes:Vec<String>,pub rows:Vec<TruthRow>}
/// Enumerates input assignments in document order, first input most
/// significant. Unconnected signals stay unknown. Never modifies the input
/// circuit, and returns no partial result if evaluation fails.
pub fn truth_table(nodes:&[Node],wires:&[Wire])->Result<TruthTable,Fault>{
    if nodes.len()>500||wires.len()>1000{return Err(fault("TABLE_LIMIT","Truth table supports up to 500 components and 1000 wires"));}
    let input_indices=nodes.iter().enumerate().filter_map(|(i,n)|(n.gate==Gate::Input).then_some(i)).collect::<Vec<_>>();
    let probes=nodes.iter().filter(|n|n.gate==Gate::Probe).map(|n|n.id.clone()).collect::<Vec<_>>();
    if input_indices.is_empty()||probes.is_empty(){return Err(fault("TABLE_EMPTY","Add at least one input and one probe"));}
    if input_indices.len()>MAX_TABLE_INPUTS||probes.len()>MAX_TABLE_PROBES{return Err(fault("TABLE_LIMIT","Truth table supports at most 8 inputs and 32 probes"));}
    // Validate the original values and topology before overriding inputs.
    simulate(nodes,wires)?;
    let inputs=input_indices.iter().map(|&i|nodes[i].id.clone()).collect::<Vec<_>>();
    let mut candidate=nodes.to_vec();let mut rows=Vec::with_capacity(1<<inputs.len());
    for row in 0..(1usize<<inputs.len()){
        let bits=(0..inputs.len()).map(|i|((row>>(inputs.len()-1-i))&1) as u8).collect::<Vec<_>>();
        for (&idx,&bit) in input_indices.iter().zip(&bits){candidate[idx].value=Some(bit);}
        let values=simulate(&candidate,wires)?;
        rows.push(TruthRow{inputs:bits,outputs:probes.iter().map(|id|values[id]).collect()});
    }
    Ok(TruthTable{inputs,probes,rows})
}
