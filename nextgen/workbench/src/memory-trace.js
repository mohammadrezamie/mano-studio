/**
 * Index the immutable native trace once. Frame 0 is the initial image;
 * a write in frames[i] first appears in displayed snapshot i + 1.
 */
export function indexMemoryTrace(trace) {
 const initial=new Map(trace.image);
 const history=new Map();
 for(let i=0;i<trace.frames.length;i++){
  const write=trace.frames[i].memory_write;
  if(!write)continue;
  const [address,word]=write;
  let changes=history.get(address);
  if(!changes){changes=[];history.set(address,changes);}
  changes.push({clock:i+1,word});
 }
 return {
  wordAt(address,clock){
   const changes=history.get(address);
   if(!changes)return initial.get(address)??0;
   let low=0,high=changes.length;
   // Find the first write strictly after the selected snapshot.
   while(low<high){
    const mid=low+Math.floor((high-low)/2);
    if(changes[mid].clock<=clock)low=mid+1;else high=mid;
   }
   return low?changes[low-1].word:initial.get(address)??0;
  }
 };
}
