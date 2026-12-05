//! Pure, deterministic digital logic model. No UI, IPC, I/O or external dependencies.
pub mod rtl;
pub mod basic;
pub mod assembly;
pub mod truth;
pub mod sequential;
pub mod composition;
pub mod updates;
use std::collections::{BTreeMap, VecDeque};

pub const MAX_NODES: usize = 10_000;
pub const MAX_WIRES: usize = 20_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Gate { Input, And, Or, Xor, Nand, Nor, Xnor, Not, Probe }
impl Gate {
    pub fn parse(name: &str) -> Option<Self> {
        match name {
            "INPUT" => Some(Self::Input), "AND" => Some(Self::And),
            "OR" => Some(Self::Or), "XOR" => Some(Self::Xor),
            "NAND" => Some(Self::Nand), "NOR" => Some(Self::Nor), "XNOR" => Some(Self::Xnor),
            "NOT" => Some(Self::Not), "PROBE" => Some(Self::Probe), _ => None,
        }
    }
    fn pins(self) -> usize {
        match self { Self::Input => 0, Self::Not | Self::Probe => 1, _ => 2 }
    }
}
#[derive(Clone, Debug)]
pub struct Node { pub id: String, pub gate: Gate, pub value: Option<u8> }
#[derive(Clone, Debug)]
pub struct Wire { pub from: String, pub to: String, pub pin: usize }
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Fault { pub code: &'static str, pub detail: String }
fn fault(code: &'static str, detail: impl Into<String>) -> Fault { Fault { code, detail: detail.into() } }

/// Unknown/unconnected is None. A gate with an unknown input yields unknown.
/// This is an ideal binary combinational model, not an electrical model.
pub fn simulate(nodes: &[Node], wires: &[Wire]) -> Result<BTreeMap<String, Option<u8>>, Fault> {
    if nodes.len() > MAX_NODES || wires.len() > MAX_WIRES {
        return Err(fault("LIMIT", "Circuit exceeds the current bounded model"));
    }
    let mut ids = BTreeMap::new();
    for (i,n) in nodes.iter().enumerate() {
        if n.id.is_empty() || n.id.len()>128 || ids.insert(n.id.as_str(),i).is_some() {
            return Err(fault("COMPONENT_ID", &n.id));
        }
        if n.gate == Gate::Input && !matches!(n.value,Some(0|1)) {
            return Err(fault("INPUT_VALUE", &n.id));
        }
    }
    let mut drivers = vec![[None;2];nodes.len()];
    let mut fanout = vec![Vec::new();nodes.len()];
    let mut indegree = vec![0usize;nodes.len()];
    for w in wires {
        let from = *ids.get(w.from.as_str()).ok_or_else(||fault("WIRE_SOURCE",&w.from))?;
        let to = *ids.get(w.to.as_str()).ok_or_else(||fault("WIRE_TARGET",&w.to))?;
        if nodes[from].gate == Gate::Probe || w.pin >= nodes[to].gate.pins() {
            return Err(fault("WIRE_PIN",&w.to));
        }
        if drivers[to][w.pin].replace(from).is_some() {
            return Err(fault("MULTIPLE_DRIVER",&w.to));
        }
        fanout[from].push(to);
        indegree[to]+=1;
    }
    // Kahn topological order: bounded stack, linear graph traversal, cycle detection.
    let mut queue: VecDeque<usize> = indegree.iter().enumerate().filter_map(|(i,&n)|(n==0).then_some(i)).collect();
    let mut result = vec![None;nodes.len()];
    let mut visited = 0;
    while let Some(i)=queue.pop_front() {
        let n=&nodes[i];
        let a=drivers[i][0].and_then(|j|result[j]);
        let b=drivers[i][1].and_then(|j|result[j]);
        result[i]=match n.gate {
            Gate::Input=>n.value,
            Gate::And=>a.zip(b).map(|(x,y)|x&y),
            Gate::Or=>a.zip(b).map(|(x,y)|x|y),
            Gate::Xor=>a.zip(b).map(|(x,y)|x^y),
            Gate::Nand=>a.zip(b).map(|(x,y)|1-(x&y)),
            Gate::Nor=>a.zip(b).map(|(x,y)|1-(x|y)),
            Gate::Xnor=>a.zip(b).map(|(x,y)|1-(x^y)),
            Gate::Not=>a.map(|x|1-x),
            Gate::Probe=>a,
        };
        visited+=1;
        for &j in &fanout[i] {
            indegree[j]-=1;
            if indegree[j]==0 {queue.push_back(j);}
        }
    }
    if visited!=nodes.len() {return Err(fault("FEEDBACK","Combinational feedback is not supported"));}
    Ok(nodes.iter().zip(result).map(|(n,v)|(n.id.clone(),v)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn node(id:&str,gate:Gate,value:Option<u8>)->Node{Node{id:id.into(),gate,value}}
    fn wire(from:&str,to:&str,pin:usize)->Wire{Wire{from:from.into(),to:to.into(),pin}}
    #[test]
    fn full_adder_literal_truth_table(){
        let wires=vec![wire("a","x",0),wire("b","x",1),wire("x","s",0),wire("c","s",1),wire("a","g",0),wire("b","g",1),wire("x","h",0),wire("c","h",1),wire("g","k",0),wire("h","k",1)];
        for (a,b,c,sum,carry) in [(0,0,0,0,0),(0,0,1,1,0),(0,1,0,1,0),(0,1,1,0,1),(1,0,0,1,0),(1,0,1,0,1),(1,1,0,0,1),(1,1,1,1,1)] {
            let nodes=vec![node("a",Gate::Input,Some(a)),node("b",Gate::Input,Some(b)),node("c",Gate::Input,Some(c)),node("x",Gate::Xor,None),node("s",Gate::Xor,None),node("g",Gate::And,None),node("h",Gate::And,None),node("k",Gate::Or,None)];
            let v=simulate(&nodes,&wires).unwrap();assert_eq!(v["s"],Some(sum));assert_eq!(v["k"],Some(carry));
        }
    }
    #[test]
    fn complemented_gates_literal_truth_tables(){
        for (gate,name,expected) in [
            (Gate::Nand,"NAND",[1,1,1,0]),
            (Gate::Nor,"NOR",[1,0,0,0]),
            (Gate::Xnor,"XNOR",[1,0,0,1]),
        ] {
            assert_eq!(Gate::parse(name),Some(gate));
            for (i,(a,b)) in [(0,0),(0,1),(1,0),(1,1)].into_iter().enumerate(){
                let nodes=vec![node("a",Gate::Input,Some(a)),node("b",Gate::Input,Some(b)),node("g",gate,None),node("p",Gate::Probe,None)];
                let wires=[wire("a","g",0),wire("b","g",1),wire("g","p",0)];
                let v=simulate(&nodes,&wires).unwrap();
                assert_eq!(v["g"],Some(expected[i]));
                assert_eq!(v["p"],Some(expected[i]));
                assert_eq!(simulate(&nodes,&[wire("a","g",0)]).unwrap()["g"],None);
                assert_eq!(simulate(&nodes,&[wire("a","g",2)]).unwrap_err().code,"WIRE_PIN");
            }
        }
    }
    #[test]
    fn errors_and_unknown(){
        let nodes=vec![node("a",Gate::Input,Some(1)),node("b",Gate::Not,None),node("c",Gate::Probe,None)];
        assert_eq!(simulate(&nodes,&[]).unwrap()["c"],None);
        assert_eq!(simulate(&nodes,&[wire("a","b",0),wire("a","b",0)]).unwrap_err().code,"MULTIPLE_DRIVER");
        assert_eq!(simulate(&nodes,&[wire("b","b",0)]).unwrap_err().code,"FEEDBACK");
        assert_eq!(simulate(&nodes,&[wire("a","b",1)]).unwrap_err().code,"WIRE_PIN");
        assert_eq!(simulate(&nodes,&[wire("missing","b",0)]).unwrap_err().code,"WIRE_SOURCE");
        assert_eq!(simulate(&[node("a",Gate::Input,Some(2))],&[]).unwrap_err().code,"INPUT_VALUE");
        assert_eq!(simulate(&[node("a",Gate::Input,Some(1)),node("a",Gate::Not,None)],&[]).unwrap_err().code,"COMPONENT_ID");
    }
    #[test]
    fn deep_chain_no_recursion(){
        let mut nodes=vec![node("0",Gate::Input,Some(1))];let mut wires=Vec::new();
        for i in 1..MAX_NODES {nodes.push(node(&i.to_string(),Gate::Not,None));wires.push(wire(&(i-1).to_string(),&i.to_string(),0));}
        let result=simulate(&nodes,&wires).unwrap();assert_eq!(result[&(MAX_NODES-1).to_string()],Some(0));
        nodes.push(node("overflow",Gate::Not,None));assert_eq!(simulate(&nodes,&wires).unwrap_err().code,"LIMIT");
    }
}
