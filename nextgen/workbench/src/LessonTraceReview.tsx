import {reviewModuleLessonTrace,type LessonGraph} from "./module-lessons.js";

export function LessonTraceReview({lang,graph,frames,onCursor,blocked}:{lang:"en"|"fa";graph:LessonGraph;frames:{edge:number;outputs:Record<string,number[]>}[];onCursor:(edge:number)=>void;blocked:boolean}){
 const result=reviewModuleLessonTrace(graph,frames);
 if(!result)return null;
 const fa=lang==="fa",tr=(en:string,persian:string)=>fa?persian:en;
 const values=(v:number[]|null)=>v===null?"—":v.map(n=>n.toString(16).toUpperCase()).join(" · ");
 return <details className="architectureHelp" data-testid="module-lesson-trace" data-passed={result.passed} data-total={result.total} open>
  <summary>{tr("Reference lesson checkpoints","نقاط کنترل درس مرجع")} · <bdi>{result.passed} / {result.total}</bdi></summary>
  <h3>{result.lesson.title[fa?1:0]}</h3>
  <p>{tr("Compare recorded native trace values with the original lesson's literal expectations. Values are hexadecimal in native output-port order. This is not a grade or a second simulation.","مقادیر ثبت‌شده موتور واقعی با انتظارهای ثابت درس مرجع مقایسه می‌شوند. مقادیر هگز و به ترتیب درگاه‌های خروجی هستند. این بخش نمره یا شبیه‌سازی دوم نیست.")}</p>
  <p role="status">{result.passed===result.total?tr("All reference checkpoints match.","همه نقاط کنترل مرجع منطبق‌اند."):tr("One or more reference checkpoints differ. Inspect the trace.","یک یا چند نقطه کنترل متفاوت است؛ ردگیری را بررسی کنید.")}</p>
  <div className="moduleInstanceGrid">{result.checkpoints.map((c,i)=><article key={i} className="moduleInstance" data-testid={"module-lesson-check-"+i} data-passed={c.passed}>
   <h3><bdi>{c.part}</bdi> · {tr("Edge","لبه")} <bdi>{c.edge}</bdi></h3>
   <p>{tr("Expected","انتظار")}: <bdi>{values(c.values)}</bdi></p>
   <p>{tr("Recorded","ثبت‌شده")}: <bdi data-testid={"module-lesson-actual-"+i}>{values(c.actual)}</bdi></p>
   <p>{c.passed?tr("Match","منطبق"):tr("Difference","متفاوت")}</p>
   <button data-testid={"module-lesson-edge-"+i} disabled={blocked} onClick={()=>onCursor(c.edge)}>{tr("Inspect edge","بررسی لبه")}</button>
  </article>)}</div>
 </details>;
}
