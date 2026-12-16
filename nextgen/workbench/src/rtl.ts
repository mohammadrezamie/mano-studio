import {revealTextareaSelection} from "./revealTextareaSelection";
import {native} from "./model";
import {physicalRows,rowSpan,sourceScalarSpan,validateOrigins} from "./translation-origins.js";
import type {OriginRow} from "./translation-origins.js";
export type Mode="auto"|"shorthand"|"timed"|"untimed"|"guided";
export type RtlEditorSelection={anchor:number;head:number};
export type RtlSelectionBridge={
 read:()=>RtlEditorSelection|null;
 restore:(selection:RtlEditorSelection,source:string,focus:boolean)=>void;
 selectRows:(first:number,last:number)=>boolean;
};
export type ReverseMode="compact"|"timed"|"execution"|"untimed"|"addressed"|"program";
export type ProgramInfo={entry:number;words:number;data_words:number};
export type ReverseTranslation={rtl:string;lines:number[];origins?:OriginRow[];data_words:number;symbolic:boolean;layout_omitted:boolean;program?:ProgramInfo};
export async function reverseTranslate(source:string,mode:ReverseMode):Promise<ReverseTranslation>{
 if(!native||!tauri?.core?.invoke)throw {line:1,column:1,code:"NATIVE_REQUIRED",message:"Open the installed desktop application to translate assembly."};
 const value=await translationRequest(()=>tauri.core!.invoke!<unknown>("translate_assembly",{source,mode}));
 if(!replyRecord(value))return badTranslationReply();
 const {rtl,lines,data_words,symbolic,layout_omitted,program,origins}=value;
 if(!resultText(rtl)||!resultLines(lines)||!boundedInteger(data_words,0,4096)||
   typeof symbolic!=="boolean"||typeof layout_omitted!=="boolean"||
   (mode==="program")!==(program!==undefined)||
   (program!==undefined&&(!programReply(program,lines.length)||!symbolic||data_words!==0||layout_omitted)))return badTranslationReply();
 const mapping=validateTranslationOrigins(origins,lines,source,rtl);
 if(mapping===null)return badTranslationReply();
 return {rtl,lines,data_words,symbolic,layout_omitted,program,origins:mapping};
}
// Recognize only the canonical comments emitted by the Rust reverse converter.
// A comment indicates a limitation; it never authenticates the source.
type RoundTripCaveats={operands:boolean;data:boolean;layout:boolean;guided:boolean};
const genericOperandNote="# Operand addresses are comments only: generic RTL reconverts memory operands to X. Choose Compact or Addressed output to retain exact addresses.";
const incompleteProgramNote=/^# Incomplete program listing: (?:([1-9][0-9]{0,3} data words?)(?: and (non-default program layout))?|(non-default program layout)) not reproduced\. Keep the original assembly to rebuild the complete program\.$/;
const savedRoundTripNotes={
 operands:"# Round-trip notice: original operand addresses are not reproduced; resolve X before assembly.",
 data:"# Round-trip notice: original data words are not reproduced. Keep the original assembly.",
 layout:"# Round-trip notice: the original memory layout is not reproduced.",
 guided:"# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation.",
} as const;
const guidedExportTypes = new Set([
 "# MANO_SEQUENCE_ROTATE_E_AC",
 "# MANO_SEQUENCE_ARITHMETIC_SHIFT_E",
 "# MANO_SEQUENCE_BITWISE_PRESERVES_E",
 "# MANO_SEQUENCE_CLEARS_E",
 "# MANO_SEQUENCE_DATA_STATE_ONLY",
 "# MANO_SEQUENCE_SCRATCH_WRAP16",
 "# MANO_SEQUENCE_SHIFT_E",
 "# MANO_SEQUENCE_STORE_CLEARS_E",
 "# MANO_SEQUENCE_STORE_CLOBBERS_AC",
 "# MANO_SEQUENCE_UNSIGNED_CLEARS_E",
 "# MANO_SEQUENCE_UNSIGNED_PRESERVES_E",
 "# MANO_SEQUENCE_UNSIGNED_SHIFT_E",
 "# MANO_SEQUENCE_WRAP16",
]);
function hasGuidedAssemblyHeader(rows: string[]) {
 // Match Rust: ignore only horizontal ASCII formatting on the initial rows.
 const trim = (row: string) => {
  let start = 0, end = row.length;
  while (start < end && (row[start] === " " || row[start] === "\t")) start++;
  while (end > start && (row[end - 1] === " " || row[end - 1] === "\t")) end--;
  return row.slice(start, end);
 };
 const first = rows.findIndex(row => trim(row) !== "");
 if (first < 0 || first + 2 >= rows.length) return false;
 const subtitle = trim(rows[first + 1]);
 return trim(rows[first]) === "# Mano Studio" &&
  (subtitle === "# Guided sequence; not a single Mano instruction" || subtitle === "# توالی راهنما؛ خارج از دستور مستقل مانو") &&
  guidedExportTypes.has(trim(rows[first + 2]));
}
export function roundTripCaveats(source:string,includeReverseNotes=true):RoundTripCaveats{
 const rows=source.replace(/^\uFEFF/,"").split(/\r\n?|\n/);
 const caveats={operands:false,data:false,layout:false,guided:hasGuidedAssemblyHeader(rows)};
 for(const raw of rows){
  const line=raw.trim();
  if(line===savedRoundTripNotes.operands)caveats.operands=true;
  if(line===savedRoundTripNotes.data)caveats.data=true;
  if(line===savedRoundTripNotes.layout)caveats.layout=true;
  if(line===savedRoundTripNotes.guided)caveats.guided=true;
  if(includeReverseNotes){
   if(line===genericOperandNote)caveats.operands=true;
   const match=incompleteProgramNote.exec(line);
   if(match){caveats.data ||= !!match[1];caveats.layout ||= !!(match[2]||match[3]);}
  }
  if(caveats.operands&&caveats.data&&caveats.layout&&caveats.guided)break;
 }
 return caveats;
}

