import {useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import type {PointerEvent as ReactPointerEvent,DragEvent as ReactDragEvent,KeyboardEvent as ReactKeyboardEvent} from "react";
import {createRoot} from "react-dom/client";
import {CircuitBoard,Cpu,Activity,BookOpen,Settings,Play,Undo2,Plus,Menu,ChevronRight,Sun,Moon,RotateCcw,HelpCircle,Check,Trash2,FileText,Search,FolderOpen,Download,MousePointer2,ChevronDown,RefreshCw} from "lucide-react";
import {evaluate,initial,native,pinCount,pinOffset,pins,problem,partName,wirePath,saveExportFile} from "./model";
import type {Circuit,Part,Kind,Values} from "./model";
import {RtlPanel} from "./RtlPanel";
import {CpuPanel} from "./CpuPanel";
import {TruthPanel} from "./TruthPanel";
import {SequentialPanel} from "./SequentialPanel";
import {experiments,makeExample} from "./circuitExamples";
import type {ExampleKind} from "./circuitExamples";
import {LearnIndex} from "./LearnIndex";
import {HomePanel} from "./HomePanel";
import type {SavedLogicPreview} from "./project";
import type {HomeProjectStatus,Workspace} from "./HomePanel";
import {Home} from "lucide-react";
import {AboutPanel} from "./AboutPanel";
import {dialogKeyboard} from "./dialogKeyboard";
import {UpdateCenter} from "./UpdateCenter";
import {startUpdateNotifications} from "./update-notifications.js";
import type {UpdateNotice} from "./update-notifications.js";
import {BrandMark} from "./BrandMark";
import {GateGraphic} from "./GateGraphic";
import {readCircuitProjectFile,readSavedProject,writeProject,circuitProjectFileLimit,MAX_CIRCUIT_PARTS} from "./project";
import {CIRCUIT_CANVAS,DEFAULT_CIRCUIT_EXTENT,DEFAULT_CIRCUIT_ORIGIN} from "./circuitCanvas";
import type {SavedSourceProject,SavedCpuDmaProject,SavedArchitectureProject,SavedMicroProject} from "./project";
import {readCircuitDraft,useRememberCircuitDraft} from "./circuitSessionDraft";
import {architectureDraftStillMatches,reviewArchitectureReplacement} from "./architectureRecovery";
import {LabDraftRecoveryNotice} from "./LabDraftRecoveryNotice";
import {restoreSourceReadFocus} from "./CancelSourceRead";
import {captureProjectReviewFocus,useSourceReviewPromptFocus,type SourceReadReview} from "./projectReadFocus";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import "@fontsource-variable/inter";
import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import {readPreference,writePreference} from "./preferences";
import "./design-system.css";
type Lang="en"|"fa";
type BuiltInCircuit=Exclude<ExampleKind,"custom">;
type PendingCircuitReplacement={request:number;revision:number}&(
 {kind:"file";doc:Circuit;name:string;review?:SourceReadReview}|{kind:"example";example:BuiltInCircuit;opener?:HTMLElement}
);
const words={
 en:{brand:"Mano Studio",lab:"Circuit lab",learn:"Learn",settings:"Settings",guide:"Quick tour",library:"Component library",search:"Search components",add:"Add component",half:"Half adder",full:"Full adder",blank:"New circuit",openProject:"Open circuit project",saveProject:"Export circuit project",projectBusy:"Reading project…",projectError:"Invalid circuit project; current circuit preserved.",projectLegacy:"This Qt project is not supported in this workbench. Open it in the Qt edition. The current circuit was not changed.",projectRtl:"Open this RTL file in the RTL workspace. The current circuit was not changed.",projectAsm:"Open this Assembly file in the Assembly workspace. The current circuit was not changed.",projectLimit:"Project exceeds size or component limit.",projectReady:"Project loaded",run:"Run",undo:"Undo",reset:"Reset",results:"Live results",ready:"Ready",pending:"Evaluating",empty:"No probes yet",hint:"Drag components or click to add. Select an output, then an input to connect.",arity:"Gate inputs",inspector:"Inspector",selected:"Select a component",remove:"Delete selected",cancelWire:"Cancel wire",inputPin:"Input pin",outputPin:"Output pin",disconnect:"Disconnect",connections:"Connections",signals:"Pin signals",unconnected:"Unconnected",trace:"Trace net",clearTrace:"Clear net trace",net:"Net",replaceWire:"Replace connection",keepWire:"Keep existing connection",replacePrompt:"This input already has a driver. Replace it?",canvas:"Circuit canvas",keyboard:"Use Tab to select components and pins, Enter or Space to activate, arrow keys to move a focused component, and Escape to cancel wiring.",choose:"Choose your language",skip:"Skip tour",back:"Back",next:"Next",finish:"Finish",appearance:"Appearance",dark:"Dark",light:"Light",reduce:"Reduce transparency",lesson:"Digital logic · Half adder",body:"A half adder combines two binary inputs. XOR gives the sum, AND gives the carry. Toggle A and B in the lab to check all four combinations. Generate the circuit truth table and apply each row to verify the live probes.",openLab:"Open experiment",scope:"Experimental workbench · ideal binary logic",tools:"Workspace",file:"File",view:"View",help:"Help",logic:"Digital logic",credit:"Dr. Siavash Eshaghi · Assistant Professor and faculty member"},
 fa:{brand:"مانو استودیو",lab:"آزمایشگاه مدار",learn:"آموزش",settings:"تنظیمات",guide:"راهنمای سریع",library:"کتابخانه قطعات",search:"جستجوی قطعات",add:"افزودن قطعه",half:"نیم‌جمع‌کننده",full:"جمع‌کننده کامل",blank:"مدار جدید",openProject:"باز کردن پروژه مدار",saveProject:"خروجی پروژه مدار",projectBusy:"در حال خواندن پروژه…",projectError:"پروژه مدار نامعتبر است؛ مدار فعلی حفظ شد.",projectLegacy:"این پروژهٔ Qt در این محیط پشتیبانی نمی‌شود. آن را در نسخهٔ Qt باز کنید. مدار فعلی تغییری نکرد.",projectRtl:"این فایل را در محیط RTL باز کنید. مدار فعلی تغییری نکرد.",projectAsm:"این فایل را در محیط اسمبلی باز کنید. مدار فعلی تغییری نکرد.",projectLimit:"اندازه یا تعداد قطعات پروژه بیش از حد مجاز است.",projectReady:"پروژه بارگذاری شد",run:"اجرا",undo:"بازگشت",reset:"بازنشانی",results:"نتایج زنده",ready:"آماده",pending:"در حال محاسبه",empty:"هنوز پروبی وجود ندارد",hint:"قطعات را بکشید یا برای افزودن کلیک کنید. ابتدا پایه خروجی و سپس ورودی را انتخاب کنید.",arity:"تعداد پایه‌های ورودی گیت",inspector:"مشخصات",selected:"قطعه‌ای انتخاب کنید",remove:"حذف قطعه",cancelWire:"لغو سیم‌کشی",inputPin:"پایه ورودی",outputPin:"پایه خروجی",disconnect:"قطع اتصال",connections:"اتصالات",signals:"سیگنال پایه‌ها",unconnected:"بدون اتصال",trace:"ردیابی شبکه",clearTrace:"پاک کردن ردیابی",net:"شبکه",replaceWire:"جایگزینی اتصال",keepWire:"حفظ اتصال فعلی",replacePrompt:"این پایه ورودی از قبل متصل است. اتصال را جایگزین می‌کنید؟",canvas:"محیط طراحی مدار",keyboard:"با Tab قطعه یا پایه را انتخاب کنید؛ با Enter یا Space فعال کنید، با کلیدهای جهت قطعه را جابه‌جا کنید و با Escape سیم‌کشی را لغو کنید.",choose:"زبان را انتخاب کنید",skip:"رد کردن راهنما",back:"قبلی",next:"بعدی",finish:"پایان",appearance:"ظاهر",dark:"تیره",light:"روشن",reduce:"کاهش شفافیت",lesson:"منطق دیجیتال · نیم‌جمع‌کننده",body:"نیم‌جمع‌کننده دو ورودی دودویی دارد. XOR مجموع و AND نقلی را می‌دهد. هر چهار حالت را با تغییر A و B بررسی کنید. جدول درستی مدار را بسازید و هر ردیف را روی مدار اعمال کنید تا نتیجه پروب‌ها را ببینید.",openLab:"باز کردن آزمایش",scope:"محیط آزمایشی · منطق دودویی ایده‌آل",tools:"محیط کار",file:"فایل",view:"نما",help:"راهنما",logic:"منطق دیجیتال",credit:"دکتر سیاوش اسحقی · استادیار و عضو هیئت علمی"}
};
const tourPages={en:[["Choose your language","You can always change it in Settings."],["Build a circuit","Drag a component from the library or click to place it. Connect an output pin to an input pin."],["Translate, simulate and learn","Use the RTL workspace to enter symbols, open a text file and export assembly. The Computer and Sequential workspaces expose actual state traces. Learn offers guided practice."],["Make it yours","Use Settings for appearance and replay this guide whenever you need."]],fa:[["انتخاب زبان","بعداً می‌توانید از تنظیمات تغییر دهید."],["ساخت مدار","قطعه را از کتابخانه بکشید یا کلیک کنید. پایه خروجی را به ورودی وصل کنید."],["تبدیل، شبیه‌سازی و یادگیری","در محیط RTL نماد وارد کنید، فایل متنی باز کنید و اسمبلی بگیرید. محیط پردازنده و ترتیبی رد اجرای واقعی را نشان می‌دهند. بخش آموزش تمرین مرحله‌ای دارد."],["شخصی‌سازی","ظاهر را از تنظیمات تغییر دهید و راهنما را دوباره اجرا کنید."]]};
const {partWidth:NW,partHeight:NH}=CIRCUIT_CANVAS;
const out=(n:Part)=>({x:n.x+NW,y:n.y+NH/2});
const input=(n:Part,i:number)=>({x:n.x,y:n.y+pinOffset(pinCount(n),i)});
const fit=(v:number,max:number)=>Math.max(8,Math.min(max,Math.round(v/5)*5));
// Moving an existing part uses the same full bounds as project import.
const moveAxis=(position:number,delta:number,min:number,span:number)=>Math.max(min,Math.min(min+span,position+Math.round(delta/5)*5));
function Workbench({mount}:{mount:HTMLElement}){
 const [lang,setLang]=useState<Lang>(()=>readPreference("mano.lang")==="fa"?"fa":"en");
 const [theme,setTheme]=useState(()=>readPreference("mano.theme")==="light"?"light":"dark");
 const [reduce,setReduce]=useState(()=>readPreference("mano.reduce")==="true");
 const [motion,setMotion]=useState(()=>readPreference("mano.motion")!=="false");
 const [route,setRouteState]=useState<Workspace>("home");
 const [assemblyHandoff,setAssemblyHandoff]=useState<string|null>(null);
 const navigationRequest=useRef(0),savedProjectRequest=useRef(0);
 const [homeProjectStatus,setHomeProjectStatus]=useState<HomeProjectStatus|null>(null);
 const [logicPreview,setLogicPreview]=useState<{project:SavedLogicPreview;revision:number}|null>(null);
 const [sourceProject,setSourceProject]=useState<SavedSourceProject|null>(null);
 const [cpuDmaProject,setCpuDmaProject]=useState<SavedCpuDmaProject|null>(null);
 const [microProject,setMicroProject]=useState<SavedMicroProject|null>(null);
 const [architectureProject,setArchitectureProject]=useState<SavedArchitectureProject|null>(null);
 const [architectureJump,setArchitectureJump]=useState(0);
 const [pollingTarget,setPollingTarget]=useState<"guided"|"challenge"|null>(null);
 const [pendingArchitecture,setPendingArchitecture]=useState<{file:SavedArchitectureProject;draftRaw:string}|null>(null);
 function setRoute(next:Workspace){
  navigationRequest.current++;setPendingArchitecture(null);setHomeProjectStatus(null);setSourceProject(null);setLogicPreview(null);setCpuDmaProject(null);setArchitectureProject(null);setMicroProject(null);setArchitectureJump(0);setPollingTarget(null);setRouteState(next);
 }
 function closeSavedPreview(){
  ++savedProjectRequest.current;
  setPendingArchitecture(null);setHomeProjectStatus(null);setLogicPreview(null);
 }
 function sendAssemblyToComputer(assembly:string){setAssemblyHandoff(assembly);setRoute("cpu");}
 const [circuitRead]=useState(readCircuitDraft),recoveredCircuit=circuitRead.value;
 const [doc,setDoc]=useState<Circuit>(()=>recoveredCircuit?.doc??initial());
 const [history,setHistory]=useState<{doc:Circuit;example:ExampleKind;baseline:Circuit}[]>([]);
 const [example,setExample]=useState<ExampleKind>(()=>recoveredCircuit?.example??"half");
 const [baseline,setBaseline]=useState<Circuit>(()=>recoveredCircuit?.baseline??initial());
 const circuitRecovery=useRememberCircuitDraft(doc,baseline,example,circuitRead);
 const [selected,setSelected]=useState<string|null>(null),[source,setSource]=useState<string|null>(null);
 const [replacement,setReplacement]=useState<{from:string;to:string;pin:number;oldFrom:string}|null>(null);
 const [projectState,setProjectState]=useState<"reading"|"error"|"limit"|"legacy"|"rtl"|"asm"|"loaded"|"cancelled"|null>(null);
 const [projectExporting,setProjectExporting]=useState(false),[projectExportStatus,setProjectExportStatus]=useState("");
 const [pendingProject,setPendingProject]=useState<PendingCircuitReplacement|null>(null);
 const projectRequest=useRef(0),projectFile=useRef<HTMLInputElement>(null);
 const projectOpen=useRef<HTMLButtonElement>(null),keepProject=useRef<HTMLButtonElement>(null);
 const projectCancelRead=useRef<HTMLButtonElement|null>(null);
 const trackProjectReadCancel=useCallback((button:HTMLButtonElement|null)=>{
  projectCancelRead.current=button;
  if(button)return ()=>{
   projectCancelRead.current=null;
   restoreSourceReadFocus(button,projectOpen.current);
  };
 },[]);
 const labNav=useRef<HTMLButtonElement>(null);
 const [highlightedNet,setHighlightedNet]=useState<string|null>(null);
 const [values,setValues]=useState<Values>({}),[status,setStatus]=useState(""),[pending,setPending]=useState(true),[tick,rerun]=useState(0);
 const [splash,setSplash]=useState(()=>readPreference("mano.tour")!=="done");
 useEffect(()=>{if(!splash)return;const timer=window.setTimeout(()=>setSplash(false),1100);return ()=>window.clearTimeout(timer);},[splash]);
 const [filter,setFilter]=useState(""),[settings,setSettings]=useState(false),[about,setAbout]=useState(false),[updates,setUpdates]=useState(false),[tour,setTour]=useState<number|null>(()=>readPreference("mano.tour")==="done"?null:0);
 const [volatilePreferences,setVolatilePreferences]=useState(false);
 function rememberPreference(key:string,value:string){if(!writePreference(key,value))setVolatilePreferences(true);}
 const [autoUpdates,setAutoUpdates]=useState(()=>readPreference("mano.update.auto")==="true");
 const [updateNotice,setUpdateNotice]=useState<UpdateNotice|null>(null);
 const nextAutomaticCheck=useRef(0);
 useEffect(()=>{
  rememberPreference("mano.update.auto",String(autoUpdates));
  if(!autoUpdates)setUpdateNotice(null);
 },[autoUpdates]);
 useEffect(()=>{
  if(!autoUpdates||splash||tour!==null||updates||settings||about)return;
  const invoke=(window as Window&{__TAURI__?:{core?:{invoke?:(command:string,args?:Record<string,unknown>)=>Promise<unknown>}}}).__TAURI__?.core?.invoke;
  return startUpdateNotifications({
   enabled:autoUpdates,invoke,schedule:(fn,delay)=>window.setTimeout(()=>void fn(),delay),cancel:id=>window.clearTimeout(id),
   readLast:channel=>readPreference("mano.update.notified."+channel),
   writeLast:(channel,version)=>{writePreference("mano.update.notified."+channel,version);},
   onAvailable:setUpdateNotice,visible:()=>document.visibilityState==="visible",
   readNextCheck:()=>nextAutomaticCheck.current,writeNextCheck:deadline=>{nextAutomaticCheck.current=deadline;}
  });
 },[autoUpdates,splash,tour,updates,settings,about]);
 const editRevision=useRef(0),wireRevision=useRef(0);
 const modalOpener=useRef<HTMLButtonElement|null>(null);
 function openSettings(opener:HTMLButtonElement){modalOpener.current=opener;setSettings(true);}
 function openAbout(opener:HTMLButtonElement){modalOpener.current=opener;setAbout(true);}
 function openTour(opener:HTMLButtonElement){modalOpener.current=opener;setTour(0);}
 const updateTrigger=useRef<HTMLButtonElement>(null),restoreUpdateFocus=useRef(false);
 function openUpdates(){restoreUpdateFocus.current=true;setUpdates(true);}
 const workspaceLocked=splash||tour!==null||settings||updates||about;
 const trackProjectSaveFocus=useNativeSaveFocus(route==="lab"&&!workspaceLocked,projectExporting);
 useLayoutEffect(()=>{
  // The dialog and startup status are siblings of these regions. Leave
  // those overlays reachable and block only the workspace behind them.
  mount.querySelectorAll<HTMLElement>(':scope > [data-workbench="react"] > :is(header, main, footer)').forEach(region=>{
   region.inert=workspaceLocked;
   if(workspaceLocked)region.setAttribute("aria-hidden","true");else region.removeAttribute("aria-hidden");
  });
 },[mount,workspaceLocked]);
 useLayoutEffect(()=>{
  if(workspaceLocked)return;
  // Restore focus only after the workspace behind the dialog is interactive.
  const opener=modalOpener.current;
  modalOpener.current=null;
  if(restoreUpdateFocus.current){restoreUpdateFocus.current=false;updateTrigger.current?.focus();}
  else if(opener?.isConnected)opener.focus();
 },[workspaceLocked]);
 useSourceReviewPromptFocus(keepProject,route==="lab"&&!workspaceLocked&&pendingProject!==null,
  pendingProject?.kind==="file"?pendingProject.review:undefined,pendingProject);
 const seq=useRef(0),canvas=useRef<SVGSVGElement>(null),viewport=useRef<HTMLDivElement>(null);
 const [detailView,setDetailView]=useState(false);
 const drag=useRef<{pointerId:number;id:string;startX:number;startY:number;ox:number;oy:number;x:number;y:number;old:Circuit;revision:number;dragged:boolean;moved:boolean}|null>(null);
 const componentLimitReached=doc.nodes.length>=MAX_CIRCUIT_PARTS;
 const t=words[lang];
 const circuitTitle=(kind:ExampleKind)=>kind==="half"?t.half:kind==="full"?t.full:kind==="blank"?t.blank:kind==="custom"?(lang==="fa"?"مدار واردشده":"Imported circuit"):experiments.find(e=>e.id===kind)![lang];
 const exampleTitle=circuitTitle(example),component=doc.nodes.find(n=>n.id===selected);
 const labelOf=(id:string)=>doc.nodes.find(n=>n.id===id)?.label??id;
 const origin=doc.canvasOrigin??DEFAULT_CIRCUIT_ORIGIN;
 const {width:W,height:H}=doc.canvasExtent??DEFAULT_CIRCUIT_EXTENT;
 const detail=!!doc.canvasExtent&&detailView;
 function revealPart(part:{x:number;y:number},center=false){
  const area=viewport.current;
  if(!area||area.dataset.camera!=="detail")return;
  const x=part.x-origin.x,y=part.y-origin.y;
  if(center||x<area.scrollLeft||x+NW>area.scrollLeft+area.clientWidth)
   area.scrollLeft=x+(NW-area.clientWidth)/2;
  if(center||y<area.scrollTop||y+NH>area.scrollTop+area.clientHeight)
   area.scrollTop=y+(NH-area.clientHeight)/2;
 }
 function switchCamera(next:boolean){
  setDetailView(next);
  if(next&&component)requestAnimationFrame(()=>revealPart(component,true));
 }
 function jumpToPart(id:string){
  const part=doc.nodes.find(node=>node.id===id);
  if(!part)return;
  setSelected(id);revealPart(part,true);
 }
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==="fa"?"rtl":"ltr";rememberPreference("mano.lang",lang);},[lang]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.dataset.reduce=String(reduce);rememberPreference("mano.theme",theme);rememberPreference("mano.reduce",String(reduce));},[theme,reduce]);
 useEffect(()=>{document.documentElement.dataset.motion=String(motion);rememberPreference("mano.motion",String(motion));},[motion]);
 useEffect(()=>{let alive=true;setPending(true);setValues({});setStatus("");evaluate(doc).then(v=>{if(alive){setValues(v);setPending(false);}}).catch(e=>{if(alive){setStatus(problem(e));setPending(false);}});return()=>{alive=false};},[doc,tick]);
 function remember(old:Circuit){setHistory(h=>[...h.slice(-49),{doc:old,example,baseline}]);}
 function invalidateProjectSnapshot(){projectRequest.current++;setPendingProject(null);setProjectState(null);setProjectExportStatus("");}
 function commit(next:Circuit){invalidateProjectSnapshot();editRevision.current++;wireRevision.current++;setReplacement(null);remember(doc);setDoc(next);setStatus("");}
 function load(kind:Exclude<ExampleKind,"custom">){const next=makeExample(kind);commit(next);setDetailView(false);setExample(kind);setBaseline(next);setSelected(null);setSource(null);setHighlightedNet(null);setRoute("lab");}
 function resetCircuit(){commit(structuredClone(baseline));setSelected(null);setSource(null);setHighlightedNet(null);}
 function undo(){const previous=history.at(-1);if(previous){invalidateProjectSnapshot();editRevision.current++;wireRevision.current++;setReplacement(null);setDoc(previous.doc);setExample(previous.example);setBaseline(previous.baseline);setHistory(h=>h.slice(0,-1));setSelected(null);setSource(null);setHighlightedNet(null);}}
 const [gateInputs,setGateInputs]=useState<"2"|"3"|"4">("2");
 const selectedArity=(kind:Kind)=>pins[kind]===2&&gateInputs!=="2"?(gateInputs==="3"?3:4):undefined;
 function add(kind:Kind,x=origin.x+(detail?(viewport.current?.scrollLeft??0)+25:180)+(seq.current%5)*30,
     y=origin.y+(detail?(viewport.current?.scrollTop??0)+25:42)+(seq.current%6)*48,arity?:Part["arity"]){
  if(componentLimitReached)return;
  let id:string;do{id="N"+(++seq.current);}while(doc.nodes.some(n=>n.id===id||(kind==="PROBE"&&n.type==="PROBE"&&n.label===id)));
  const part:Part={id,type:kind,x:origin.x+fit(x-origin.x,W-NW-8),y:origin.y+fit(y-origin.y,H-NH-8),...(kind==="INPUT"?{value:0}:{}),...(arity?{arity}:{})};
  commit({...doc,nodes:[...doc.nodes,part]});setSelected(id);revealPart(part);
 }
 function toggle(id:string){commit({...doc,nodes:doc.nodes.map(n=>n.id===id&&n.type==="INPUT"?{...n,value:n.value===1?0:1}:n)});}
 function applyTruth(inputs:string[],bits:number[]){
  const actual=doc.nodes.filter(n=>n.type==="INPUT").map(n=>n.id);
  if(actual.length!==inputs.length||bits.length!==inputs.length||actual.some((id,i)=>id!==inputs[i])||bits.some(v=>v!==0&&v!==1))return;
  const byInput=new Map(inputs.map((id,i)=>[id,bits[i]]));
  commit({...doc,nodes:doc.nodes.map(n=>n.type==="INPUT"?{...n,value:byInput.get(n.id)!}:n)});
 }
 function remove(){if(!selected)return;commit({...doc,nodes:doc.nodes.filter(n=>n.id!==selected),wires:doc.wires.filter(w=>w.from!==selected&&w.to!==selected)});setSelected(null);setSource(null);}
 async function connect(to:string,pin:number,confirm=false){
  if(!source)return;
  const existing=doc.wires.find(w=>w.to===to&&w.pin===pin);
  if(existing?.from===source){cancelWire();return;}
  if(existing&&!confirm){wireRevision.current++;setReplacement({from:source,to,pin,oldFrom:existing.from});return;}
  if(confirm&&(!replacement||replacement.from!==source||replacement.to!==to||replacement.pin!==pin||replacement.oldFrom!==existing?.from)){setReplacement(null);return;}
  setReplacement(null);
  const request=++wireRevision.current,revision=editRevision.current;
  const next={...doc,wires:[...doc.wires.filter(w=>w.to!==to||w.pin!==pin),{from:source,to,pin}]};
  try{await evaluate(next);if(request!==wireRevision.current||revision!==editRevision.current)return;commit(next);setSource(null);}
  catch(e){if(request===wireRevision.current&&revision===editRevision.current)setStatus(problem(e));}
 }
 function cancelWire(){wireRevision.current++;setSource(null);setReplacement(null);}
 function chooseOutput(id:string){wireRevision.current++;setReplacement(null);setSource(id);}
 function disconnect(index:number){commit({...doc,wires:doc.wires.filter((_,i)=>i!==index)});setSource(null);}
 function activatePin(e:ReactKeyboardEvent<SVGCircleElement>,action:()=>void){if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();action();}}
 function keyPart(e:ReactKeyboardEvent<SVGGElement>,n:Part){
  if(e.target!==e.currentTarget)return;
  if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected(n.id);if(n.type==="INPUT")toggle(n.id);return;}
  const dx=e.key==="ArrowLeft"?-10:e.key==="ArrowRight"?10:0,dy=e.key==="ArrowUp"?-10:e.key==="ArrowDown"?10:0;
  if(!dx&&!dy)return;
  e.preventDefault();setSelected(n.id);
  const x=moveAxis(n.x,dx,origin.x,W-NW),y=moveAxis(n.y,dy,origin.y,H-NH);
  if(x!==n.x||y!==n.y){commit({...doc,nodes:doc.nodes.map(part=>part.id===n.id?{...part,x,y}:part)});revealPart({x,y});}
 }
 function point(clientX:number,clientY:number){const el=canvas.current!;const p=el.createSVGPoint();p.x=clientX;p.y=clientY;return p.matrixTransform(el.getScreenCTM()!.inverse());}
 function start(e:ReactPointerEvent<SVGGElement>,n:Part){if(e.button!==0)return;e.stopPropagation();if(drag.current)return;const p=point(e.clientX,e.clientY);setSelected(n.id);drag.current={pointerId:e.pointerId,id:n.id,startX:p.x,startY:p.y,ox:n.x,oy:n.y,x:n.x,y:n.y,old:doc,revision:editRevision.current,dragged:false,moved:false};canvas.current!.setPointerCapture(e.pointerId);}
 function move(e:ReactPointerEvent<SVGSVGElement>){
  const d=drag.current;if(!d||d.pointerId!==e.pointerId)return;
  // Releasing pending capture need not produce a lostpointercapture event.
  if(!e.currentTarget.hasPointerCapture(e.pointerId)){drag.current=null;return;}
  // A gesture can edit only the circuit revision it started in or produced.
  if(d.revision!==editRevision.current){drag.current=null;return;}
  const p=point(e.clientX,e.clientY),dx=p.x-d.startX,dy=p.y-d.startY;
  if(!d.dragged&&Math.hypot(dx,dy)<4)return;
  d.dragged=true;
  const x=moveAxis(d.ox,dx,origin.x,W-NW),y=moveAxis(d.oy,dy,origin.y,H-NH);
  if(x===d.x&&y===d.y)return;
  d.x=x;d.y=y;
  // A file read or save can start between two frames of the same gesture.
  invalidateProjectSnapshot();
  if(!d.moved){remember(d.old);d.moved=true;setReplacement(null);}
  d.revision=++editRevision.current;wireRevision.current++;
  setDoc(prev=>({...prev,nodes:prev.nodes.map(n=>n.id===d.id?{...n,x,y}:n)}));
 }
 function cancelDrag(e:ReactPointerEvent<SVGSVGElement>){if(drag.current?.pointerId===e.pointerId)drag.current=null;}
 function end(e:ReactPointerEvent<SVGSVGElement>){const d=drag.current;if(!d||d.pointerId!==e.pointerId)return;drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId)&&d.revision===editRevision.current&&!d.dragged){const n=doc.nodes.find(n=>n.id===d.id);if(n?.type==="INPUT")toggle(n.id);}}
 function drop(e:ReactDragEvent<SVGSVGElement>){e.preventDefault();const [kind,count,...extra]=e.dataTransfer.getData("application/x-mano-part").split(":");if(Object.hasOwn(pins,kind)&&extra.length===0){const k=kind as Kind,p=point(e.clientX,e.clientY);if(count!==undefined&&(pins[k]!==2||(count!=="3"&&count!=="4")))return;add(k,p.x-NW/2,p.y-NH/2,count==="3"?3:count==="4"?4:undefined);}}
 function wouldReplaceCircuitEdits(next:Circuit){
  const current=JSON.stringify(doc);
  return current!==JSON.stringify(baseline)&&current!==JSON.stringify(next);
 }
 function requestExample(kind:BuiltInCircuit,trigger?:HTMLElement){
  if(!wouldReplaceCircuitEdits(makeExample(kind))){load(kind);return;}
  invalidateProjectSnapshot();
  const opener=trigger?.closest("details")?.querySelector("summary")??trigger;
  setPendingProject({kind:"example",example:kind,opener,request:projectRequest.current,revision:editRevision.current});
  if(route!=="lab")setRoute("lab");
 }
 function applyProject(next:Circuit){
  commit(next);setDetailView(false);setExample("custom");setBaseline(next);setSelected(null);setHighlightedNet(null);setSource(null);
  setProjectState("loaded");
 }
 function resolveProjectReplacement(confirmed:boolean){
  if(!pendingProject||pendingProject.request!==projectRequest.current||pendingProject.revision!==editRevision.current)return;
  setPendingProject(null);
  if(pendingProject.kind==="example"){
   if(confirmed)load(pendingProject.example);
   const target=pendingProject.opener?.isConnected?pendingProject.opener:labNav.current;
   target?.focus();
  }else{
   if(confirmed)applyProject(pendingProject.doc);
   projectOpen.current?.focus();
  }
 }
 function offerCircuitFile(next:Circuit,name:string,request:number,revision:number,review?:SourceReadReview){
  if(wouldReplaceCircuitEdits(next)){
   setPendingProject({kind:"file",doc:next,name,request,revision,review});setProjectState(null);
   return false;
  }
  applyProject(next);
  return true;
 }
 function resolveArchitectureReplacement(replace:boolean):boolean{
  if(!pendingArchitecture)return false;
  setPendingArchitecture(null);
  if(!replace)return false;
  if(!architectureDraftStillMatches(pendingArchitecture.draftRaw)){
   setHomeProjectStatus("draft-changed");
   return false;
  }
  setRoute("learn");setArchitectureProject(pendingArchitecture.file);
  return true;
 }
 function cancelSavedProjectOpen(){
  if(homeProjectStatus!=="reading")return;
  ++savedProjectRequest.current;
  setHomeProjectStatus("cancelled");
 }
 async function openSavedProject(file:File){
  const request=++savedProjectRequest.current,navigation=navigationRequest.current;
  const isCurrent=()=>request===savedProjectRequest.current&&navigation===navigationRequest.current;
  setPendingArchitecture(null);
  // Keep the last verified read-only project until a new file actually opens.
  if(file.size>circuitProjectFileLimit(file.name)){setHomeProjectStatus("limit");return;}
  setHomeProjectStatus("reading");
  try{
   const bytes=await file.arrayBuffer();
   if(!isCurrent())return;
   const next=readSavedProject(bytes,file.name);
   if(next.kind==="circuit"&&native)await evaluate(next.doc);
   if(!isCurrent())return;
   if(next.kind==="circuit"){
    invalidateProjectSnapshot();
    wireRevision.current++;setReplacement(null);setSource(null);
    setRoute("lab");
    offerCircuitFile(next.doc,file.name,projectRequest.current,editRevision.current);
   }else if(next.kind==="karnaugh"||next.kind==="state-design"||next.kind==="state-run"||next.kind==="databus"||next.kind==="cpu-run"){
    setHomeProjectStatus(null);setLogicPreview({project:next,revision:request});
   }else if(next.kind==="microprogram"){
    setRoute("learn");setMicroProject(next);
   }else if(next.kind==="architecture"){
    const review=reviewArchitectureReplacement(next.project);
    if(review.kind==="confirm"){
     setHomeProjectStatus(null);
     setPendingArchitecture({file:next,draftRaw:review.raw});
    }else if(review.kind==="unavailable"){
     setHomeProjectStatus("draft-unavailable");
    }else{setRoute("learn");setArchitectureProject(next);}
   }else if(next.kind==="cpu-dma"){
    setRoute("learn");setCpuDmaProject(next);
   }else{
    setRoute("rtl");
    setSourceProject(next);
   }
  }catch(e){
   if(!isCurrent())return;
   const code=e instanceof Error?e.message:"";
   setHomeProjectStatus(code==="PROJECT_LIMIT"||code==="SOURCE_FILE_LIMIT"?"limit":code==="PROJECT_LEGACY_UNSUPPORTED"?"unsupported":"invalid");
  }
 }
 function cancelProjectRead(){
  if(projectState!=="reading")return;
  projectRequest.current++;
  setProjectState("cancelled");
  projectOpen.current?.focus();
 }
 async function importProject(file:File|undefined){
  if(!file)return;
  const request=++projectRequest.current,revision=editRevision.current,navigation=navigationRequest.current;
  const readStartFocus=projectOpen.current?.ownerDocument.activeElement;
  wireRevision.current++;setReplacement(null);setSource(null);setPendingProject(null);
  if(file.size>circuitProjectFileLimit(file.name)){setProjectState("limit");return;}
  setProjectState("reading");
  try{
   const bytes=await file.arrayBuffer();
   if(request!==projectRequest.current||revision!==editRevision.current)return;
   const next=readCircuitProjectFile(bytes,file.name);
   await evaluate(next);
   if(request!==projectRequest.current||revision!==editRevision.current)return;
   const review=navigationRequest.current===navigation?
    {ownership:captureProjectReviewFocus(projectOpen.current,projectCancelRead.current,readStartFocus)}:undefined;
   const applied=offerCircuitFile(next,file.name,request,revision,review);
   // Completing a file import must not undo newer deliberate navigation.
   if(applied&&navigationRequest.current===navigation)setRoute("lab");
  }catch(e){
   if(request!==projectRequest.current||revision!==editRevision.current)return;
   switch(e instanceof Error?e.message:""){
    case "PROJECT_LIMIT":case "SOURCE_FILE_LIMIT":setProjectState("limit");break;
    case "PROJECT_LEGACY_UNSUPPORTED":setProjectState("legacy");break;
    case "PROJECT_LEGACY_RTL":setProjectState("rtl");break;
    case "PROJECT_LEGACY_ASM":setProjectState("asm");break;
    default:setProjectState("error");
   }
  }
 }
 async function exportProject(button:HTMLButtonElement){
  if(projectExporting)return;
  const savedRevision=editRevision.current;
  const settleFocus=native?trackProjectSaveFocus(button):null;
  setProjectExporting(true);setProjectExportStatus(lang==="fa"?"در حال ذخیره…":"Saving project…");
  try{
   const content=writeProject(doc);
   if(native){
    const saved=await saveExportFile(content,"circuit.mano","mano");
    if(editRevision.current===savedRevision)setProjectExportStatus(saved?(lang==="fa"?"ذخیره شد: ":"Saved: ")+saved:(lang==="fa"?"ذخیره لغو شد":"Save cancelled"));
   }else{
    const url=URL.createObjectURL(new Blob([content],{type:"application/json;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="circuit.mano";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setProjectExportStatus(lang==="fa"?"دانلود پروژه آغاز شد":"Browser project download started");
   }
  }catch(e){
   if(editRevision.current===savedRevision)setProjectExportStatus((lang==="fa"?"خطای ذخیره پروژه: ":"Project save failed: ")+(e instanceof Error?e.message:String(e)));
  }finally{settleFocus?.();setProjectExporting(false);}
 }
 function finishTour(){rememberPreference("mano.tour","done");setTour(null);}
 const signal=(id:string|undefined)=>id===undefined?null:values[id]??null;
 const color=(id:string)=>signal(id)===1?"var(--high)":signal(id)===0?"var(--low)":"var(--unknown)";
 const activeNet=highlightedNet&&doc.wires.some(w=>w.from===highlightedNet)?highlightedNet:null;
 const inputDrivers=new Map(doc.wires.map(w=>[JSON.stringify([w.to,w.pin]),w.from]));
 const driver=(id:string,pin:number)=>inputDrivers.get(JSON.stringify([id,pin]));
 const projectMessage={reading:t.projectBusy,error:t.projectError,limit:t.projectLimit,legacy:t.projectLegacy,rtl:t.projectRtl,asm:t.projectAsm,loaded:t.projectReady,cancelled:lang==="fa"?"باز کردن پروژه لغو شد؛ مدار تغییری نکرد.":"Import cancelled; the circuit is unchanged."};
 const byId=new Map(doc.nodes.map(n=>[n.id,n]));
 const circuitSvg=route==="lab"?<svg ref={canvas} style={detail?{width:W,height:H}:undefined} aria-label={t.canvas} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();cancelWire();}}} viewBox={[origin.x,origin.y,W,H].join(" ")} onPointerMove={move} onPointerUp={end} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag} onDragOver={e=>e.preventDefault()} onDrop={drop} onPointerDown={()=>{if(!drag.current)setSelected(null);}}>
 <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="var(--grid)"/></pattern></defs><rect x={origin.x} y={origin.y} width={W} height={H} fill="url(#grid)"/>
 {doc.wires.map((w,i)=>{const a=byId.get(w.from),b=byId.get(w.to);return a&&b?<path className={"wire"+(activeNet?(activeNet===w.from?" tracedWire":" dimmedWire"):"")} key={i} data-wire-source={w.from} data-wire-target={w.to} data-wire-pin={w.pin} data-signal={signal(w.from)??"?"} d={wirePath(out(a),input(b,w.pin))} stroke={color(a.id)} strokeDasharray={signal(w.from)===null?"5 4":undefined}/>:null;})}
 {doc.nodes.map(n=><g key={n.id} data-node={n.id} className="part" tabIndex={0} role="group" aria-label={partName(n)+" · "+n.type} onFocus={e=>{if(e.target===e.currentTarget)setSelected(n.id);}} onKeyDown={e=>keyPart(e,n)} transform={"translate("+n.x+" "+n.y+")"} onPointerDown={e=>start(e,n)}><GateGraphic kind={n.type} arity={n.arity} selected={selected===n.id}/><text x="50" y={n.type==="INPUT"||n.type==="PROBE"?21:-2} textAnchor="middle">{n.type==="INPUT"||n.type==="PROBE"?partName(n):n.type+" · "+partName(n)}</text><text className="nodeValue" x={n.type==="NOT"?38:50} y={n.type==="INPUT"||n.type==="PROBE"?43:34} textAnchor="middle" style={{fill:color(n.id)}}>{values[n.id]??"?"}</text>{Array.from({length:pinCount(n)},(_,i)=><circle key={i} data-in={n.id} data-pin={i} className="pin" tabIndex={0} role="button" aria-label={partName(n)+" · "+t.inputPin+" "+(i+1)} onKeyDown={e=>activatePin(e,()=>{void connect(n.id,i)})} cx={0} cy={pinOffset(pinCount(n),i)} r={n.arity?5.3:7} onPointerDown={e=>{e.stopPropagation();void connect(n.id,i)}}/>)}{n.type!=="PROBE"&&<circle data-out={n.id} className={"pin "+(source===n.id?"source":"")} tabIndex={0} role="button" aria-label={partName(n)+" · "+t.outputPin} aria-pressed={source===n.id} onKeyDown={e=>activatePin(e,()=>chooseOutput(n.id))} cx={NW} cy={NH/2} r="7" style={{fill:color(n.id)}} onPointerDown={e=>{e.stopPropagation();chooseOutput(n.id)}}/>}</g>)}</svg>:null;
 return <div className="shell" data-workbench="react">
 <header className="glass header"><div className="identity"><div className="logo brandLogo"><BrandMark size={37}/></div><div><strong>{t.brand}</strong><small>{lang==="fa"?"محیط مهندسی معماری کامپیوتر":"ENGINEERING WORKBENCH"}</small></div></div><nav className="menu" aria-label={lang==="fa"?"منوی اصلی":"Main menu"}><details><summary>{t.file}<ChevronDown size={13}/></summary><div className="fileMenu" onClick={e=>{if((e.target as HTMLElement).closest("button"))e.currentTarget.closest("details")?.removeAttribute("open");}}><button onClick={event=>requestExample("blank",event.currentTarget)}>{t.blank}</button><button onClick={event=>requestExample("half",event.currentTarget)}>{t.half}</button><button onClick={event=>requestExample("full",event.currentTarget)}>{t.full}</button>{experiments.map(e=><button key={e.id} onClick={event=>requestExample(e.id,event.currentTarget)}>{e[lang]}</button>)}</div></details><button data-testid="nav-home" aria-current={route==="home"?"page":undefined} onClick={()=>setRoute("home")}><Home size={15}/>{lang==="fa"?"خانه":"Home"}</button><button data-testid="nav-rtl" aria-current={route==="rtl"?"page":undefined} onClick={()=>setRoute("rtl")}>RTL / ASM</button><button data-testid="nav-cpu" aria-current={route==="cpu"?"page":undefined} onClick={()=>setRoute("cpu")}>{lang==="fa"?"پردازنده":"Computer"}</button><button data-testid="nav-sequential" aria-current={route==="sequential"?"page":undefined} onClick={()=>setRoute("sequential")}>{lang==="fa"?"ترتیبی":"Sequential"}</button><button data-testid="nav-lab" ref={labNav} aria-current={route==="lab"?"page":undefined} onClick={()=>setRoute("lab")}>{t.lab}</button><button data-testid="nav-learn" aria-current={route==="learn"?"page":undefined} onClick={()=>setRoute("learn")}>{t.learn}</button><button data-testid="nav-help" onClick={e=>openTour(e.currentTarget)}>{t.help}</button><button data-testid="nav-about" onClick={e=>openAbout(e.currentTarget)}>{lang==="fa"?"درباره":"About"}</button></nav><div className="headerEnd"><button className="icon" aria-label={lang==="fa"?"تغییر تم":"Toggle theme"} title={lang==="fa"?"تغییر تم":"Toggle theme"} data-testid="theme-toggle" onClick={()=>setTheme(v=>v==="dark"?"light":"dark")}>{theme==="dark"?<Sun size={18}/>:<Moon size={18}/>}</button><button className="icon" aria-label={lang==="fa"?"به‌روزرسانی‌ها":"Updates"} title={lang==="fa"?"به‌روزرسانی‌ها":"Updates"} ref={updateTrigger} onClick={openUpdates}><RefreshCw size={17}/></button><button className="icon" aria-label={t.guide} onClick={e=>openTour(e.currentTarget)}><HelpCircle size={19}/></button><button className="icon" aria-label={t.settings} onClick={e=>openSettings(e.currentTarget)}><Settings size={19}/></button></div></header>
 <main className="layout"><aside className="glass rail" aria-label={lang==="fa"?"محیط‌های کار":"Activities"}><button className={"railButton "+(route==="home"?"active":"")} aria-current={route==="home"?"page":undefined} title={lang==="fa"?"خانه":"Home"} aria-label={lang==="fa"?"خانه":"Home"} onClick={()=>setRoute("home")}><Home size={21}/></button><button className={"railButton "+(route==="lab"?"active":"")} title={t.lab} aria-label={t.lab} onClick={()=>setRoute("lab")}><CircuitBoard size={23}/></button><button className={"railButton "+(route==="learn"?"active":"")} title={t.learn} aria-label={t.learn} onClick={()=>setRoute("learn")}><BookOpen size={23}/></button><button className={"railButton "+(route==="rtl"?"active":"")} title="RTL / ASM" aria-label="RTL / ASM" onClick={()=>setRoute("rtl")}><FileText size={21}/></button><button className={"railButton "+(route==="cpu"?"active":"")} title={lang==="fa"?"پردازنده":"Computer"} aria-label={lang==="fa"?"پردازنده":"Computer"} onClick={()=>setRoute("cpu")}><Cpu size={21}/></button><button className={"railButton "+(route==="sequential"?"active":"")} title={lang==="fa"?"مدار ترتیبی":"Sequential lab"} aria-label={lang==="fa"?"مدار ترتیبی":"Sequential lab"} onClick={()=>setRoute("sequential")}><Activity size={21}/></button><div className="grow"/><button className="railButton" aria-label={t.settings} onClick={e=>openSettings(e.currentTarget)}><Settings size={21}/></button></aside>
 {route==="home"?<HomePanel lang={lang} native={native} onNavigate={setRoute} onOpenProject={openSavedProject} onCancelProjectOpen={cancelSavedProjectOpen} projectStatus={homeProjectStatus} logicPreview={logicPreview?.project??null} previewRevision={logicPreview?.revision??0} onCloseLogicPreview={closeSavedPreview} architectureReplacement={pendingArchitecture?.file.name??null} onResolveArchitectureReplacement={resolveArchitectureReplacement} onArchitecture={()=>{setRoute("learn");setArchitectureJump(1);}}/>:route==="lab"?<><aside className="glass library"><span className="eyebrow">{t.tools}</span><h2>{t.library}</h2><div className="librarySearch"><Search size={15}/><input aria-label={t.search} placeholder={t.search} value={filter} onChange={e=>setFilter(e.target.value)}/></div><label className="gateArity"><span>{t.arity}</span><select data-testid="gate-arity" value={gateInputs} onChange={e=>{const n=e.target.value;if(n==="2"||n==="3"||n==="4")setGateInputs(n);}}><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label><div className="components">{(Object.keys(pins) as Kind[]).filter(k=>k.toLowerCase().includes(filter.toLowerCase())).map(k=><button key={k} disabled={componentLimitReached} draggable={!componentLimitReached} onDragStart={e=>{if(componentLimitReached){e.preventDefault();return;}e.dataTransfer.setData("application/x-mano-part",selectedArity(k)?k+":"+selectedArity(k):k);e.dataTransfer.effectAllowed="copy";}} onClick={()=>add(k,undefined,undefined,selectedArity(k))} aria-label={t.add+" "+k}><svg className="gateGlyph" viewBox="0 0 100 56" aria-hidden="true"><GateGraphic kind={k} arity={selectedArity(k)} selected={false}/></svg><strong>{k}</strong><Plus size={14}/></button>)}</div>{componentLimitReached&&<p className="hint" role="status" data-testid="component-limit">{lang==="fa"?`مدار به سقف ${MAX_CIRCUIT_PARTS.toLocaleString("fa-IR")} قطعه رسیده است. برای افزودن قطعهٔ جدید، یکی را حذف کنید.`:`Circuit limit reached (${MAX_CIRCUIT_PARTS} components). Remove a component before adding another.`}</p>}<details className="libraryHelp"><summary>{lang==="fa"?"راهنمای کار با مدار":"Editing shortcuts"}</summary><p>{t.hint}</p><p>{t.keyboard}</p></details><div className="projectActions"><button data-testid="project-open" ref={projectOpen} aria-describedby={projectState?"project-read-status":undefined} onClick={()=>projectFile.current?.click()}><FolderOpen size={15}/>{t.openProject}</button><input data-testid="project-file" ref={projectFile} type="file" accept=".mano,.datmano,.json,application/json" hidden onChange={e=>{void importProject(e.target.files?.[0]);e.target.value="";}}/><button data-testid="project-export" disabled={projectState==="reading"||projectExporting} onClick={event=>void exportProject(event.currentTarget)}><Download size={15}/>{projectExporting?(lang==="fa"?"در حال ذخیره…":"Saving…"):t.saveProject}</button>{pendingProject&&<div className="rtlReplacePrompt projectReplacePrompt" role="group" data-testid="project-replace-prompt"
 aria-label={lang==="fa"?"جایگزینی مدار ویرایش‌شده":"Replace edited circuit"} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();resolveProjectReplacement(false);}
 }}>
 <p>{pendingProject.kind==="file"
  ?(lang==="fa"?"مدار فعلی ویرایش شده است. آن را با این فایل جایگزین می‌کنید؟":"Replace the edited circuit with this file?")
  :pendingProject.example==="blank"
   ?(lang==="fa"?"مدار فعلی ویرایش شده است. با یک مدار خالی شروع می‌کنید؟":"Start a blank circuit and replace the edited one?")
   :(lang==="fa"?"مدار فعلی ویرایش شده است. آن را با این مثال جایگزین می‌کنید؟":"Replace the edited circuit with this example?")}
  {pendingProject.kind==="file"?<> <bdi>{pendingProject.name}</bdi></>:pendingProject.example!=="blank"&&<> <bdi>{circuitTitle(pendingProject.example)}</bdi></>}</p>
 <button ref={keepProject} data-testid="project-replace-keep" onClick={()=>resolveProjectReplacement(false)}>{lang==="fa"?"حفظ مدار":"Keep circuit"}</button>
 <button className="primary" data-testid="project-replace-confirm" onClick={()=>resolveProjectReplacement(true)}>{pendingProject.kind==="example"&&pendingProject.example==="blank"?t.blank:(lang==="fa"?"جایگزینی مدار":"Replace circuit")}</button>
 </div>}{projectExportStatus&&<p data-testid="project-export-status" role="status">{projectExportStatus}</p>}{projectState&&<p id="project-read-status" data-testid="project-status" role={projectState==="reading"||projectState==="loaded"||projectState==="cancelled"?"status":"alert"}>{projectMessage[projectState]}</p>}
 {projectState==="reading"&&<button ref={trackProjectReadCancel} type="button" className="secondary" data-testid="project-cancel-import" onClick={cancelProjectRead} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();cancelProjectRead();}}}>{lang==="fa"?"لغو باز کردن پروژه":"Cancel import"}</button>}<button className="secondary" data-testid="project-new" onClick={event=>requestExample("blank",event.currentTarget)}><Plus size={16}/>{t.blank}</button></div></aside>
 <section className="center"><div className="glass tabs"><button className={example==="half"?"tab selected":"tab"} onClick={event=>requestExample("half",event.currentTarget)}>{t.half}</button><button className={example==="full"?"tab selected":"tab"} onClick={event=>requestExample("full",event.currentTarget)}>{t.full}</button><label className="experimentPicker"><span className="hint">{lang==="fa"?"آزمایش‌های بیشتر":"More experiments"}</span><select data-testid="circuit-experiment" value={example==="mux"||example==="decoder"?example:""} onChange={e=>{if(e.target.value==="mux"||e.target.value==="decoder")requestExample(e.target.value,e.currentTarget);}}><option value="" disabled>{lang==="fa"?"انتخاب آزمایش":"Choose experiment"}</option>{experiments.map(e=><option key={e.id} value={e.id}>{e[lang]}</option>)}</select></label><div className="grow"/><span className="chip">{native?"RUST":"BROWSER"}</span></div><div className="glass toolbar"><div><span className="eyebrow">{t.logic}</span><h1>{exampleTitle}</h1></div><div className="grow"/><button className="icon" aria-label={t.undo} disabled={!history.length} onClick={undo}><Undo2 size={19}/></button><button className="icon" aria-label={t.reset} onClick={resetCircuit}><RotateCcw size={19}/></button><button className="primary" onClick={()=>rerun(i=>i+1)}><Play size={17} fill="currentColor"/>{t.run}</button>{doc.canvasExtent&&<div className="circuitViewTools" role="group" aria-label={lang==="fa"?"نمای مدار":"Circuit view"}>
   <button type="button" data-testid="circuit-view-overview" aria-pressed={!detail} onClick={()=>switchCamera(false)}>{lang==="fa"?"نمای کلی":"Overview"}</button>
   <button type="button" data-testid="circuit-view-detail" aria-pressed={detail} onClick={()=>switchCamera(true)}>{lang==="fa"?"نمای نزدیک":"Detail view"}</button>
   <select data-testid="circuit-view-jump" aria-label={lang==="fa"?"رفتن به قطعه":"Find component"} value={selected??""} onChange={e=>jumpToPart(e.target.value)}>
    <option value="" disabled>{lang==="fa"?"رفتن به قطعه":"Find component"}</option>
    {doc.nodes.map(part=><option key={part.id} value={part.id}>{partName(part)} · {part.type}</option>)}
   </select>
 </div>}{activeNet&&<button data-testid="clear-net-trace" onClick={()=>setHighlightedNet(null)}>{t.clearTrace} · <span dir="ltr">{activeNet}</span></button>}</div>
 <LabDraftRecoveryNotice lab="circuit" lang={lang} unavailable={circuitRecovery.problem==="unavailable"} protectedCopy={circuitRecovery.problem==="unreadable"?circuitRecovery.prepareReplacement:undefined} active={route==="lab"&&!workspaceLocked&&!pendingProject} onReplaced={()=>projectOpen.current?.focus()}/>
 <div className="canvasWrap">{doc.canvasExtent?<div ref={viewport} className="circuitViewport" data-camera={detail?"detail":"overview"}
   tabIndex={detail?0:undefined} aria-label={lang==="fa"?"نمای قابل پیمایش مدار":"Scrollable circuit view"}>{circuitSvg}</div>:circuitSvg}<div className="canvasHud" aria-hidden="true"><span>{doc.nodes.length} {lang==="fa"?"قطعه":"parts"}</span><span>{doc.wires.length} {lang==="fa"?"سیم":"wires"}</span></div><div className="canvasLegend" aria-hidden="true"><span><i/>0</span><span><i className="high"/>1</span><span><i className="unknown"/>?</span></div>{replacement?<div className="wireReplacement" role="group" aria-label={t.replacePrompt} onKeyDown={e=>{if(e.key==="Escape")cancelWire();}}><p>{t.replacePrompt}</p><small dir="ltr">{replacement.oldFrom} → {labelOf(replacement.to)}:{replacement.pin+1} ⟶ {replacement.from} → {labelOf(replacement.to)}:{replacement.pin+1}</small><div><button data-testid="keep-wire" onClick={cancelWire}>{t.keepWire}</button><button className="primary" data-testid="replace-wire" onClick={()=>void connect(replacement.to,replacement.pin,true)}>{t.replaceWire}</button></div></div>:source&&<button className="cancelWire" onClick={cancelWire}>{t.cancelWire} · {source}</button>}</div>
 <div className="glass results"><div className="resultsHead"><h2>{t.results}</h2><span role="status" className={status?"error":"state"}>{status|| (pending?t.pending:t.ready)}</span></div><div className="outputs" data-testid="outputs" data-engine={pending?"pending":status?"error":native?"rust":"browser"}>{doc.nodes.filter(n=>n.type==="PROBE").length?doc.nodes.filter(n=>n.type==="PROBE").map(n=><div key={n.id} className="output"><span>{partName(n)}</span><strong data-probe={n.id} style={{color:color(n.id)}}>{values[n.id]??"?"}</strong></div>):<span>{t.empty}</span>}</div><TruthPanel lang={lang} doc={doc} onApply={applyTruth}/></div></section>
 <aside className="glass inspector"><span className="eyebrow">{t.view}</span><h2>{t.inspector}</h2>{component?<><div className="selectedCard"><strong>{partName(component)}</strong><span>{component.type}</span><b style={{color:color(component.id)}}>{values[component.id]??"?"}</b></div>{component.type==="INPUT"&&<button onClick={()=>toggle(component.id)}>0 ↔ 1</button>}<div className="signalList"><h3>{t.signals}</h3>{Array.from({length:pinCount(component)},(_,i)=>{const from=driver(component.id,i);return <div className="signalRow" key={i} data-inspect-pin={i} data-signal={signal(from)??"?"}><span>{t.inputPin} {i+1}<small dir="auto">{from??t.unconnected}</small></span><b dir="ltr">{signal(from)??"?"}</b></div>})}{component.type!=="PROBE"&&<div className="signalRow" data-inspect-output data-signal={signal(component.id)??"?"}><span>{t.outputPin}</span><b dir="ltr">{signal(component.id)??"?"}</b></div>}</div><div className="connectionList"><h3>{t.connections}</h3>{doc.wires.map((w,i)=>w.from===component.id||w.to===component.id?<div className="connectionRow" key={i}><button className="netTrace" aria-pressed={activeNet===w.from} onClick={()=>setHighlightedNet(activeNet===w.from?null:w.from)} aria-label={t.trace+" "+w.from}><span dir="ltr">{w.from} → {labelOf(w.to)}:{w.pin+1}</span><b dir="ltr">{signal(w.from)??"?"}</b></button><button onClick={()=>disconnect(i)} aria-label={t.disconnect+" "+w.from+" → "+labelOf(w.to)+" "+(w.pin+1)}><Trash2 size={14}/></button></div>:null)}</div><button onClick={remove} className="secondary"><Trash2 size={16}/>{t.remove}</button></>:<div className="inspectorEmpty"><MousePointer2 size={26}/><p>{t.selected}</p><p>{lang==="fa"?"برای بررسی پایه‌ها و اتصالات روی یک قطعه کلیک کنید.":"Select a part to inspect its pins and connections."}</p></div>}<div className="grow"/><div className="inspectMeta"><div><span>{lang==="fa"?"قطعات":"Components"}</span><strong>{doc.nodes.length}</strong></div><div><span>{lang==="fa"?"اتصالات":"Connections"}</span><strong>{doc.wires.length}</strong></div></div></aside></>:route==="learn"?<section className="glass lesson"><span className="eyebrow">{lang==="fa"?"آکادمی یادگیری":"LEARNING ACADEMY"}</span><h1 className="brandColorMotion">{lang==="fa"?"آموزش مانو و راهنمای برنامه":"Learn Mano and the workbench"}</h1><div className="academyIntro"><p>{lang==="fa"?"درس‌های تعاملی، آزمایشگاه‌های واقعی و تمرین‌های مرحله‌ای را از مسیر زیر انتخاب کنید.":"Choose an interactive lesson, a live laboratory or step-by-step practice below."}</p><button className="primary" onClick={()=>setRoute("lab")}>{t.openLab}<ChevronRight size={18}/></button></div><LearnIndex lang={lang} microProject={microProject??undefined} cpuDmaProject={cpuDmaProject??undefined} architectureProject={architectureProject?.project} architectureJump={architectureJump} onRtl={()=>setRoute("rtl")} onCpu={()=>setRoute("cpu")} onPolling={target=>{setRoute("cpu");setPollingTarget(target);}} onExperiment={requestExample} onSequential={()=>setRoute("sequential")}/></section>:null}<RtlPanel lang={lang} active={route==="rtl"} theme={theme} onSendAssembly={sendAssemblyToComputer} sourceProject={sourceProject} onConsumeSourceProject={setSourceProject}/><CpuPanel lang={lang} active={route==="cpu"} assemblyHandoff={assemblyHandoff} onConsumeAssembly={setAssemblyHandoff} pollingTarget={pollingTarget} onConsumePolling={setPollingTarget}/><SequentialPanel lang={lang} active={route==="sequential"}/></main>
 <footer className="glass footer"><span><span className="dot"/> {t.scope}</span><span>{lang.toUpperCase()} · {native?"Native Rust IPC":"Browser model"}</span></footer>
 {updateNotice&&!updates&&!settings&&!about&&!workspaceLocked&&<aside className="glass updateNotification" role="status"><div><strong>{lang==="fa"?"نسخه جدید در دسترس است":"A new version is available"}</strong><span dir="ltr">{updateNotice.version}</span></div><button className="primary" onClick={()=>{setUpdateNotice(null);openUpdates();}}>{lang==="fa"?"مرکز به‌روزرسانی":"Open Update Center"}</button><button className="icon" aria-label={lang==="fa"?"بستن اعلان":"Dismiss update notification"} onClick={()=>setUpdateNotice(null)}>×</button></aside>}
 {about&&<AboutPanel lang={lang} onClose={()=>setAbout(false)}/>} {updates&&<UpdateCenter lang={lang} onClose={()=>setUpdates(false)}/>}
 {settings&&<div className="overlay"><section className="glass dialog" role="dialog" aria-modal="true" aria-label={t.settings} onKeyDown={e=>dialogKeyboard(e,()=>setSettings(false))}><h2>{t.settings}</h2>{volatilePreferences&&<p role="status" className="hint">{lang==="fa"?"تنظیمات ممکن است فقط تا زمانی که این صفحه باز است باقی بمانند.":"Storage is unavailable. Changes may last only until you reload or close this page."}</p>}<h3>{t.choose}</h3><div className="choices"><button onClick={()=>setLang("en")}>English {lang==="en"&&<Check size={16}/>}</button><button onClick={()=>setLang("fa")}>فارسی {lang==="fa"&&<Check size={16}/>}</button></div><h3>{t.appearance}</h3><div className="choices"><button aria-pressed={theme==="light"} onClick={()=>setTheme("light")}><Sun size={18}/>{t.light}</button><button aria-pressed={theme==="dark"} onClick={()=>setTheme("dark")}><Moon size={18}/>{t.dark}</button></div><label className="check"><input data-testid="reduce-toggle" type="checkbox" checked={reduce} onChange={e=>setReduce(e.target.checked)}/>{t.reduce}</label><label className="check"><input data-testid="motion-toggle" type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)}/>{lang==="fa"?"انیمیشن‌های نرم رابط":"Interface animations"}</label><label className="check"><input data-testid="automatic-update-toggle" type="checkbox" checked={autoUpdates} onChange={e=>setAutoUpdates(e.target.checked)}/>{lang==="fa"?"بررسی خودکار نسخه جدید":"Automatically check for updates"}</label><p className="updatePreferenceHint">{lang==="fa"?"فقط در نسخهٔ نصب‌شده و تأییدشده فعال می‌شود. نصب همیشه با اجازهٔ شماست.":"Only active in a qualified installed build. Installation always requires confirmation."}</p><button autoFocus className="primary" onClick={()=>setSettings(false)}>{t.finish}</button></section></div>}
 {splash&&<div className="startupSplash" data-testid="startup-splash" role="status" aria-label={lang==="fa"?"آماده‌سازی مانو استودیو":"Preparing Mano Studio"}><div className="startupCard"><div className="startupMark brandLogo"><BrandMark size={88}/></div><h1>{lang==="fa"?"مانو استودیو":"Mano Studio"}</h1><p>{lang==="fa"?"محیط مهندسی و یادگیری معماری کامپیوتر":"Computer architecture engineering & learning"}</p><div className="startupTrack" aria-hidden="true"><div/></div><span className="hint">{lang==="fa"?"آماده‌سازی محیط کار…":"Preparing the workbench…"}</span></div></div>}
 {tour!==null&&!splash&&<div className="overlay"><section className="glass dialog" role="dialog" aria-modal="true" aria-label={t.guide} onKeyDown={e=>dialogKeyboard(e,finishTour)}><div className="logo big brandLogo"><BrandMark size={58}/></div><span className="eyebrow">MANO STUDIO · {tour+1}/4</span><h1>{tourPages[lang][tour][0]}</h1><p>{tourPages[lang][tour][1]}</p>{tour===0&&<><div className="choices"><button onClick={()=>setLang("en")}>English {lang==="en"&&<Check size={16}/>}</button><button onClick={()=>setLang("fa")}>فارسی {lang==="fa"&&<Check size={16}/>}</button></div><p className="credit">{t.credit}</p></>}<div className="tourActions"><button data-testid="startup-tour-skip" onClick={finishTour}>{t.skip}</button><div className="grow"/><button disabled={tour===0} onClick={()=>setTour(tour-1)}>{t.back}</button><button data-testid="tour-next" autoFocus className="primary" onClick={()=>tour===3?finishTour():setTour(tour+1)}>{tour===3?t.finish:t.next}</button></div></section></div>}
 </div>
}
const mount=document.getElementById("root")!;
createRoot(mount).render(<Workbench mount={mount}/>);
