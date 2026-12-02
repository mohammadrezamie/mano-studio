import {useState} from "react";
import {ArrowRightLeft,BookOpen,CircuitBoard,Cpu,Activity,Search,ArrowUpRight,GraduationCap} from "lucide-react";
export type Workspace="home"|"rtl"|"cpu"|"lab"|"sequential"|"learn";
const items=[
 {id:"rtl",icon:ArrowRightLeft,kind:"translate",en:"RTL ↔ Assembly",fa:"تبدیل RTL و اسمبلی",enBody:"Translate in either direction, use the symbol keyboard, import and export text.",faBody:"تبدیل دوطرفه، صفحه‌کلید نمادها، ورود و خروج فایل متنی.",tags:"ADD LDA STA T4 RTL ASM assembly ریزعملیات"},
 {id:"cpu",icon:Cpu,kind:"simulate",en:"Basic Computer",fa:"شبیه‌ساز کامپیوتر پایه",enBody:"Trace fetch, decode, execution, registers and memory clock by clock.",faBody:"واکشی، رمزگشایی، اجرا، ثبات‌ها و حافظه را چرخه‌به‌چرخه ببینید.",tags:"PC AC DR IR AR SC fetch memory حافظه پردازنده"},
 {id:"lab",icon:CircuitBoard,kind:"lab",en:"Digital logic lab",fa:"آزمایشگاه منطق دیجیتال",enBody:"Build gates and circuits, explore adders, multiplexer and decoder.",faBody:"ساخت مدار، گیت‌ها، جمع‌کننده، مالتی‌پلکسر و رمزگشا.",tags:"AND OR XOR gate truth mux decoder گیت جدول درستی"},
 {id:"sequential",icon:Activity,kind:"lab",en:"Sequential lab",fa:"آزمایشگاه ترتیبی",enBody:"Explore flip-flops, registers, counters and timing waveforms.",faBody:"فلیپ‌فلاپ، ثبات، شمارنده و نمودار زمانی را بررسی کنید.",tags:"D JK SR T CLK Q flip flop counter clock شمارنده"},
 {id:"learn",icon:BookOpen,kind:"learn",en:"Learning academy",fa:"آکادمی یادگیری",enBody:"App guide, thirteen chapter introductions and interactive practice.",faBody:"راهنمای برنامه، درسنامه مقدماتی ۱۳ فصل و تمرین تعاملی.",tags:"Mano book chapter course help practice آموزش کتاب مانو"},
] as const;
export function HomePanel({lang,onNavigate,native}:{lang:"en"|"fa";onNavigate:(r:Workspace)=>void;native:boolean}){
 const fa=lang==="fa",[query,setQuery]=useState("");
 const q=query.trim().toLocaleLowerCase();
 const found=items.filter(x=>[x.en,x.fa,x.enBody,x.faBody,x.tags].join(" ").toLocaleLowerCase().includes(q));
 return <section className="glass homePanel" data-testid="home-panel" aria-label={fa?"خانه":"Home"}>
 <div className="homeHero"><div><span className="eyebrow">{fa?"محیط یادگیری و مهندسی":"LEARN · BUILD · EXPERIMENT"}</span><h1 className="brandColorMotion" data-testid="home-motion-title">{fa?"معماری کامپیوتر را تجربه کنید":"Make computer architecture tangible"}</h1><p>{fa?"از نخستین گیت تا اجرای دستور؛ ابزار موردنیاز خود را انتخاب کنید.":"From your first logic gate to instruction execution. Choose a workspace to begin."}</p><div className="homeHeroActions"><button className="primary" data-testid="home-start-rtl" onClick={()=>onNavigate("rtl")}><ArrowRightLeft size={18}/>{fa?"شروع تبدیل":"Start translating"}</button><button onClick={()=>onNavigate("learn")}><GraduationCap size={18}/>{fa?"شروع یادگیری":"Start learning"}</button></div></div><div className="homeDiagram" aria-hidden="true"><div>MEMORY</div><span>↕</span><div>12-bit address · 16-bit data</div><span>↕</span><div className="homeRegisters"><b>AC</b><b>DR</b><b>IR</b></div></div></div>
 <div className="homeSectionHead"><div><h2>{fa?"محیط‌های کار":"Workspaces"}</h2><p className="hint">{fa?"پنج محیط در یک برنامه":"Five workspaces, one application"}</p></div><label className="homeSearch"><Search size={17}/><input data-testid="home-search" aria-label={fa?"جستجوی ابزار":"Find a workspace"} placeholder={fa?"جستجوی ابزار یا مفهوم":"Search tools or concepts"} value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
 <div className="homeCards">{found.map(x=><button key={x.id} data-testid={"home-"+x.id} className={"homeTile "+x.kind} onClick={()=>onNavigate(x.id)}><span className="homeTileIcon"><x.icon size={23}/></span><strong>{x[lang]}</strong><span>{fa?x.faBody:x.enBody}</span><span className="homeTileLink">{fa?"باز کردن محیط":"Open workspace"}<ArrowUpRight size={15}/></span></button>)}</div>
 {!found.length&&<p role="status">{fa?"ابزاری پیدا نشد. عبارت دیگری بنویسید.":"No workspace found. Try another term."}</p>}
 <p className="homeStatus"><span className="dot"/>{native?(fa?"موتور محلی Rust · بدون نیاز به اینترنت":"Local Rust engine · offline"):(fa?"پیش‌نمایش مرورگر؛ برخی ابزارها به دسکتاپ نیاز دارند.":"Browser preview; some tools require the desktop app.")}</p>
 </section>;
}
