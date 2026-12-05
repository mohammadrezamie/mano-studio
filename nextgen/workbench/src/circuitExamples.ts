import type {Circuit,Part,Wire} from "./model";
import {initial,fullAdder} from "./model";
export type ExampleKind="half"|"full"|"mux"|"decoder"|"blank"|"custom";
export const experiments=[
 {id:"mux" as const,en:"2-to-1 multiplexer",fa:"مالتی‌پلکسر ۲ به ۱",exEn:"S=0 selects A; S=1 selects B. Inspect the NOT, AND and OR gates and all eight input combinations.",exFa:"اگر S صفر باشد A و اگر یک باشد B انتخاب می‌شود. گیت‌های NOT، AND و OR و هر هشت ترکیب ورودی را بررسی کنید."},
 {id:"decoder" as const,en:"2-to-4 decoder",fa:"رمزگشای ۲ به ۴",exEn:"A is the high bit and B the low bit. Exactly one of Y0–Y3 is high. Verify all four rows.",exFa:"A بیت پرارزش و B بیت کم‌ارزش است. دقیقاً یکی از Y0 تا Y3 یک می‌شود. هر چهار ردیف را بررسی کنید."},
];
const input=(id:string,x:number,y:number):Part=>({id,type:"INPUT",x,y,value:0});
const gate=(id:string,type:Part["type"],x:number,y:number):Part=>({id,type,x,y});
const wire=(from:string,to:string,pin:number):Wire=>({from,to,pin});
export function multiplexer():Circuit{
 return {nodes:[input("A",35,44),input("S",35,185),input("B",35,324),gate("NS","NOT",215,106),gate("G0","AND",400,56),gate("G1","AND",400,298),gate("G2","OR",575,178),gate("Y","PROBE",755,178)],
 wires:[wire("S","NS",0),wire("A","G0",0),wire("NS","G0",1),wire("B","G1",0),wire("S","G1",1),wire("G0","G2",0),wire("G1","G2",1),wire("G2","Y",0)]};
}
export function decoder():Circuit{
 const nodes:Part[]=[input("A",35,70),input("B",35,290),gate("NA","NOT",215,70),gate("NB","NOT",215,290)];
 const wires:Wire[]=[wire("A","NA",0),wire("B","NB",0)];
 for(let i=0;i<4;i++){const y=20+100*i;nodes.push(gate("G"+i,"AND",435,y),gate("Y"+i,"PROBE",740,y));wires.push(wire(i&2?"A":"NA","G"+i,0),wire(i&1?"B":"NB","G"+i,1),wire("G"+i,"Y"+i,0));}
 return {nodes,wires};
}
export function makeExample(kind:Exclude<ExampleKind,"custom">):Circuit{
 switch(kind){case "half":return initial();case "full":return fullAdder();case "mux":return multiplexer();case "decoder":return decoder();case "blank":return {nodes:[],wires:[]};}
}
