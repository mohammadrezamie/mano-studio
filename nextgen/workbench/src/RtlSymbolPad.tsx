import {useState} from "react";
import {Keyboard,ChevronDown} from "lucide-react";
const groups=[
 {en:"Digits (0–9)",fa:"رقم‌های انگلیسی",keys:Array.from("0123456789")},
 {en:"Operators",fa:"عملگرها",keys:["←","∧","∨","⊕","¬","′","+","−","×","÷","%","<<",">>"," ASR "," RCL "," RCR ","=",",",";",":","(",")","[","]"]},
 {en:"Registers and flags",fa:"ثبات‌ها و پرچم‌ها",keys:["AC","DR","AR","PC","IR","TR","E","SC","I","S","INPR","OUTR","FGI","FGO","IEN"]},
 {en:"Timing and syntax",fa:"زمان‌بندی و نگارش",keys:["T0: ","T1: ","T2: ","T3: ","T4: ","T5: ","T6: ","D0","D1","D2","D3","D4","D5","D6","D7","IF "," THEN ","SHR ","SHL ","Cout","M[","0x","0b","0o","\n"]},
];
const localizedOperators=new Map([[",","،"],[";","؛"]]);
const symbolNames:Record<string,string>={
 "،":"ویرگول فارسی، انتقال هم‌زمان",
 "؛":"نقطه‌ویرگول فارسی، گروه ترتیبی",
};
export function RtlSymbolPad({lang,onInsert,disabled}:{lang:"en"|"fa";onInsert:(text:string,focusEditor:boolean)=>void;disabled:boolean}){
 const [open,setOpen]=useState(false);const fa=lang==="fa";
 return <section className="rtlSymbolPad"><button className="rtlPadToggle" data-testid="rtl-pad-toggle" aria-expanded={open} aria-controls="rtl-pad-content" onClick={()=>setOpen(!open)}><Keyboard size={18}/>{fa?"صفحه‌کلید RTL":"RTL symbol keyboard"}<span className="grow"/><ChevronDown size={16}/></button>{open&&<div id="rtl-pad-content" className="rtlPadContent"><p className="hint">{fa?"نماد را در محل نشانگر یا به‌جای متن انتخاب‌شده وارد کنید. با Enter یا Space تمرکز روی کلید می‌ماند تا بتوانید نمادهای بیشتری وارد کنید. عملگرهای ضرب، تقسیم و شیفت منطقی یا حسابی و چرخش همراه E فقط در عبارت‌های راهنما و شکل‌های پشتیبانی‌شده کاربرد دارند.":"Insert at the cursor or replace the selection. With Enter or Space, focus stays on the key so you can keep inserting symbols. Multiplication, division and logical/arithmetic shifts and carry rotations are only available for supported guided expressions."}</p>{groups.map(g=><div key={g.en}><h3>{g[lang]}</h3><div className="rtlPadKeys" dir="ltr">{g.keys.flatMap(key=>{const alias=fa?localizedOperators.get(key):undefined;return alias?[key,alias]:[key];}).map(k=><button key={k} type="button" disabled={disabled} data-symbol={k==="\n"?"newline":k} onMouseDown={e=>e.preventDefault()} onClick={e=>onInsert(k==="−"?"-":k,e.detail>0)} aria-label={k==="\n"?(fa?"خط جدید":"New line"):k==="<<"?(fa?"شیفت منطقی چپ (راهنما)":"Logical left shift (guided)"):k===">>"?(fa?"شیفت منطقی راست (راهنما)":"Logical right shift (guided)"):k===" RCL "?(fa?"چرخش چپ همراه E (راهنما)":"Rotate left through E (guided)"):k===" RCR "?(fa?"چرخش راست همراه E (راهنما)":"Rotate right through E (guided)"):k===" ASR "?(fa?"شیفت حسابی راست (راهنما)":"Arithmetic right shift (guided)"):symbolNames[k]??k}>{k==="\n"?"↵":[" ASR "," RCL "," RCR "].includes(k)?k.trim():k}</button>)}</div></div>)}</div>}</section>;
}
