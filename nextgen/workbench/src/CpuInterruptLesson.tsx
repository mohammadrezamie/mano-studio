import type {InitialConfig} from "./CpuLiveControls";
export const interruptExample="ORG 100\nION\nCLA\nHLT\nORG 001\nINP\nION\nBUN I 000\nEND";
export const interruptConfig:InitialConfig={ac:0,e:false,input:0x42,fgi:true,fgo:false,interrupt_service:true};
type LessonFrame={interrupt?:boolean;memory_write:[number,number]|null;memory_read:[number,number]|null;registers:{pc:number;ac:number;ien:boolean;sc:number;r?:boolean;tr?:number;fgi:boolean;running:boolean}};
type LessonTrace={frames:LessonFrame[];stop:string};
const milestones=[
 {clock:4,en:"ION enables interrupts; R remains clear",fa:"ION وقفه را فعال می‌کند؛ R هنوز صفر است",expected:"IEN=1 · R=0",check:(f:LessonFrame)=>f.registers.ien&&f.registers.r===false},
 {clock:8,en:"CLA completes and latches the request",fa:"CLA تمام می‌شود و درخواست وقفه ثبت می‌شود",expected:"R=1 · PC=102",check:(f:LessonFrame)=>f.registers.r===true&&f.registers.pc===0x102},
 {clock:9,en:"RT0 saves the return address in TR",fa:"RT0 آدرس بازگشت را در TR می‌گیرد",expected:"TR=0102",check:(f:LessonFrame)=>f.interrupt===true&&f.registers.tr===0x102},
 {clock:10,en:"RT1 writes the return address to memory",fa:"RT1 آدرس بازگشت را در حافظه می‌نویسد",expected:"M[000]=0102",check:(f:LessonFrame)=>f.interrupt===true&&f.memory_write?.[0]===0&&f.memory_write[1]===0x102},
 {clock:11,en:"RT2 enters the interrupt handler",fa:"RT2 وارد روتین سرویس وقفه می‌شود",expected:"PC=001 · IEN=0 · R=0",check:(f:LessonFrame)=>f.interrupt===true&&f.registers.pc===1&&!f.registers.ien&&f.registers.r===false},
 {clock:15,en:"INP consumes the pending byte",fa:"INP بایت آماده را دریافت می‌کند",expected:"AC=0042 · FGI=0",check:(f:LessonFrame)=>f.registers.ac===0x42&&!f.registers.fgi},
 {clock:24,en:"BUN I 000 restores the saved PC",fa:"BUN I 000 آدرس بازگشت را بازیابی می‌کند",expected:"PC=102 · R=0",check:(f:LessonFrame)=>f.registers.pc===0x102&&f.registers.r===false},
 {clock:28,en:"Main program halts",fa:"برنامه اصلی متوقف می‌شود",expected:"S=0 · AC=0042",check:(f:LessonFrame)=>!f.registers.running&&f.registers.ac===0x42},
];
export function CpuInterruptLesson({lang,sourceLoaded,disabled,canStart,trace,index,onLoad,onStart,onSeek}:{lang:"en"|"fa";sourceLoaded:boolean;disabled:boolean;canStart:boolean;trace:LessonTrace|null;index:number;onLoad:()=>void;onStart:()=>void;onSeek:(clock:number)=>void}){
 const fa=lang==="fa";
 return <details className="cpuTraceDebugger" data-testid="cpu-interrupt-lesson">
  <summary>{fa?"آزمایشگاه وقفه: از درخواست تا بازگشت":"Interrupt lab: request, service and return"}</summary>
  <p className="hint">{fa?"این آزمایش یک وقفه ورودی را از برنامه اصلی تا روتین سرویس در آدرس 001 و بازگشت غیرمستقیم دنبال می‌کند. ابتدا مثال را بارگذاری کنید؛ سپس نشست آموزشی را با INPR=42، FGI=1 و FGO=0 شروع کنید.":"Follow an input interrupt from the main program to the service routine at 001 and indirect return. Load the example, then start a guided native session with INPR=42, FGI=1 and FGO=0."}</p>
  <div className="cpuDebugControls"><button data-testid="cpu-load-interrupt-example" disabled={disabled||sourceLoaded} onClick={onLoad}>{fa?"بارگذاری مثال وقفه":"Load interrupt example"}</button><button className="primary" data-testid="cpu-start-interrupt-lesson" disabled={disabled||!canStart} onClick={onStart}>{fa?"شروع نشست آموزشی":"Start guided interrupt session"}</button></div>
  <p className="hint">{fa?"برای پیشروی از کنترل‌های اجرای زنده استفاده کنید. نتیجه هر مرحله فقط پس از ثبت واقعی آن سیکل در نشست آموزشی ارزیابی می‌شود. تغییر دستگاه این ارزیابی را غیرفعال می‌کند.":"Use the live controls to advance. Each checkpoint is evaluated only after its real native clock is recorded in the guided session. Manual device changes disable this comparison."}</p>
  <div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"سیکل":"Clock"}</th><th>{fa?"مرحله":"Milestone"}</th><th>{fa?"انتظار":"Expected"}</th><th>{fa?"نتیجه واقعی":"Observed result"}</th></tr></thead><tbody>
   {milestones.map(m=>{const frame=trace?.frames[m.clock-1];const pass=frame?m.check(frame):null;return <tr key={m.clock} data-current={index===m.clock&&!!frame} data-testid="cpu-interrupt-checkpoint" data-result={pass===null?"pending":pass?"pass":"mismatch"}><td><button disabled={!frame} onClick={()=>onSeek(m.clock)}>{m.clock}</button></td><td>{fa?m.fa:m.en}</td><td dir="ltr">{m.expected}</td><td>{pass===null?(fa?"ثبت نشده":"Not recorded"):pass?(fa?"مطابق":"Matches"):(fa?"متفاوت":"Differs")}</td></tr>;})}
  </tbody></table></div>
 </details>;
}
