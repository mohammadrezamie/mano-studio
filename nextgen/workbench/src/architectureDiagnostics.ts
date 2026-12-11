import {inputs,outputs,type Graph,type Part} from "./architectureProject";
import {cycleGroups} from "./architecture-trace.js";
export type GraphIssue={code:"ARCH_EMPTY"|"ARCH_UNCONNECTED"|"ARCH_CYCLE";parts:string[];port?:string};
export function diagnoseGraph(graph:Graph):GraphIssue[]{
 if(!graph.parts.length)return [{code:"ARCH_EMPTY",parts:[]}];
 const issues:GraphIssue[]=[],byId=new Map(graph.parts.map(p=>[p.id,p]));
 const used=new Set(graph.links.map(l=>l.to+":"+l.input));
 for(const p of graph.parts)inputs(p).forEach(([name],i)=>{if(!used.has(p.id+":"+i))issues.push({code:"ARCH_UNCONNECTED",parts:[p.id],port:name});});
 const sequential=(p:Part)=>["register","counter","shift_register"].includes(p.kind);
 const edges: [string,string][]=[];
 for(const l of graph.links){
  const a=byId.get(l.from),b=byId.get(l.to);
  if(a&&b&&outputs(a)[l.output]&&inputs(b)[l.input]&&!sequential(b)&&(b.kind!=="ram"||l.input===0))edges.push([a.id,b.id]);
 }
 for(const parts of cycleGroups(graph.parts.map(p=>p.id),edges))issues.push({code:"ARCH_CYCLE",parts});
 return issues;
}