// Only the freshly generated generic-format footer means this conversion
// omitted its operands. The fixed inherited notice is a different fact.
export function reverseOutputOmitsOperands(output:string):boolean{
 return output.split(/\r\n?|\n/).some(line=>line.trim()===genericOperandNote);
}

export function roundTripExportNotes(caveats:RoundTripCaveats):string[]{
 // Emit only fixed, non-executable comments. Never copy a user-supplied line
 // into a generated Assembly export, or claim a verified original program.
 return (Object.keys(savedRoundTripNotes) as (keyof RoundTripCaveats)[])
  .filter(key=>caveats[key]).map(key=>savedRoundTripNotes[key]);
}
export type Translation={assembly:string;lines:number[];origins?:OriginRow[];guidance?:string|null;program?:ProgramInfo};

// A resolved IPC promise is not a validated result. Check the Rust reply
// before rendering, labeling, exporting, or transferring any output.
const replyRecord=(value:unknown):value is Record<string,unknown>=>typeof value==="object"&&value!==null&&!Array.isArray(value);
const resultText=(value:unknown):value is string=>typeof value==="string"&&value.trim().length>0;
const boundedInteger=(value:unknown,min:number,max:number):value is number=>
 typeof value==="number"&&Number.isSafeInteger(value)&&value>=min&&value<=max;
