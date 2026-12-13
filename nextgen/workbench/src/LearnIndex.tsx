import {useEffect} from "react";
import type {SavedCpuDmaProject} from "./project";
import type {ArchitectureProject} from "./architectureProject";
import {CaptureLesson} from "./CaptureLesson";
import {ArchitectureLab} from "./ArchitectureLab";
import {AdditionLesson} from "./AdditionLesson";
import {ArithmeticLab} from "./ArithmeticLab";
import {CacheLab} from "./CacheLab";
import {MemoryLab} from "./MemoryLab";
import {VirtualMemoryLab} from "./VirtualMemoryLab";
import {IoTransferLab} from "./IoTransferLab";
import {IoControlLab} from "./IoControlLab";
import {MultiprocessorLab} from "./MultiprocessorLab";
import {CpuDmaLab} from "./CpuDmaLab";
import {RepresentationLesson} from "./RepresentationLesson";
import {HalfAdderLesson} from "./HalfAdderLesson";
import {curriculum} from "./curriculum";
import {GuidedAcademy} from "./GuidedAcademy";
import {ChapterAssessment} from "./ChapterAssessment";
import {CpuOrganizationLab} from "./CpuOrganizationLab";
import {PipelineLab} from "./PipelineLab";
import {FloatingPipelineLab} from "./FloatingPipelineLab";
import {LearningPractice} from "./LearningPractice";
import type {MicroProject} from "./microProject";
import {MicroprogramLab} from "./MicroprogramLab";
import {experiments} from "./circuitExamples";
const foundations={
 en:[["Data representation","A memory address is 12 bits; an AC value is 16 bits. In RTL shorthand 100 is a hexadecimal address; in guided constant arithmetic 100 is decimal. Negative 16-bit values use two's complement."],["RTL and instruction semantics","RTL describes register transfers. One named instruction may need several clock cycles. For ADD the carry is copied into E; a trace without a concrete address produces X, not zero."],["Basic Computer programming","LDA loads a memory word, ADD updates AC and E, STA stores AC, HLT stops execution. Guided sequences can change extra state and are not single Mano instructions."]],
 fa:[["نمایش داده","آدرس حافظه ۱۲ بیتی و مقدار AC شانزده‌بیتی است. در RTL فشرده ۱۰۰ آدرس هگزادسیمال است؛ در عبارت عددی راهنما ۱۰۰ ده‌دهی است. اعداد منفی ۱۶ بیتی با مکمل دو نمایش داده می‌شوند."],["RTL و معنای دستور","RTL انتقال بین ثبات‌ها را توصیف می‌کند. یک دستور می‌تواند چند چرخه ساعت نیاز داشته باشد. در ADD نقلی به E منتقل می‌شود؛ اگر آدرس مشخص نباشد خروجی X است، نه صفر."],["برنامه‌نویسی کامپیوتر پایه","LDA کلمه حافظه را می‌خواند، ADD مقدار AC و E را تغییر می‌دهد، STA مقدار AC را ذخیره می‌کند و HLT اجرا را متوقف می‌کند. توالی راهنما ممکن است اثر جانبی داشته باشد و یک دستور مستقل مانو نیست."]]
};
export function LearnIndex({lang,onRtl,onCpu,onExperiment,onSequential,cpuDmaProject,architectureProject,microProject,architectureJump=0}:{lang:"en"|"fa";cpuDmaProject?:SavedCpuDmaProject;microProject?:MicroProject;architectureProject?:ArchitectureProject;architectureJump?:number;onRtl:()=>void;onCpu:()=>void;onExperiment:(kind:"mux"|"decoder")=>void;onSequential:()=>void}){
 const fa=lang==="fa";
 const jump=(id:string)=>{const target=document.getElementById(id);if(!target)return;target.focus({preventScroll:true});target.scrollIntoView({block:"start",behavior:"auto"});};
 useEffect(()=>{if(cpuDmaProject){const target=document.getElementById("academy-io");target?.focus({preventScroll:true});target?.scrollIntoView({block:"start",behavior:"auto"});}},[cpuDmaProject]);
 useEffect(()=>{if(architectureProject||architectureJump){const target=document.getElementById("academy-capture");target?.focus({preventScroll:true});target?.scrollIntoView({block:"start",behavior:"auto"});}},[architectureProject,architectureJump]);
 useEffect(()=>{if(microProject)jump("academy-micro");},[microProject]);
 const sections=[
 ["academy-guide","01",fa?"راهنمای برنامه":"App guide",fa?"تبدیل، شبیه‌سازی و ذخیره":"Translate, simulate and export"],
 ["academy-logic","02",fa?"منطق دیجیتال":"Digital logic",fa?"نیم‌جمع‌کننده و جدول درستی":"Half adder and truth table"],
 ["academy-capture","03",fa?"ترکیب مدار و ثبات":"Circuit and register",fa?"نمونه‌برداری با لبه ساعت":"Capture on a clock edge"],
 ["academy-representation","04",fa?"نمایش داده‌ها":"Data representation",fa?"بیت، مبنا و مکمل دو":"Bits, radices and signed words"],
 ["academy-arithmetic","05",fa?"آزمایشگاه محاسبات":"Arithmetic lab",fa?"ضرب Booth و الگوریتم‌های تقسیم":"Booth and division algorithms"],
 ["academy-io","06",fa?"آزمایشگاه ورودی و خروجی":"I/O laboratory",fa?"DMA، صف و کنترل وقفه":"DMA, FIFO and interrupt control"],
 ["academy-cache","07",fa?"آزمایشگاه حافظه نهان":"Cache laboratory",fa?"کش، تراشه‌های RAM و حافظه انجمنی":"Cache, RAM chips and associative memory"],
 ["academy-multiprocessor","08",fa?"آزمایشگاه چندپردازنده‌ای":"Multiprocessor laboratory",fa?"گذرگاه، همگام‌سازی و انسجام":"Interconnect, synchronization and coherence"],
 ["academy-micro","09",fa?"کنترل ریزبرنامه‌ای":"Microprogrammed control",fa?"حافظه کنترل و ترتیب‌دهنده":"Control store and sequencer"],
 ["academy-cpu-organization","10",fa?"سازمان پردازنده":"CPU organization",fa?"ثبات‌ها، پشته و آدرس‌دهی":"Registers, stacks and addressing"],
 ["academy-pipeline","11",fa?"خط لوله و بردار":"Pipeline and vectors",fa?"خط لوله دستور، بردار و ممیز شناور":"Instruction, vector and floating-point pipelines"],
 ["academy-practice","12",fa?"آزمون و تمرین":"Practice and assessment",fa?"مرور و ارزیابی":"Review and assess"],
 ["academy-chapters","13",fa?"فهرست فصل‌های مانو":"Mano chapter index",fa?"۱۳ فصل؛ وضعیت هر درس":"13 chapters with coverage status"],
 ] as const;
 return <section className="learnIndex" aria-label={fa?"مسیر یادگیری":"Learning path"}>
 <nav className="academyNav" aria-label={fa?"دسترسی سریع آموزش":"Academy quick navigation"} data-testid="academy-nav">{sections.map(([id,n,title,description])=><button key={id} data-testid={"jump-"+id} onClick={()=>jump(id)}><span className="academyNavNumber" dir="ltr">{n}</span><span><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true" className="academyNavArrow">{fa?"←":"→"}</span></button>)}</nav>
 <section id="academy-guide" tabIndex={-1} className="appGuide academyAnchor" data-testid="app-guide"><h2>{fa?"راهنمای استفاده از برنامه":"Using the application"}</h2><div className="guideSteps">{(fa?[["۱. تبدیل","متن RTL یا اسمبلی را وارد کنید؛ جهت تبدیل، حالت خودکار و سپس تبدیل را انتخاب کنید."],["۲. بررسی","در خروجی X آدرس نامشخص است. توالی راهنما معادل زمانی دستور مستقل نیست."],["۳. آزمایش","در کامپیوتر پایه رد اجرا را بسازید؛ در مدار و ترتیبی جدول درستی یا نمودار زمانی را بررسی کنید."],["۴. ذخیره","فایل متنی را وارد کنید؛ پس از تبدیل خروجی بگیرید. هشدارهای خروجی راهنما را حفظ کنید."]]:[["1. Translate","Enter RTL or assembly; choose the direction, automatic mode and Translate."],["2. Inspect","X means an unresolved address. Guided sequences do not promise instruction timing equivalence."],["3. Experiment","Generate a CPU trace; explore truth tables and sequential waveforms."],["4. Export","Import text and export the converted file. Keep the guided output annotations."]]).map(([title,body])=><article key={title}><strong>{title}</strong><p>{body}</p></article>)}</div><button onClick={onRtl}>{fa?"رفتن به مترجم":"Open translator"}</button><button data-testid="jump-guided-academy" onClick={()=>jump("academy-guided")}>{fa?"شروع مسیر یادگیری":"Start guided learning"}</button></section>
 <div id="academy-logic" className="academyAnchor" tabIndex={-1}><HalfAdderLesson lang={lang}/></div>
 <div id="academy-capture" className="academyAnchor" tabIndex={-1}><CaptureLesson lang={lang}/><ArchitectureLab lang={lang} initialProject={architectureProject}/></div>
 <div id="academy-representation" className="academyAnchor" tabIndex={-1}><RepresentationLesson lang={lang}/></div>
 <div id="academy-addition" className="academyAnchor" tabIndex={-1}><AdditionLesson lang={lang} onCpu={onCpu}/></div>
 <div id="academy-arithmetic" className="academyAnchor" tabIndex={-1}><ArithmeticLab lang={lang}/></div>
 <div id="academy-io" className="academyAnchor" tabIndex={-1}><IoTransferLab lang={lang}/><IoControlLab lang={lang}/><CpuDmaLab lang={lang} initialProject={cpuDmaProject}/></div>
 <div id="academy-cache" className="academyAnchor" tabIndex={-1}><CacheLab lang={lang}/><MemoryLab lang={lang}/><VirtualMemoryLab lang={lang}/></div>
 <div id="academy-multiprocessor" className="academyAnchor" tabIndex={-1}><MultiprocessorLab lang={lang}/></div>
 <div id="academy-micro" className="academyAnchor" tabIndex={-1}><MicroprogramLab lang={lang} initialProject={microProject}/></div>
 <div id="academy-cpu-organization" className="academyAnchor" tabIndex={-1}><CpuOrganizationLab lang={lang}/></div>
 <div id="academy-pipeline" className="academyAnchor" tabIndex={-1}><PipelineLab lang={lang}/><FloatingPipelineLab lang={lang}/></div>
 <div id="academy-practice" className="academyAnchor" tabIndex={-1}><LearningPractice lang={lang}/><ChapterAssessment lang={lang}/></div>
 <h2 id="academy-chapters" className="academyAnchor" tabIndex={-1}>{fa?"مسیر یادگیری مانو":"Mano learning path"}</h2><p className="hint">{fa?"۱۳ درسنامه مقدماتی تألیفی مطابق موضوعات نسخه سوم؛ دوره کامل و تمام شبیه‌سازها هنوز تکمیل نشده‌اند.":"Thirteen original introductory lessons aligned with the third-edition chapter topics. Full courses and all simulations are not yet complete."}</p>
 <GuidedAcademy lang={lang} onRoute={route=>{if(route==="rtl")onRtl();else if(route==="cpu")onCpu();else if(route==="sequential")onSequential();else jump(route);}}/>
 <div className="learnChapters academyChapters">{curriculum.map(([en,faTitle,enBody,faBody,example,target],i)=><div key={i}><details data-testid={"chapter-"+(i+1)}><summary><span dir="ltr">{String(i+1).padStart(2,"0")}</span><strong>{fa?faTitle:en}</strong><small>{target==="planned"&&i===6?(fa?"درس مقدماتی · آزمایشگاه ریزبرنامه":"Intro · microprogram lab"):i===7?(fa?"درس مقدماتی · آزمایشگاه سازمان پردازنده":"Intro · CPU organization lab"):i===8?(fa?"درس مقدماتی · آزمایشگاه خط لوله":"Intro · pipeline lab"):target==="planned"&&i===10?(fa?"درس مقدماتی · آزمایشگاه انتقال":"Intro · I/O transfer lab"):target==="planned"&&i===11?(fa?"درس مقدماتی · آزمایشگاه حافظه":"Intro · memory lab"):target==="planned"&&i===12?(fa?"درس مقدماتی · آزمایشگاه چندپردازنده‌ای":"Intro · multiprocessor lab"):target==="planned"?(fa?"درس مقدماتی · شبیه‌ساز در برنامه":"Intro · simulator planned"):(fa?"درس مقدماتی":"Intro lesson")}</small></summary><p>{fa?faBody:enBody}</p><code dir="ltr">{example}</code>{target==="rtl"&&<button onClick={onRtl}>{fa?"آزمایش در مترجم":"Try translator"}</button>}{target==="cpu"&&<button onClick={i===9?()=>jump("academy-addition"):onCpu}>{i===9?(fa?"آزمایش جمع و سرریز":"Try addition and overflow"):(fa?"آزمایش در پردازنده":"Try Computer")}</button>}{target==="lab"&&(i===0?<button onClick={()=>jump("academy-logic")}>{fa?"آزمایش نیم‌جمع‌کننده":"Try half-adder"}</button>:<button onClick={()=>onExperiment("mux")}>{fa?"آزمایش مالتی‌پلکسر":"Try multiplexer"}</button>)}{i===6&&<button onClick={()=>jump("academy-micro")}>{fa?"آزمایش ریزبرنامه":"Try microprogram control"}</button>}{i===7&&<button data-testid="learn-cpu-organization" onClick={()=>jump("academy-cpu-organization")}>{fa?"آزمایش سازمان پردازنده":"Try CPU organization"}</button>}{i===8&&<button data-testid="learn-pipeline" onClick={()=>jump("academy-pipeline")}>{fa?"آزمایش خط لوله و بردار":"Try pipeline and vectors"}</button>}{i===9&&<button data-testid="learn-arithmetic" onClick={()=>jump("academy-arithmetic")}>{fa?"آزمایش ضرب و تقسیم":"Try multiplication and division"}</button>}{i===10&&<button data-testid="learn-io" onClick={()=>jump("academy-io")}>{fa?"آزمایش DMA و صف":"Try DMA and FIFO"}</button>}{i===11&&<button data-testid="learn-cache" onClick={()=>jump("academy-cache")}>{fa?"آزمایش حافظه نهان":"Try cache mapping and policies"}</button>}{i===12&&<button data-testid="learn-multiprocessor" onClick={()=>jump("academy-multiprocessor")}>{fa?"آزمایش چندپردازنده‌ای":"Try multiprocessor models"}</button>}{i===2&&<button onClick={()=>jump("academy-representation")}>{fa?"آزمایش نمایش داده":"Try data representation"}</button>}</details></div>)}</div>
 <h2>{fa?"آزمایش‌های قطعات دیجیتال":"Digital component experiments"}</h2>
 {experiments.map(e=><article key={e.id}><h3>{e[lang]}</h3><p>{fa?e.exFa:e.exEn}</p><button data-testid={"learn-"+e.id} onClick={()=>onExperiment(e.id)}>{fa?"باز کردن مدار":"Open circuit"}</button></article>)}
 <article><h3>{fa?"آزمایش فلیپ‌فلاپ‌ها":"Flip-flop experiment"}</h3><p>{fa?"در مدار ترتیبی، خروجی به وضعیت قبلی هم وابسته است. ورودی D را هنگام ثابت بودن CLK تغییر دهید و سپس یک لبه بالارونده ایجاد کنید. تغییر خروجی Q را در نمودار زمانی مقایسه کنید.":"Sequential outputs depend on the previous state. Change D while CLK stays high, then create a rising edge. Compare the Q transitions in the calculated waveform."}</p><button data-testid="learn-sequential" onClick={onSequential}>{fa?"باز کردن آزمایشگاه ترتیبی":"Open sequential lab"}</button></article>
 <article><h3>{fa?"آزمایش شمارنده و شیفت‌رجیستر":"Counter and shift-register experiment"}</h3><p>{fa?"در آزمایشگاه ترتیبی، بخش ثبات و شمارنده را انتخاب کنید. شمارنده چهار بیتی با مقدار اولیه ۱۴ پس از سه لبه بالارونده به ترتیب ۱۵، صفر و یک می‌شود. در شیفت‌رجیستر جهت شیفت و بیت ورودی را تغییر دهید و بیت خارج‌شده را بررسی کنید.":"In Sequential lab choose Registers and counters. A four-bit counter initially at 14 reaches 15, zero and one on three rising edges. For a shift register, change direction and serial input, then inspect the shifted-out bit."}</p><button onClick={onSequential}>{fa?"باز کردن آزمایشگاه ترتیبی":"Open sequential lab"}</button></article>
 <h2>{fa?"مفاهیم پایه برای شروع RTL":"RTL foundations"}</h2>
 {foundations[lang].map(([title,body])=><article key={title}><h3>{title}</h3><p>{body}</p></article>)}
 <article><h3>{fa?"آزمایش: جمع، نقلی و ذخیره نتیجه":"Experiment: addition, carry and memory store"}</h3><p>{fa?"در محیط پردازنده، مثال پیش‌فرض FFFF و 0002 را جمع می‌کند. ابتدا رد اجرا را بسازید؛ T1 دستور را از حافظه می‌خواند، T4 عملوند را می‌خواند و T5 دستور ADD مقدار AC و E را به‌روزرسانی می‌کند. پس از STA مقدار خانه 302 باید 0001 باشد. چرخه قبل از ذخیره را انتخاب کنید تا مقدار اولیه 0000 را ببینید.":"In the Computer workspace the default example adds FFFF and 0002. Generate its trace; T1 fetches the instruction, T4 reads the operand, and ADD at T5 updates AC and E. After STA, address 302 should contain 0001. Inspect the preceding clock to see its initial 0000."}</p><button onClick={onCpu}>{fa?"باز کردن محیط پردازنده":"Open Computer workspace"}</button></article>
 <button onClick={onRtl}>{fa?"رفتن به محیط تبدیل و کتابخانه مثال‌ها":"Open RTL workbench and examples"}</button>
 </section>;
}
