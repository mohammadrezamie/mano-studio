import {simulate,halfAdder,types} from "./engine.mjs";
import {wirePath} from "./vendor/logicflow/wire-path.mjs";
const $=id=>document.getElementById(id), canvas=$("canvas");
const NS="http://www.w3.org/2000/svg";
let doc=halfAdder(), history=[], selected=null, drag=null, sequence=0, values=new Map(),lang=localStorage.getItem("mano.spike.lang")==="fa"?"fa":"en";
const dict={en:{subtitle:"Digital logic · prototype",paletteTitle:"Components",hint:"Drag parts to move them. Select an output pin, then an input pin to wire. Click an INPUT to toggle.",reset:"Reset example",clear:"New circuit",run:"Run simulation",undo:"Undo",tour:"Guide",language:"Settings",resultTitle:"Results",skip:"Skip tour",back:"Back",next:"Next"},fa:{subtitle:"منطق دیجیتال · نمونه آزمایشی",paletteTitle:"قطعات",hint:"قطعه را بکشید. برای سیم‌کشی ابتدا خروجی و سپس ورودی را انتخاب کنید. برای تغییر ورودی روی INPUT کلیک کنید.",reset:"بازنشانی مثال",clear:"مدار جدید",run:"اجرای شبیه‌سازی",undo:"بازگشت",tour:"راهنما",language:"تنظیمات",resultTitle:"نتایج",skip:"رد کردن راهنما",back:"قبلی",next:"بعدی"}};
function localize(){document.documentElement.lang=lang;document.documentElement.dir=lang==="fa"?"rtl":"ltr";for(const [id,text] of Object.entries(dict[lang]))$(id).textContent=text;}
function save(){history.push(structuredClone(doc));if(history.length>50)history.shift();}
function svg(tag,attrs,parent=canvas){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;}
const pin=(n,i)=>({x:n.x,y:n.y+(i+1)*54/(types[n.type]+1)});
const out=n=>({x:n.x+100,y:n.y+27});
const signal=v=>v===1?"#57dfc0":v===0?"#7895bf":"#eac77e";
let runRevision=0;
const nativeInvoke=window.__TAURI__?.core?.invoke;
async function run(){
 const revision=++runRevision;
 const snapshot=structuredClone(doc);
 const target=$("result");
 target.dataset.engine="pending";
 try{
   if(nativeInvoke){
     values=new Map();target.textContent="…";render();
   }
   const computed=nativeInvoke
     ? new Map(Object.entries(await nativeInvoke("simulate_circuit",{nodes:snapshot.nodes,wires:snapshot.wires})))
     : simulate(snapshot.nodes,snapshot.wires);
   if(revision!==runRevision)return;
   values=computed;
   $("status").textContent=(lang==="fa"?"آماده":"Ready")+(nativeInvoke?" · Rust":" · JS");
   target.textContent=snapshot.nodes.filter(n=>n.type==="PROBE").map(n=>n.id+" = "+(values.get(n.id)??"?")).join("    ");
   target.dataset.engine=nativeInvoke?"rust":"browser";
 }catch(e){
   if(revision!==runRevision)return;
   values=new Map();$("status").textContent=e?.message??[e?.code,e?.detail].filter(Boolean).join(": ");target.textContent="—";target.dataset.engine="error";
 }
 render();
}
function render(){canvas.replaceChildren();const by=new Map(doc.nodes.map(n=>[n.id,n]));for(const w of doc.wires){svg("path",{d:wirePath(out(by.get(w.from)),pin(by.get(w.to),w.pin)),class:"wire",stroke:signal(values.get(w.from))});}
for(const n of doc.nodes){const g=svg("g",{class:"node","data-node":n.id,transform:"translate("+n.x+" "+n.y+")"});svg("rect",{width:100,height:54,rx:12},g);const text=svg("text",{x:50,y:22,"text-anchor":"middle"},g);text.textContent=n.type==="PROBE"?n.id:n.type;const state=svg("text",{x:50,y:41,"text-anchor":"middle"},g);state.textContent=String(values.get(n.id)??"?");for(let i=0;i<types[n.type];i++){svg("circle",{cx:0,cy:(i+1)*54/(types[n.type]+1),r:7,fill:"#c7d7ed",class:"pin","data-in":n.id,"data-pin":i},g);}if(n.type!=="PROBE")svg("circle",{cx:100,cy:27,r:7,fill:signal(values.get(n.id)),class:"pin"+(selected===n.id?" selected":""),"data-out":n.id},g);}}
function point(e){const q=canvas.createSVGPoint();q.x=e.clientX;q.y=e.clientY;return q.matrixTransform(canvas.getScreenCTM().inverse());}
canvas.addEventListener("pointerdown",e=>{const target=e.target;if(target.dataset.out){selected=target.dataset.out;render();return;}if(target.dataset.in){if(selected){const w={from:selected,to:target.dataset.in,pin:Number(target.dataset.pin)};const candidate=[...doc.wires,w];try{simulate(doc.nodes,candidate);save();doc.wires=candidate;selected=null;run();}catch(err){$("status").textContent=err.message;}}return;}const g=target.closest("[data-node]");if(!g)return;const n=doc.nodes.find(n=>n.id===g.dataset.node),p=point(e);drag={n,x:p.x,y:p.y,ox:n.x,oy:n.y,moved:false};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{if(!drag)return;const p=point(e),dx=p.x-drag.x,dy=p.y-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<4)return;if(!drag.moved){save();drag.moved=true;}drag.n.x=Math.max(8,Math.min(650,Math.round((drag.ox+dx)/5)*5));drag.n.y=Math.max(8,Math.min(355,Math.round((drag.oy+dy)/5)*5));render();});
canvas.addEventListener("pointerup",()=>{if(drag&&!drag.moved&&drag.n.type==="INPUT"){save();drag.n.value=1-drag.n.value;}drag=null;run();});
canvas.addEventListener("pointercancel",()=>{drag=null;run();});
for(const type of Object.keys(types)){const b=document.createElement("button");b.textContent=type;b.addEventListener("click",()=>{save();doc.nodes.push({id:"N"+(++sequence),type,x:180+(sequence%5)*25,y:30+(sequence%6)*45,value:0});run();});$("palette").append(b);}
$("run").onclick=run;$("undo").onclick=()=>{if(history.length){doc=history.pop();selected=null;run();}};$("reset").onclick=()=>{save();doc=halfAdder();selected=null;run();};$("clear").onclick=()=>{save();doc={nodes:[],wires:[]};selected=null;run();};
const pages={en:[["Choose your language","You can change this later in Settings."],["Components","Add gates, inputs and probes from the palette."],["Circuit canvas","Move parts, connect output to input pins and click input blocks to toggle."],["Simulation","Run, inspect computed values and undo your changes."]],fa:[["انتخاب زبان","بعداً در تنظیمات می‌توانید زبان را تغییر دهید."],["قطعات","گیت، ورودی و پروب را اضافه کنید."],["صفحه مدار","قطعات را جابه‌جا کنید و پایه‌ها را وصل کنید."],["شبیه‌سازی","نتیجه واقعی را مشاهده کنید و تغییرات را بازگردانید."]]};
let step=0,settings=false;function show(){const [title,text]=pages[lang][step];$("wizardTitle").textContent=title;$("wizardText").textContent=text;$("languageChoices").hidden=step!==0;$("welcomeCredits").hidden=step!==0||settings;$("welcomeCredits").textContent=lang==="fa"?"دکتر سیاوش اسحقی — استادیار و عضو هیئت علمی · تیم دانشجویی مانو استودیو":"Dr. Siavash Eshaghi — Assistant Professor and faculty member · Mano Studio student development team";$("back").disabled=step===0;$("next").textContent=settings||step===3?(lang==="fa"?"پایان":"Finish"):dict[lang].next;}
function open(setting=false){settings=setting;step=0;show();$("wizard").showModal();}
function finish(){localStorage.setItem("mano.spike.tour","done");$("wizard").close();}
$("wizard").addEventListener("cancel",e=>{e.preventDefault();finish();});$("skip").onclick=finish;$("back").onclick=()=>{if(step>0)step--;show();};$("next").onclick=()=>{if(settings||step===3)finish();else{step++;show();}};
for(const b of $("languageChoices").querySelectorAll("button"))b.onclick=()=>{lang=b.dataset.lang;localStorage.setItem("mano.spike.lang",lang);localize();show();run();};
$("tour").onclick=()=>open();$("language").onclick=()=>open(true);localize();run();if(!localStorage.getItem("mano.spike.tour"))open();
