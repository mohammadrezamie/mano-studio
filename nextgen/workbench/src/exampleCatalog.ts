import type {Mode} from "./rtl";
type Bilingual={en:string;fa:string};
export type RtlExample={id:string;chapter:number;mode:Mode;title:Bilingual;explanation:Bilingual;source:string;expected:string;guided?:true};
const sample=(id:string,chapter:number,mode:Mode,en:string,fa:string,exEn:string,exFa:string,source:string,expected:string,guided?:true):RtlExample=>({id,chapter,mode,title:{en,fa},explanation:{en:exEn,fa:exFa},source,expected,guided});
export const rtlExamples:RtlExample[]=[
 sample("clear",4,"auto","Clear accumulator","پاک‌کردن انباره","AC becomes zero; E is unchanged.","مقدار AC صفر می‌شود؛ E تغییر نمی‌کند.","AC ← 0","CLA"),
 sample("increment",4,"auto","Increment","افزایش یک واحد","Increment wraps at 16 bits without changing E.","افزایش در ۱۶ بیت انجام می‌شود و E تغییر نمی‌کند.","AC ← AC + 1","INC"),
 sample("complement",4,"auto","Complement","متمم یک","Invert all sixteen AC bits.","هر ۱۶ بیت AC معکوس می‌شود.","AC ← AC′","CMA"),
 sample("rotate",4,"timed","Rotate through carry","چرخش همراه نقلی","All three transfers read the old AC and E simultaneously.","هر سه انتقال، مقدار قبلی AC و E را هم‌زمان می‌خوانند.","T3: AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0","CIR"),
 sample("load",5,"auto","Direct memory load","خواندن مستقیم حافظه","100 is a hexadecimal address, not the value 100.","۱۰۰ آدرس هگزادسیمال است، نه مقدار عددی ۱۰۰.","AC ← M[100]","LDA 100"),
 sample("indirect",5,"auto","Indirect memory load","خواندن غیرمستقیم حافظه","The low 12 bits of M[200] select the operand address.","۱۲ بیت کم‌ارزش M[200] آدرس عملوند را تعیین می‌کند.","AC ← M[M[200]]","LDA I 200"),
 sample("add",5,"timed","Decoder-qualified addition","جمع با شرط رمزگشا","ADD transfers the carry into E. X means the address was not supplied.","در ADD نقلی به E منتقل می‌شود. X یعنی آدرس مشخص نشده است.","D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, E ← Cout, SC ← 0","ADD X"),
 sample("and",5,"untimed","Logical AND","و منطقی","The two microoperations form one named instruction.","این دو ریزعملیات یک دستور مستقل را تشکیل می‌دهند.","DR ← M[AR]\nAC ← AC AND DR","AND X"),
 sample("store",5,"auto","Memory store","ذخیره در حافظه","STA copies AC to memory without changing AC.","STA مقدار AC را بدون تغییر آن در حافظه می‌نویسد.","M[300] ← AC","STA 300"),
 sample("branch",6,"auto","Unconditional branch","پرش بدون شرط","The next instruction is fetched at hexadecimal 120.","دستور بعدی از آدرس هگزادسیمال ۱۲۰ واکشی می‌شود.","PC ← 120","BUN 120"),
 sample("subroutine",6,"timed","Subroutine entry","ورود به زیربرنامه","BSA saves the return address and branches to the next word.","BSA آدرس بازگشت را ذخیره می‌کند و به خانه بعدی می‌پرد.","D5T4: M[AR] ← PC, AR ← AR + 1\nD5T5: PC ← AR, SC ← 0","BSA X"),
 sample("skip",6,"auto","Skip on zero","پرش شرطی در صورت صفر","SZA skips one instruction when AC is zero.","اگر AC صفر باشد، SZA یک دستور را رد می‌کند.","IF AC = 0 THEN PC ← PC + 1","SZA"),
 sample("input",5,"auto","Input transfer","انتقال ورودی","INP replaces only the low eight AC bits and clears FGI.","INP فقط هشت بیت کم‌ارزش AC را تغییر می‌دهد و FGI را صفر می‌کند.","AC(0-7) ← INPR, FGI ← 0","INP"),
 sample("output",5,"auto","Output transfer","انتقال خروجی","OUT copies the low byte and clears the output-ready flag.","OUT بایت کم‌ارزش را منتقل می‌کند و FGO را صفر می‌کند.","OUTR ← AC(0-7), FGO ← 0","OUT"),
 sample("program",6,"auto","Add and store program","برنامه جمع و ذخیره","The program loads two memory operands, stores the sum, then halts.","برنامه دو عملوند حافظه را جمع و نتیجه را ذخیره می‌کند و متوقف می‌شود.","AC ← M[100]\nAC ← AC + M[101]\nM[102] ← AC\nS ← 0","LDA 100\nADD 101\nSTA 102\nHLT"),
 sample("radix",3,"guided","Mixed-base expression","عبارت با مبناهای ترکیبی","The expression equals five; synthesis clears E.","نتیجه عبارت پنج است؛ توالی تولیدی E را صفر می‌کند.","AC ← 0o2 + (0x1 × 3)","CLA\nCLE\nINC\nCIL\nCIL\nINC",true),
 sample("negative",3,"guided","Negative constant","عدد ثابت منفی","The 16-bit two’s-complement representation is FFFF.","نمایش مکمل دوی ۱۶ بیتی FFFF است.","AC ← -1","CLA\nCMA",true),
 sample("subtract",10,"guided","Subtract from AC","تفریق از انباره","Complement/increment/complement subtracts two modulo 65536, preserving E.","متمم، افزایش و متمم دوباره، دو واحد کم می‌کند؛ E ثابت می‌ماند.","AC ← AC - 2","CMA\nINC\nINC\nCMA",true),
 sample("multiply",10,"guided","Multiply using scratch","ضرب با حافظه کمکی","Five times AC modulo 65536. Reserve 300 outside code and live data; scratch and E may change.","پنج برابر AC به پیمانه ۶۵۵۳۶؛ خانه ۳۰۰ باید خارج از کد و داده زنده باشد. حافظه کمکی و E ممکن است تغییر کنند.","AC ← AC × 5 USING M[300]","STA 300\nCLE\nCIL\nCLE\nCIL\nADD 300",true),
 sample("store-constant",10,"guided","Store a constant","ذخیره عدد ثابت","The sequence changes AC, then writes the value to memory.","توالی AC را تغییر می‌دهد و سپس مقدار را در حافظه می‌نویسد.","M[200] ← 1","CLA\nINC\nSTA 200",true),
];
