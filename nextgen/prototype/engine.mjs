// Original bounded, ideal binary combinational model. No clock or electrical claim.
export const types = Object.freeze({INPUT:0, AND:2, OR:2, XOR:2, NAND:2, NOR:2, XNOR:2, NOT:1, PROBE:1});
export const pinCount = node => node.arity ?? types[node.type];
export function simulate(nodes, wires) {
  const byId = new Map();
  for (const n of nodes) {
    if (byId.has(n.id) || !Object.hasOwn(types,n.type)) throw Error("Invalid component");
    if (n.arity!==undefined && (types[n.type]!==2 || (n.arity!==3 && n.arity!==4))) throw Error("Invalid gate arity");
    if (n.type==="INPUT" && n.value!==0 && n.value!==1) throw Error("Invalid binary input");
    byId.set(n.id,n);
  }
  const incoming=new Map();
  for (const w of wires) {
    const from=byId.get(w.from),to=byId.get(w.to);
    const key=w.to+":"+w.pin;
    if (!from || !to || from.type==="PROBE" || !Number.isInteger(w.pin) || w.pin<0 || w.pin>=pinCount(to) || incoming.has(key)) throw Error("Invalid or multiple-driver connection");
    incoming.set(key,w.from);
  }
  const memo=new Map(), active=new Set();
  function value(id) {
    if (memo.has(id)) return memo.get(id);
    if (active.has(id)) throw Error("Combinational feedback is not supported");
    active.add(id);
    const n=byId.get(id);
    const v=Array.from({length:pinCount(n)},(_,i)=>incoming.has(id+":"+i)?value(incoming.get(id+":"+i)):null);
    let result=null;
    if(n.type==="INPUT") result=n.value;
    else if(v.every(x=>x!==null)) {
      if(n.type==="AND"||n.type==="NAND") result=Number(v.every(x=>x===1)) ^ Number(n.type==="NAND");
      if(n.type==="OR"||n.type==="NOR") result=Number(v.some(x=>x===1)) ^ Number(n.type==="NOR");
      if(n.type==="XOR"||n.type==="XNOR") result=v.reduce((parity,bit)=>parity^bit,Number(n.type==="XNOR"));
      if(n.type==="NOT") result=1-v[0];
      if(n.type==="PROBE") result=v[0];
    }
    active.delete(id);memo.set(id,result);return result;
  }
  for(const n of nodes)value(n.id);
  return memo;
}
export function halfAdder() {
  return {nodes:[{id:"A",type:"INPUT",x:70,y:110,value:0},{id:"B",type:"INPUT",x:70,y:250,value:0},{id:"X",type:"XOR",x:300,y:100},{id:"G",type:"AND",x:300,y:260},{id:"SUM",type:"PROBE",x:550,y:100},{id:"CARRY",type:"PROBE",x:550,y:260}],wires:[{from:"A",to:"X",pin:0},{from:"B",to:"X",pin:1},{from:"A",to:"G",pin:0},{from:"B",to:"G",pin:1},{from:"X",to:"SUM",pin:0},{from:"G",to:"CARRY",pin:0}]};
}
