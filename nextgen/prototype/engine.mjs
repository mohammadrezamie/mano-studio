// Original bounded, ideal binary combinational model. No clock or electrical claim.
export const types = Object.freeze({INPUT:0, AND:2, OR:2, XOR:2, NAND:2, NOR:2, XNOR:2, NOT:1, PROBE:1});
export function simulate(nodes, wires) {
  const byId = new Map();
  for (const n of nodes) {
    if (byId.has(n.id) || !Object.hasOwn(types,n.type)) throw Error("Invalid component");
    if (n.type==="INPUT" && n.value!==0 && n.value!==1) throw Error("Invalid binary input");
    byId.set(n.id,n);
  }
  const incoming=new Map();
  for (const w of wires) {
    const from=byId.get(w.from),to=byId.get(w.to);
    const key=w.to+":"+w.pin;
    if (!from || !to || from.type==="PROBE" || !Number.isInteger(w.pin) || w.pin<0 || w.pin>=types[to.type] || incoming.has(key)) throw Error("Invalid or multiple-driver connection");
    incoming.set(key,w.from);
  }
  const memo=new Map(), active=new Set();
  function value(id) {
    if (memo.has(id)) return memo.get(id);
    if (active.has(id)) throw Error("Combinational feedback is not supported");
    active.add(id);
    const n=byId.get(id);
    const v=Array.from({length:types[n.type]},(_,i)=>incoming.has(id+":"+i)?value(incoming.get(id+":"+i)):null);
    let result=null;
    if(n.type==="INPUT") result=n.value;
    else if(v.every(x=>x!==null)) {
      if(n.type==="AND") result=v[0]&v[1];
      if(n.type==="OR") result=v[0]|v[1];
      if(n.type==="XOR") result=v[0]^v[1];
      if(n.type==="NAND") result=1-(v[0]&v[1]);
      if(n.type==="NOR") result=1-(v[0]|v[1]);
      if(n.type==="XNOR") result=1-(v[0]^v[1]);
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
