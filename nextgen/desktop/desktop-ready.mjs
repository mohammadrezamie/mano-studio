// The installed smoke must see the React shell, rendered circuit and native result.
const invoke=window.__TAURI__?.core?.invoke;
let checked=false;
async function ready(){
 const output=document.querySelector('[data-testid="outputs"]');
 if(!invoke||checked||!document.querySelector('[data-workbench="react"]')||output?.dataset.engine!=="rust"||document.querySelectorAll(".wire").length!==6)return;
 const probes=Object.fromEntries([...output.querySelectorAll("[data-probe]")].map(el=>[el.dataset.probe,el.textContent]));
 if(probes.SUM!=="0"||probes.CARRY!=="0")return;
 checked=true;observer.disconnect();
 try{
   // A non-zero independent literal case distinguishes a constant-zero response.
   const values=await invoke("simulate_circuit",{nodes:[{id:"A",type:"INPUT",value:1},{id:"B",type:"INPUT",value:1},{id:"SUM",type:"XOR"},{id:"CARRY",type:"AND"}],wires:[{from:"A",to:"SUM",pin:0},{from:"B",to:"SUM",pin:1},{from:"A",to:"CARRY",pin:0},{from:"B",to:"CARRY",pin:1}]});
   if(values.SUM!==0||values.CARRY!==1)throw Error("Native nonzero probe failed");
   await invoke("frontend_ready");
 }catch(e){console.error("Native readiness probe failed",e);}
}
const observer=new MutationObserver(()=>{void ready()});
observer.observe(document.documentElement,{attributes:true,childList:true,subtree:true});
void ready();