function resultLines(value:unknown):value is number[]{
 if(!Array.isArray(value)||!value.length)return false;
 for(const line of value)if(!boundedInteger(line,1,Number.MAX_SAFE_INTEGER))return false;
 return true;
}
function validateTranslationOrigins(raw:unknown,lines:number[],source:string,output:string):OriginRow[]|null|undefined{
 if(raw!==undefined)return validateOrigins(raw,lines,source,output);
 // The simple line map remains usable without the optional detailed map,
 // but it must still refer to nonempty rows in this exact source.
 const rows=physicalRows(source);
 return lines.every(line=>line<=rows.length&&rows[line-1].trim().length>0)?undefined:null;
}
function programReply(value:unknown,instructions:number):value is ProgramInfo{
 return replyRecord(value)&&boundedInteger(value.entry,0,4095)&&boundedInteger(value.words,1,4096)&&
  boundedInteger(value.data_words,0,value.words-1)&&value.words-value.data_words===instructions;
}
function badTranslationReply():never{throw Error("Invalid native translation reply");}
export type Diagnostic={line:number;column:number;code:string;message:string;origin?:"file";transport?:true};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
export async function translate(source:string,mode:Mode):Promise<Translation>{
 if(!native||!tauri?.core?.invoke)throw {line:1,column:1,code:"NATIVE_REQUIRED",message:"Open the installed desktop application to translate RTL."};
 const value=await translationRequest(()=>tauri.core!.invoke!<unknown>("translate_rtl",{source,mode}));
 if(!replyRecord(value))return badTranslationReply();
 const {assembly,lines,guidance,program,origins}=value;
 if(!resultText(assembly)||!resultLines(lines)||
   (guidance!==null&&(typeof guidance!=="string"||!guidedExportTypes.has("# "+guidance)))||
   (program!==undefined&&(!programReply(program,lines.length)||guidance!==null)))return badTranslationReply();
 const mapping=validateTranslationOrigins(origins,lines,source,assembly);
 if(mapping===null)return badTranslationReply();
 return {assembly,lines,guidance,program,origins:mapping};
}
class TranslationTransportError extends Error {}
function nativeDiagnostic(e:unknown):Diagnostic|null{
 if(typeof e==="object"&&e!==null&&"line" in e&&"column" in e&&"code" in e&&"message" in e&&typeof e.line==="number"&&Number.isSafeInteger(e.line)&&e.line>=1&&typeof e.column==="number"&&Number.isSafeInteger(e.column)&&e.column>=1&&typeof e.code==="string"&&typeof e.message==="string")return {line:e.line,column:e.column,code:e.code,message:e.message};
 return null;
}
async function translationRequest(invoke:()=>Promise<unknown>):Promise<unknown>{
 try{return await invoke();}
 catch(e){
  const reported=nativeDiagnostic(e);
  if(reported)throw reported;
  // Only an invocation rejection is a transport failure. A resolved,
  // malformed reply is rejected separately and must still fail closed.
  throw new TranslationTransportError();
 }
}
export function diagnostic(e:unknown):Diagnostic{
 return nativeDiagnostic(e)??{line:1,column:1,code:"RTL_INTERNAL",message:"The translation engine did not return a result.",...(e instanceof TranslationTransportError?{transport:true as const}:{})};
}
export function retainedTranslationMessage(lang:"en"|"fa"):string{
 return lang==="fa"
  ?"آخرین تبدیل موفق نمایش داده شده است. این تلاش به موتور نرسید یا کامل نشد. برای انتقال نتیجه، ابتدا دوباره تبدیل کنید."
  :"Showing the last successful translation. The latest request did not complete. Retry successfully before transferring the output.";
}

/** Select only the requested physical row and the reported span in it. */
export function focusDiagnosticRow(element:HTMLTextAreaElement|null,line:number,select:(row:string)=>{start:number;end:number}){
 if(!element)return;
 const source=element.value,location=rowSpan(source,line);
 if(!location)return;
 const {start,end}=select(source.slice(location.start,location.end));
 revealTextareaSelection(element,location.start+start,location.start+end);
}

