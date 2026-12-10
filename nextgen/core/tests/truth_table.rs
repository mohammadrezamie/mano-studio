use mano_core::{Gate,Node,Wire,truth::truth_table};
fn n(id:&str,gate:Gate,value:Option<u8>)->Node{Node{id:id.into(),gate,value,arity:None}}
fn w(from:&str,to:&str,pin:usize)->Wire{Wire{from:from.into(),to:to.into(),pin}}
#[test]
fn full_adder_table_literal_and_original_input_untouched(){
 let nodes=[n("A",Gate::Input,Some(1)),n("B",Gate::Input,Some(0)),n("Cin",Gate::Input,Some(1)),n("X",Gate::Xor,None),n("G",Gate::And,None),n("H",Gate::And,None),n("S",Gate::Xor,None),n("C",Gate::Or,None),n("SUM",Gate::Probe,None),n("CARRY",Gate::Probe,None)];
 let wires=[w("A","X",0),w("B","X",1),w("A","G",0),w("B","G",1),w("X","H",0),w("Cin","H",1),w("X","S",0),w("Cin","S",1),w("G","C",0),w("H","C",1),w("S","SUM",0),w("C","CARRY",0)];
 let t=truth_table(&nodes,&wires).unwrap();
 assert_eq!(t.inputs,["A","B","Cin"]);assert_eq!(t.probes,["SUM","CARRY"]);
 let expected=[[0,0],[1,0],[1,0],[0,1],[1,0],[0,1],[0,1],[1,1]];
 for (i,row) in t.rows.iter().enumerate(){assert_eq!(row.inputs,[(i>>2) as u8,((i>>1)&1) as u8,(i&1) as u8]);assert_eq!(row.outputs,expected[i].map(Some));}
 assert_eq!(nodes[0].value,Some(1));assert_eq!(nodes[2].value,Some(1));
}
#[test]
fn all_256_inputs_parity_and_unknown(){
 let mut nodes=Vec::new();let mut wires=Vec::new();
 for i in 0..8{nodes.push(n(&format!("I{i}"),Gate::Input,Some(0)));}
 for i in 1..8{let id=format!("X{i}");nodes.push(n(&id,Gate::Xor,None));let from=if i==1{"I0".into()}else{format!("X{}",i-1)};wires.extend([w(&from,&id,0),w(&format!("I{i}"),&id,1)]);}
 nodes.extend([n("P",Gate::Probe,None),n("U",Gate::Probe,None)]);wires.push(w("X7","P",0));
 let t=truth_table(&nodes,&wires).unwrap();assert_eq!(t.rows.len(),256);
 for (i,r) in t.rows.iter().enumerate(){assert_eq!(r.outputs,[Some((i.count_ones()&1) as u8),None]);}
 nodes.push(n("Ninth",Gate::Input,Some(0)));assert_eq!(truth_table(&nodes,&wires).unwrap_err().code,"TABLE_LIMIT");
}
#[test]
fn rejects_empty_invalid_and_cyclic_documents(){
 let nodes=[n("I",Gate::Input,Some(0)),n("N",Gate::Not,None),n("P",Gate::Probe,None)];
 assert_eq!(truth_table(&[],&[]).unwrap_err().code,"TABLE_EMPTY");
 assert_eq!(truth_table(&nodes,&[w("N","N",0)]).unwrap_err().code,"FEEDBACK");
 assert_eq!(truth_table(&nodes,&[w("I","P",0),w("N","P",0)]).unwrap_err().code,"MULTIPLE_DRIVER");
 let bad=[n("I",Gate::Input,Some(2)),n("P",Gate::Probe,None)];
 assert_eq!(truth_table(&bad,&[]).unwrap_err().code,"INPUT_VALUE");
}
