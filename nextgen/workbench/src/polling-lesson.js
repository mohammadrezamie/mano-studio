// Literal reference observations for an explicit guided polling lesson.
// No CPU implementation: only compare actual native trace observations.
export const pollingImage=Object.freeze([[256,8960],[257,61952],[258,16641],[259,63488],[260,61696],[261,16644],[262,62464],[263,25345],[264,16641],[265,28673],[768,42435],[769,65534]].map(Object.freeze));
export const pollingStages=Object.freeze([
  {
    "clock": 6,
    "kind": "step",
    "pc": 257,
    "ir": 8960,
    "ac": 42435,
    "fgi": false,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Load the initial word",
    "fa": "بارگذاری کلمه اولیه"
  },
  {
    "clock": 10,
    "kind": "step",
    "pc": 258,
    "ir": 61952,
    "ac": 42435,
    "fgi": false,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Check empty input (no skip)",
    "fa": "بررسی ورودی خالی (بدون پرش)"
  },
  {
    "clock": 15,
    "kind": "step",
    "pc": 257,
    "ir": 16641,
    "ac": 42435,
    "fgi": false,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Branch back to input wait",
    "fa": "بازگشت به انتظار ورودی"
  },
  {
    "clock": 15,
    "kind": "input",
    "pc": 257,
    "ir": 16641,
    "ac": 42435,
    "fgi": true,
    "fgo": false,
    "output": 0,
    "byte": 66,
    "write": null,
    "running": true,
    "en": "Offer input 42",
    "fa": "ارسال ورودی 42"
  },
  {
    "clock": 19,
    "kind": "step",
    "pc": 259,
    "ir": 61952,
    "ac": 42435,
    "fgi": true,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "SKI skips the wait branch",
    "fa": "پرش SKI از دستور انتظار"
  },
  {
    "clock": 23,
    "kind": "step",
    "pc": 260,
    "ir": 63488,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Read input; preserve upper byte",
    "fa": "خواندن ورودی و حفظ بایت بالا"
  },
  {
    "clock": 27,
    "kind": "step",
    "pc": 261,
    "ir": 61696,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Check busy output (no skip)",
    "fa": "بررسی خروجی مشغول (بدون پرش)"
  },
  {
    "clock": 32,
    "kind": "step",
    "pc": 260,
    "ir": 16644,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Branch back to output wait",
    "fa": "بازگشت به انتظار خروجی"
  },
  {
    "clock": 32,
    "kind": "output_ack",
    "pc": 260,
    "ir": 16644,
    "ac": 42306,
    "fgi": false,
    "fgo": true,
    "output": 0,
    "byte": 0,
    "write": null,
    "running": true,
    "en": "Acknowledge initial output 00",
    "fa": "تأیید خروجی اولیه 00"
  },
  {
    "clock": 36,
    "kind": "step",
    "pc": 262,
    "ir": 61696,
    "ac": 42306,
    "fgi": false,
    "fgo": true,
    "output": 0,
    "byte": null,
    "write": null,
    "running": true,
    "en": "SKO skips the wait branch",
    "fa": "پرش SKO از دستور انتظار"
  },
  {
    "clock": 40,
    "kind": "step",
    "pc": 263,
    "ir": 62464,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Write output 42",
    "fa": "نوشتن خروجی 42"
  },
  {
    "clock": 47,
    "kind": "step",
    "pc": 264,
    "ir": 25345,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": 65535,
    "running": true,
    "en": "Increment count; do not skip",
    "fa": "افزایش شمارنده بدون پرش"
  },
  {
    "clock": 52,
    "kind": "step",
    "pc": 257,
    "ir": 16641,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Repeat the input loop",
    "fa": "تکرار حلقه ورودی"
  },
  {
    "clock": 56,
    "kind": "step",
    "pc": 258,
    "ir": 61952,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Check empty input again",
    "fa": "بررسی دوباره ورودی خالی"
  },
  {
    "clock": 61,
    "kind": "step",
    "pc": 257,
    "ir": 16641,
    "ac": 42306,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Return to input wait",
    "fa": "بازگشت به انتظار ورودی"
  },
  {
    "clock": 61,
    "kind": "input",
    "pc": 257,
    "ir": 16641,
    "ac": 42306,
    "fgi": true,
    "fgo": false,
    "output": 66,
    "byte": 165,
    "write": null,
    "running": true,
    "en": "Offer input A5",
    "fa": "ارسال ورودی A5"
  },
  {
    "clock": 65,
    "kind": "step",
    "pc": 259,
    "ir": 61952,
    "ac": 42306,
    "fgi": true,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Skip the input wait branch",
    "fa": "پرش از شاخه انتظار ورودی"
  },
  {
    "clock": 69,
    "kind": "step",
    "pc": 260,
    "ir": 63488,
    "ac": 42405,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Read second input",
    "fa": "خواندن ورودی دوم"
  },
  {
    "clock": 73,
    "kind": "step",
    "pc": 261,
    "ir": 61696,
    "ac": 42405,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Previous output still pending",
    "fa": "خروجی قبلی هنوز در انتظار تأیید"
  },
  {
    "clock": 78,
    "kind": "step",
    "pc": 260,
    "ir": 16644,
    "ac": 42405,
    "fgi": false,
    "fgo": false,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Return to output wait",
    "fa": "بازگشت به انتظار خروجی"
  },
  {
    "clock": 78,
    "kind": "output_ack",
    "pc": 260,
    "ir": 16644,
    "ac": 42405,
    "fgi": false,
    "fgo": true,
    "output": 66,
    "byte": 66,
    "write": null,
    "running": true,
    "en": "Acknowledge output 42",
    "fa": "تأیید خروجی 42"
  },
  {
    "clock": 82,
    "kind": "step",
    "pc": 262,
    "ir": 61696,
    "ac": 42405,
    "fgi": false,
    "fgo": true,
    "output": 66,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Skip the output wait branch",
    "fa": "پرش از شاخه انتظار خروجی"
  },
  {
    "clock": 86,
    "kind": "step",
    "pc": 263,
    "ir": 62464,
    "ac": 42405,
    "fgi": false,
    "fgo": false,
    "output": 165,
    "byte": null,
    "write": null,
    "running": true,
    "en": "Write output A5",
    "fa": "نوشتن خروجی A5"
  },
  {
    "clock": 86,
    "kind": "output_ack",
    "pc": 263,
    "ir": 62464,
    "ac": 42405,
    "fgi": false,
    "fgo": true,
    "output": 165,
    "byte": 165,
    "write": null,
    "running": true,
    "en": "Acknowledge output A5",
    "fa": "تأیید خروجی A5"
  },
  {
    "clock": 93,
    "kind": "step",
    "pc": 265,
    "ir": 25345,
    "ac": 42405,
    "fgi": false,
    "fgo": true,
    "output": 165,
    "byte": null,
    "write": 0,
    "running": true,
    "en": "Count wraps to zero; ISZ skips",
    "fa": "شمارنده صفر می‌شود؛ پرش ISZ"
  },
  {
    "clock": 97,
    "kind": "step",
    "pc": 266,
    "ir": 28673,
    "ac": 42405,
    "fgi": false,
    "fgo": true,
    "output": 165,
    "byte": null,
    "write": null,
    "running": false,
    "en": "Halt after two bytes",
    "fa": "توقف پس از دو بایت"
  }
].map(Object.freeze));
const observed=(regs,s)=>!!regs&&regs.pc===s.pc&&regs.ir===s.ir&&regs.ac===s.ac&&regs.sc===0&&regs.fgi===s.fgi&&regs.fgo===s.fgo&&regs.output===s.output&&regs.running===s.running&&regs.e===true&&regs.ien===false&&regs.r===false;
const sameImage=image=>Array.isArray(image)&&image.length===pollingImage.length&&pollingImage.every(([address,word])=>image.filter(x=>Array.isArray(x)&&x[0]===address&&x[1]===word).length===1);
export function pollingProgress(trace){
 const result=(status,completed,next=null)=>({status,completed,next,total:pollingStages.length});
 if(!trace)return result("waiting",0);
 if(!sameImage(trace.image)||!Array.isArray(trace.frames)||trace.frames.length>97||!trace.initial||trace.initial.pc!==256||trace.initial.sc!==0||trace.initial.ac!==0||trace.initial.input!==0||trace.initial.output!==0||trace.initial.fgi!==false||trace.initial.fgo!==false||trace.initial.e!==true||trace.initial.running!==true||trace.initial.ien!==false||trace.initial.r!==false)return result("different",0);
 const events=trace.device_events??[],expected=pollingStages.filter(s=>s.kind!=="step");
 if(!Array.isArray(events)||events.length>expected.length)return result("different",0);
 for(let i=0;i<events.length;i++){
  const e=events[i],s=expected[i];
  if(!e||e.clock!==s.clock||e.clock>trace.frames.length||e.kind!==s.kind||e.byte!==s.byte||!observed(e.registers,s)||(s.kind==="input"&&e.registers.input!==s.byte))return result("different",0);
 }
 let completed=0,ei=0;
 for(const s of pollingStages){
  if(s.kind==="step"){
   if(trace.frames.length<s.clock)return result("ready",completed,s);
   const f=trace.frames[s.clock-1];
   const expectedWrite=s.write===null?null:[0x301,s.write];
   if(!f||f.interrupt===true||!observed(f.registers,s)||JSON.stringify(f.memory_write)!==JSON.stringify(expectedWrite))return result("different",completed);
  }else if(!events[ei++]){
   if(trace.frames.length>s.clock)return result("different",completed);
   return result("ready",completed,s);
  }
  completed++;
 }
 return trace.frames.length===97&&trace.stop==="HALT"?result("complete",completed):result("different",completed);
}