function isAssemblyOperandDiagnostic(code:string){
 return code==="ASM_UNRESOLVED"||code==="ASM_UNDEFINED_LABEL"||code==="ASM_ADDRESS"||code==="ASM_RANGE"||code==="ASM_DATA"||code==="ASM_OPERAND";
}
function isAssemblyLabelDiagnostic(code:string){
 return code==="ASM_LABEL"||code==="ASM_DUPLICATE_LABEL";
}
function isAssemblyDirectiveDiagnostic(code:string){
 return code==="ASM_DIRECTIVE"||code==="ASM_AFTER_END"||code==="ASM_OVERLAP";
}
export function assemblyDiagnosticColumn(code:string,column:unknown):number|undefined{
 if(typeof column!=="number"||!Number.isSafeInteger(column))return;
 // Reverse conversion uses 1 when the assembler could only locate a row.
 if(((code==="ASM_BOM"||code==="ASM_OPCODE"||isAssemblyLabelDiagnostic(code)||isAssemblyDirectiveDiagnostic(code))&&column>=1)||(isAssemblyOperandDiagnostic(code)&&column>1))return column;
}
export function assemblyDiagnosticSpan(row:string,line:number,column:number,code:string){
 const span=sourceScalarSpan(row,line,column);
 if(isAssemblyLabelDiagnostic(code)){
  // Invalid names can contain spaces. Preserve padding, separator, opcode and comments.
  const label=/^[^,:#;/]*/u.exec(row.slice(span.start))?.[0]??"";
  let length=label.length;
  while(length>0&&/\p{White_Space}/u.test(label[length-1]))length--;
  // An empty declaration needs an insertion point, not removal of its separator.
  return {start:span.start,end:span.start+length};
 }
 if(code!=="ASM_OPCODE"&&!isAssemblyOperandDiagnostic(code)&&!isAssemblyDirectiveDiagnostic(code))return span;
 const tokenPattern=code==="ASM_AFTER_END"?/^[^\p{White_Space},:#;/]+/u:/^[^\p{White_Space}#;/]+/u;
 const token=tokenPattern.exec(row.slice(span.start))?.[0];
 return token?{start:span.start,end:span.start+token.length}:span;
}

export function rtlDiagnosticSpan(row:string,line:number,column:number,code?:string):{start:number;end:number}{
 const span=sourceScalarSpan(row,line,column);
 // Missing clock numbers are inserted before the indicated token, not over it.
 return code==="RTL_TIMING_MISSING_CLOCK"?{start:span.start,end:span.start}:span;
}

export function sourceFileDiagnostic(error:unknown,name:string,kind:"rtl"|"asm"):Diagnostic{
 const reason=error instanceof Error?error.message:"";
 const base={line:1,column:1,origin:"file" as const};
 if(reason==="SOURCE_FILE_LIMIT")return {...base,code:kind==="rtl"?"RTL_LIMIT":"ASM_LIMIT",message:"Source exceeds one MiB. Split the document before importing."};
 if(reason==="SOURCE_PROJECT_LIMIT")return {...base,code:reason,message:"Qt source project exceeds 2,000,000 bytes. Split it in the Qt edition before importing."};
 if(reason==="SOURCE_FILE_BINARY")return {...base,code:reason,message:"File contains NUL characters. Save the source as UTF-8 text and try again."};
 if(reason==="SOURCE_FILE_BOM")return {...base,code:reason,message:"Use only one UTF-8 or UTF-16 byte-order marker (BOM) at the beginning of the source file."};
 if(reason==="SOURCE_FILE_ENCODING")return {...base,code:reason,message:"This source file is not valid UTF-16 text. Save it as UTF-8 or UTF-16 with a single BOM and try again."};
 if(reason==="SOURCE_FILE_UTF8")return {...base,code:reason,message:"This source file is not valid UTF-8. Re-save the original text as UTF-8 or UTF-16 with a single BOM."};
 if(reason==="SOURCE_FILE_UTF32")return {...base,code:reason,message:"UTF-32 source is not supported. Re-save the original text as UTF-8 or UTF-16 with a single BOM."};
 if(reason==="SOURCE_PROJECT_RTL")return {...base,code:reason,message:"This file contains an RTL source project. Open it in RTL to Assembly."};
 if(reason==="SOURCE_PROJECT_ASM")return {...base,code:reason,message:"This file contains an Assembly source project. Open it in Assembly to RTL or Computer."};
 if(reason==="SOURCE_PROJECT_CIRCUIT")return {...base,code:reason,message:"This is a circuit project. Open it in Circuit lab."};
 if(reason==="SOURCE_PROJECT_HOME")return {...base,code:reason,message:"This is a saved Mano project, not source text. In Home, choose Open saved project."};
 if(reason==="SOURCE_PROJECT_CIRCUIT_GRAPH")return {...base,code:reason,message:"This circuit contains unsupported wiring or feedback. Fix its connections in the original editor before importing."};
 if(/\.mano$/i.test(name))return {...base,code:"SOURCE_PROJECT_FORMAT",message:"Select a valid Qt Beta "+kind.toUpperCase()+" source project."};
 return {...base,code:"RTL_FILE",message:"Unable to read a UTF-8 "+(kind==="rtl"?"RTL":"assembly")+" file"};
}

const persianMessages: Readonly<Record<string,string>> = Object.freeze({
 RTL_WORD_MODE:"برای RTL دارای اعلان کلمه ماشین، حالت خودکار یا زمان‌دار را انتخاب کنید؛ اعلان نباید نادیده گرفته شود.",
 RTL_WORD_METADATA:"اعلام کلمه ماشین معتبر نیست؛ هر بلوک باید یک دستور کامل و چهار رقم هگزادسیمال داشته باشد.",
 RTL_PROGRAM_MODE:"قالب برنامه کامل RTL فقط در حالت خودکار قابل تبدیل است.",
 RTL_PROGRAM_METADATA:"اعلان ساختار برنامه کامل RTL نامعتبر یا ناقص است؛ ریزعملیات، WORD، DATA و ENTRY را بررسی کنید.",
 RTL_PROGRAM_OVERLAP:"یک آدرس حافظه بیش از یک بار در برنامه تخصیص یافته است.",
 RTL_PROGRAM_ENTRY:"آدرس ENTRY باید با اولین دستور اجرایی WORD در ترتیب متن برابر باشد.",
 RTL_WORD_MISMATCH:"کلمه ماشین اعلام‌شده با عملکرد ریزعملیات یا نوع آدرس‌دهی آن سازگار نیست.",
 ASM_BOM:"این نشانگر آغاز متن (BOM) را حذف کنید. فقط یک نشانگر در ابتدای متن مجاز است.",
 ASM_LIMIT:"اندازه ورودی اسمبلی بیش از یک مِبی‌بایت است.",
 AUDIT_LIMIT:"آزمون کلمات ماشین در هر طرف تا ۴۰۹۶ کلمه را بررسی می‌کند. فهرست را به بخش‌های کوچک‌تر تقسیم کنید.",
 ASM_RTL_LIMIT:"خروجی RTL از سقف یک مِبی‌بایت بیشتر است؛ برنامه را تقسیم کنید.",
 ASM_EMPTY:"هیچ دستور اجرایی برای تبدیل پیدا نشد.",
 ASM_OPCODE:"دستور اسمبلی در مجموعه دستورهای نام‌دار کامپیوتر پایه مانو نیست.",
 ASM_OPERAND:"تعداد یا شکل عملوندهای دستور درست نیست.",
 ASM_UNRESOLVED:"آدرس X نامشخص است؛ ابتدا آدرس واقعی را مشخص کنید.",
 ASM_ADDRESS:"آدرس هگزادسیمال یا برچسب معتبر وارد کنید.",
 ASM_RANGE:"مقدار یا آدرس از محدوده مجاز خارج است.",
 ASM_LABEL:"برچسب نامعتبر یا رزروشده است.",
 ASM_UNDEFINED_LABEL:"برچسب آدرس تعریف نشده است.",
 ASM_DUPLICATE_LABEL:"برچسب تکراری است.",
 ASM_OVERLAP:"چند مقدار در یک آدرس حافظه قرار گرفته‌اند.",
 ASM_AFTER_END:"پس از END نباید دستور یا داده وارد شود.",
 ASM_DIRECTIVE:"ساختار راهنمای اسمبلر معتبر نیست.",
 ASM_DATA:"مقدار داده خارج از محدوده یا نامعتبر است.",
 RTL_SYNTAX:"ساختار یا نماد ورودی معتبر نیست. نگارش ریزعملیات را بررسی کنید.",
 RTL_BOM:"این نشانگر آغاز متن (BOM) را حذف کنید. فقط یک نشانگر در ابتدای متن مجاز است.",
 RTL_LOCALIZED_DIGIT:"در این جایگاه از رقم‌های لاتین 0 تا 9 استفاده کنید. اگر مبنای آدرس را صریح بنویسید، مثل HEX(۱۰۰)، رقم‌های فارسی و عربی هم مجازند.",
 RTL_CONSTANT:"عدد یا مبنای آن معتبر نیست؛ ده‌دهی، 0x هگز، 0b دودویی و 0o هشت‌هشتی پشتیبانی می‌شوند.",
 RTL_SCRATCH:"خانه کمکی را به شکل USING M[300] معرفی کنید و از تداخل آن با کد و داده مطمئن شوید.",
 RTL_RUNTIME_FORM:"یک عدد یا عبارت ثابت داخل پرانتز بنویسید؛ برای ضرایب دلخواه حافظه کمکی را با USING M[300] مشخص کنید.",
 RTL_RUNTIME_LIMIT:"این جابه‌جایی بیش از ۲۵۶ افزایش لازم دارد؛ حافظه کمکی را با USING M[300] مشخص کنید.",
 RTL_VALUE_RANGE:"نتیجه باید بین منفی ۳۲۷۶۸ و مثبت ۶۵۵۳۵ باشد؛ سرریز به‌صورت خودکار حذف نمی‌شود.",
 RTL_EXPR_OVERFLOW:"مقدار میانی عبارت از ظرفیت عدد صحیح ۶۴ بیتی بیشتر است.",
 RTL_DIVISOR:"تقسیم و باقی‌مانده زمان اجرا فقط برای مقسوم‌علیه مثبتِ توان دو، از ۱ تا ۳۲۷۶۸، پشتیبانی می‌شود.",
 RTL_ROTATE_COUNT:"تعداد چرخش حلقه AC و E باید بین صفر تا ۱۷ باشد.",
 RTL_SHIFT_COUNT:"تعداد شیفت AC باید بین صفر تا ۱۶ باشد.",
 RTL_DIV_ZERO:"تقسیم یا باقی‌مانده بر صفر تعریف نشده است.",
 RTL_EXPR_SYNTAX:"ساختار عبارت ثابت معتبر نیست؛ پرانتزها، اعداد و عملگرها را بررسی کنید.",
 RTL_EXPR_LIMIT:"تعداد اجزای عبارت یا عمق پرانتزها از حد مجاز بیشتر است.",
 RTL_BIT_RANGE:"ثبات E یک‌بیتی است؛ مقدار باید صفر یا یک باشد.",
 RTL_UNDEFINED_SYMBOL:"نماد آدرس تعریف نشده است؛ آن را در جدول نمادهای برنامه مشخص کنید.",
 RTL_ADDRESS:"آدرس حافظه معتبر یا بدون ابهام نیست؛ از آدرس هگزادسیمال مشخص، مانند 0AC یا 0xAC، استفاده کنید.",
 ADDRESS_RANGE:"آدرس حافظه باید در محدوده ۱۲ بیتی (000 تا FFF) باشد.",
 RTL_ADDRESS_MISMATCH:"آدرس‌های یک دستور با یکدیگر سازگار نیستند.",
 RTL_UNSUPPORTED:"این ساختار فشرده معادل دستور پشتیبانی‌شدهٔ مانو نیست.",
 RTL_LIMIT:"اندازه ورودی از سقف یک مِبی‌بایت بیشتر است.",
 RTL_NO_INSTRUCTION:"هیچ دستور کامل قابل تبدیل پیدا نشد.",
 RTL_TIMING_MISSING_CLOCK:"پس از T شمارهٔ گام زمانی را وارد کنید (از T0 تا T15).",
 RTL_TIMING:"برچسب زمانی معتبر نیست؛ از T0 تا T15 استفاده کنید.",
 RTL_TIMING_SEPARATOR:"پس از برچسب زمان فقط دونقطه بنویسید؛ این علامت مساوی را حذف کنید.",
 RTL_TIMING_SIGN:"شمارهٔ گام زمانی نباید علامت داشته باشد؛ از T0 تا T15 استفاده کنید.",
 RTL_TIMING_NUMBER:"رقم‌های یک عدد را در برچسب زمان یا انتخاب‌گر بیت بدون فاصله بنویسید.",
 RTL_INTERRUPT_CYCLE:"چرخهٔ وقفه یک دستور اسمبلی نیست و تبدیل نمی‌شود.",
 RTL_CONTROL:"شرط یا کد رمزگشا معتبر نیست یا ابهام دارد.",
 RTL_FETCH:"چرخه واکشی یا رمزگشایی کامل و سازگار نیست.",
 RTL_FETCH_MISSING_READ:"پس از انتقال PC به AR، مرحلهٔ خواندن دستور در T1 را اضافه کنید.",
 RTL_FETCH_MISSING_DECODE:"پس از خواندن دستور، مرحلهٔ رمزگشایی در T2 را اضافه کنید.",
 RTL_FETCH_NO_EXECUTION:"واکشی و رمزگشایی کامل‌اند؛ مرحله‌های اجرای خود دستور را وارد کنید.",
 RTL_UNTIMED_FETCH_MISSING_READ:"پس از انتقال PC به AR، مرحلهٔ خواندن دستور را اضافه کنید.",
 RTL_UNTIMED_FETCH_MISSING_DECODE:"پس از خواندن دستور، مرحلهٔ رمزگشایی را اضافه کنید.",
 RTL_INDIRECT_NO_EXECUTION:"آدرس غیرمستقیم مشخص است؛ مرحله‌های اجرای دستور حافظه را اضافه کنید.",
 RTL_TIMED_MISSING_EXECUTION:"پیش از صفر کردن SC، مرحله‌های باقی‌ماندهٔ اجرای دستور حافظه را اضافه کنید.",
 RTL_UNTIMED_MISSING_EXECUTION:"مرحله‌های باقی‌ماندهٔ اجرای دستور حافظه را اضافه کنید؛ در حالت بدون زمان به صفر کردن SC نیازی نیست.",
 RTL_TIMED_NO_EQUIVALENT:"زمان‌بندی، شرط و ریزعملیات با هیچ دستور کامل پشتیبانی‌شده‌ای منطبق نیستند.",
 RTL_STEP_TIMING:"ریزعملیات با یک دستور شناخته‌شده منطبق است، اما در مرحله زمانی نادرست قرار دارد؛ شماره T را با جدول مانو مقایسه کنید.",
 RTL_DECODER_MISMATCH:"کد رمزگشا یا بیت انتخاب دستور با ریزعملیات سازگار نیست؛ شماره D و B را بررسی کنید.",
 RTL_CONTROL_MIXED:"در مراحل یک دستور، شرط رمزگشا را یکسان بنویسید یا همه مراحل را بدون شرط وارد کنید.",
 RTL_MISSING_CARRY:"در ADD انتقال نقلی الزامی است؛ در مرحله جمع، E ← Cout را اضافه کنید.",
 RTL_TRANSFER_LIMIT:"تعداد ریزعملیات هم‌زمان در این مرحله از الگوهای پشتیبانی‌شدهٔ مانو بیشتر است؛ ریزعملیات اضافی یا تکراری را بررسی کنید.",
 RTL_TIMING_ORDER:"ترتیب مراحل زمانی یا شرط ریزعملیات هم‌زمان سازگار نیست.",
 RTL_INCOMPLETE:"دستور کامل نیست؛ مراحل لازم و صفر شدن SC در حالت زمان‌دار را بررسی کنید.",
 RTL_UNTIMED_NO_EQUIVALENT:"ریزعملیات بدون زمان با هیچ دستور کامل پشتیبانی‌شده‌ای منطبق نیستند.",
 RTL_AMBIGUOUS:"بیش از یک تفسیر ممکن است؛ زمان‌بندی یا دستور فشرده را مشخص کنید.",
 RTL_MODE:"حالت تبدیل شناخته‌شده نیست.",
 SOURCE_PROJECT_LIMIT:"اندازهٔ سند Qt بیش از ۲٬۰۰۰٬۰۰۰ بایت است؛ پیش از واردکردن آن را در نسخهٔ Qt تقسیم کنید.",
 SOURCE_PROJECT_RTL:"این فایل پروژهٔ متن RTL است. آن را در مبدل RTL به اسمبلی باز کنید.",
 SOURCE_PROJECT_ASM:"این فایل پروژهٔ متن اسمبلی است. آن را در مبدل اسمبلی به RTL یا پردازنده باز کنید.",
 SOURCE_PROJECT_CIRCUIT:"این فایل پروژهٔ مدار است. آن را در آزمایشگاه مدار باز کنید.",
 SOURCE_PROJECT_HOME:"این فایل پروژهٔ ذخیره‌شدهٔ مانو است، نه متن ورودی. در خانه گزینهٔ «باز کردن پروژهٔ ذخیره‌شده» را انتخاب کنید.",
 SOURCE_PROJECT_CIRCUIT_GRAPH:"سیم‌کشی یا بازخورد این مدار پشتیبانی نمی‌شود. پیش از ورود، اتصال‌ها را در ویرایشگر اصلی اصلاح کنید.",
 SOURCE_PROJECT_FORMAT:"یک سند معتبر از نوع متن همین ویرایشگر در نسخه بتای Qt انتخاب کنید.",
 SOURCE_FILE_BOM:"نشانگر آغاز متن (BOM) فقط یک بار در ابتدای فایل UTF-8 یا UTF-16 مجاز است.",
 SOURCE_FILE_ENCODING:"این فایل متن UTF-16 معتبر نیست. آن را با UTF-8 یا UTF-16 دارای یک نشانگر آغاز متن ذخیره کنید و دوباره امتحان کنید.",
 SOURCE_FILE_UTF8:"این فایل UTF-8 معتبر نیست. متن اصلی را دوباره با UTF-8 یا UTF-16 دارای یک نشانگر آغاز متن ذخیره کنید.",
 SOURCE_FILE_UTF32:"متن UTF-32 پشتیبانی نمی‌شود. متن اصلی را دوباره با UTF-8 یا UTF-16 دارای یک نشانگر آغاز متن ذخیره کنید.",
 SOURCE_FILE_BINARY:"فایل نویسهٔ نال دارد؛ متن را با کدگذاری UTF-8 ذخیره کنید و دوباره امتحان کنید.",
 RTL_FILE:"خواندن فایل UTF-8 ممکن نیست؛ کدگذاری فایل را بررسی کنید.",
 RTL_INTERNAL:"موتور تبدیل نتیجه معتبر برنگرداند. دوباره تلاش کنید.",
 NATIVE_REQUIRED:"برای تبدیل RTL، نسخه نصب‌شده دسکتاپ را باز کنید."
});
export function localizeDiagnostic(error:Diagnostic,lang:"en"|"fa"):Diagnostic{
 if(lang==="en")return error;
 const known=Object.prototype.hasOwnProperty.call(persianMessages,error.code);
 return {...error,message:known?persianMessages[error.code]:"خطای ناشناخته؛ کد و جزئیات فنی را بررسی کنید."};
}
