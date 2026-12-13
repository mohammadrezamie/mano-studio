// Original guided module recipes. The native architecture engine remains the only executor.
import {accumulatorMemoryRecipe,compileModules,validatedModuleRecipe} from "./module-composition.js";
const c=(id,width,value)=>({id,kind:"constant",params:{width,value}});
const p=(id,kind,params)=>({id,kind,params});
const w=(from,output,to,input)=>({from,output,to,input});
const probe=(id,width)=>p(id,"probe",{width});
const recipe=(steps,instances,links)=>({version:1,clock:"single_edge",steps,instances,links});
const lesson=(id,title,question,answer,build,checkpoints)=>({id,title,question,answer,build,checkpoints});
const library=[
 lesson("accumulator_memory",["Accumulator and memory","انباشتگر و حافظه"],["At edge 2, what is the accumulator after adding one twice to FFFE?","در لبه ۲، مقدار انباشتگر بعد از دو بار افزایش FFFE چقدر است؟"],["0000. At edge 1 the ALU carry is one; memory writes the old register value.","۰۰۰۰. در لبه ۱ رقم نقلی ALU یک است؛ حافظه مقدار قبلی ثبات را می‌نویسد."],()=>accumulatorMemoryRecipe(),[
  [0,"Acc_Q",[65534]],[1,"Acc_ALU",[0,1,1]],[2,"Acc_Q",[0]],[16,"Bank_RAM",[65534]]
 ]),
 lesson("register_mux",["Multiplexer and register","مالتی‌پلکسر و ثبات"],["Does the register show 12 immediately when the select input is one?","آیا با ورودی انتخاب یک، ثبات فوراً مقدار ۱۲ را نشان می‌دهد؟"],["No. Mux output is 12 at edge 0; the enabled register becomes 12 at edge 1.","خیر. خروجی مالتی‌پلکسر در لبه صفر ۱۲ است؛ ثبات فعال در لبه یک به ۱۲ می‌رسد."],()=>recipe(4,[c("A",4,3),c("B",4,12),c("Select",1,1),c("Enable",1,1),p("Mux","mux",{width:4}),p("Register","register",{width:4,initial:0}),probe("Display",4)],[w("A","value","Mux","a"),w("B","value","Mux","b"),w("Select","value","Mux","select"),w("Mux","value","Register","data"),w("Enable","value","Register","enable"),w("Register","value","Display","data")]),[
  [0,"Mux_N",[12]],[0,"Register_N",[0]],[1,"Register_N",[12]],[4,"Display_P",[12]]
 ]),
 lesson("alu_flags",["ALU overflow and flags","سرریز و پرچم‌های ALU"],["What are Y, carry and zero for FF + 01 in an 8-bit ALU?","در ALU هشت‌بیتی برای FF + 01، خروجی، رقم نقلی و پرچم صفر چیست؟"],["Y=00, carry=1, zero=1. This is unsigned carry, not signed overflow.","خروجی ۰۰، رقم نقلی ۱ و پرچم صفر ۱؛ این رقم نقلی بدون علامت است، نه سرریز علامت‌دار."],()=>recipe(0,[c("A",8,255),c("B",8,1),c("Op",4,0),p("ALU","alu",{width:8}),probe("Value",8),probe("Carry",1),probe("Zero",1)],[w("A","value","ALU","a"),w("B","value","ALU","b"),w("Op","value","ALU","operation"),w("ALU","value","Value","data"),w("ALU","carry","Carry","data"),w("ALU","zero","Zero","data")]),[
  [0,"ALU_N",[0,1,1]],[0,"Value_P",[0]],[0,"Carry_P",[1]],[0,"Zero_P",[1]]
 ]),
 lesson("counter_decoder",["Counter and address decoding","شمارنده و رمزگشایی آدرس"],["Which decoder line is high after the counter wraps from 15 to 0?","پس از چرخش شمارنده از ۱۵ به صفر، کدام خط دیکدر فعال است؟"],["At edge 0, line 15 is high (8000 hex). At edge 1, line 0 is high (0001 hex).","در لبه صفر خط ۱۵ فعال است (۸۰۰۰ هگز)؛ در لبه یک خط صفر فعال است (۰۰۰۱ هگز)."],()=>recipe(4,[c("Enable",1,1),c("Reset",1,0),p("Counter","counter",{width:4,initial:15}),p("Decoder","decoder",{}),probe("SelectLines",16)],[w("Enable","value","Counter","enable"),w("Reset","value","Counter","reset"),w("Counter","value","Decoder","address"),w("Decoder","select","SelectLines","data")]),[
  [0,"Decoder_N",[32768]],[1,"Counter_N",[0]],[1,"Decoder_N",[1]],[4,"SelectLines_P",[8]]
 ]),
 lesson("serial_shift",["Serial shift register","ثبات شیفت سریال"],["Starting at binary 1000, shift left with serial input one. What are the next four values?","از مقدار دودویی ۱۰۰۰ با ورودی سریال یک به چپ شیفت دهید؛ چهار مقدار بعدی چیست؟"],["0001, 0011, 0111, 1111. Each change occurs on a clock edge.","۰۰۰۱، ۰۰۱۱، ۰۱۱۱، ۱۱۱۱. هر تغییر روی یک لبه ساعت رخ می‌دهد."],()=>recipe(4,[c("Serial",1,1),c("Enable",1,1),c("Direction",1,0),p("Shift","shift_register",{width:4,initial:8}),probe("Display",4)],[w("Serial","value","Shift","serial"),w("Enable","value","Shift","enable"),w("Direction","value","Shift","direction"),w("Shift","value","Display","data")]),[
  [0,"Shift_N",[8]],[1,"Shift_N",[1]],[2,"Shift_N",[3]],[3,"Shift_N",[7]],[4,"Display_P",[15]]
 ]),
 lesson("ram_write",["Memory write and read","نوشتن و خواندن حافظه"],["A RAM word starts at zero. What does address 5 return before and after the first enabled write of A5?","خانه RAM ابتدا صفر است؛ آدرس ۵ قبل و بعد از نخستین نوشتن فعال A5 چه مقداری دارد؟"],["00 at edge 0; A5 at edge 1. The write takes effect at the edge.","در لبه صفر ۰۰ و در لبه یک A5؛ نوشتن در لبه ساعت اعمال می‌شود."],()=>recipe(2,[c("Address",4,5),c("Data",8,165),c("Write",1,1),p("Memory","ram",{width:8}),probe("Read",8)],[w("Address","value","Memory","address"),w("Data","value","Memory","data"),w("Write","value","Memory","write"),w("Memory","data","Read","data")]),[
  [0,"Memory_N",[0]],[1,"Memory_N",[165]],[2,"Read_P",[165]]
 ])
];
export const moduleLessons=Object.freeze(library.map(({id,title,question,answer})=>Object.freeze({id,title:Object.freeze(title),question:Object.freeze(question),answer:Object.freeze(answer)})));
export function loadModuleLesson(id){
 const item=library.find(l=>l.id===id);
 if(!item)throw Error("MODULE_LESSON");
 const draft=item.build();
 compileModules(draft);
 return draft;
}
// Literal native checkpoints are educational assertions, not a simulator.
export function moduleLessonCheckpoints(id){
 const item=library.find(l=>l.id===id);
 if(!item)throw Error("MODULE_LESSON");
 return item.checkpoints.map(([edge,part,values])=>({edge,part,values:[...values]}));
}


// Match the exact original native graph and edge count, not a title or a
// mutable draft. Layout is presentation-only; edited graphs are experiments.
export function matchModuleLesson(graph){
 for(const item of moduleLessons){
  try{validatedModuleRecipe(loadModuleLesson(item.id),graph);return item;}catch{/* Not the exact reference graph. */}
 }
 return null;
}
export function reviewModuleLessonTrace(graph,frames){
 const lesson=matchModuleLesson(graph);
 if(!lesson||!Array.isArray(frames)||frames.length!==graph.steps+1||!frames.every((f,i)=>f&&f.edge===i&&f.outputs&&typeof f.outputs==="object"))return null;
 const checkpoints=moduleLessonCheckpoints(lesson.id).map(c=>{
  const output=Object.hasOwn(frames[c.edge].outputs,c.part)?frames[c.edge].outputs[c.part]:null;
  const actual=Array.isArray(output)&&output.every(x=>Number.isInteger(x)&&x>=0&&x<=65535)?[...output]:null;
  return {...c,actual,passed:actual!==null&&actual.length===c.values.length&&actual.every((v,i)=>v===c.values[i])};
 });
 return {lesson,checkpoints,passed:checkpoints.filter(c=>c.passed).length,total:checkpoints.length};
}
