use mano_core::architecture::{trace,Kind,Part,Link};

#[test]
fn guided_module_lesson_fixtures_execute_in_native_engine(){
 let mut name="";let mut steps=0u16;let mut parts=Vec::new();let mut links=Vec::new();let mut expected:Vec<(usize,&str,Vec<u16>)>=Vec::new();let mut cases=0;let mut checkpoints=0;
 for line in include_str!("fixtures/module_lessons.tsv").lines(){
  if line.starts_with('#')||line.is_empty(){continue;}
  let fields:Vec<_>=line.split('\t').collect();
  match fields.as_slice(){
   ["case",id,count]=>{assert!(name.is_empty());name=id;steps=count.parse().unwrap();},
   ["part",id,kind,width,initial]=>parts.push(Part{id:(*id).into(),kind:Kind::parse(kind).unwrap(),width:width.parse().unwrap(),initial:if *initial=="-"{None}else{Some(initial.parse().unwrap())}}),
   ["link",from,output,to,input]=>links.push(Link{from:(*from).into(),output:output.parse().unwrap(),to:(*to).into(),input:input.parse().unwrap()}),
   ["expect",edge,id,values]=>expected.push((edge.parse().unwrap(),id,values.split(',').map(|x|x.parse().unwrap()).collect())),
   ["end"]=>{assert!(!name.is_empty());let frames=trace(&parts,&links,steps).unwrap_or_else(|e|panic!("{name}: {e:?}"));assert_eq!(frames.len(),usize::from(steps)+1);for (edge,id,values) in &expected{assert_eq!(&frames[*edge].outputs[*id],values,"{name}: edge {edge}, {id}");checkpoints+=1;}cases+=1;name="";parts.clear();links.clear();expected.clear();},
   _=>panic!("Malformed lesson fixture: {line}")
  }
 }
 assert!(name.is_empty());assert_eq!(cases,6);assert_eq!(checkpoints,24);
}
