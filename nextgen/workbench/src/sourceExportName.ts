const suffixes={asm:".asm",guided:".guided.asm",rtl:".rtl"} as const;
const deviceName=/^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[1-9¹²³])$/i;
const trimStem=(value:string)=>value.replace(/^[. ]+|[. ]+$/g,"");

/** Suggest a new file, not a path. Native validation still owns the chosen destination. */
export function sourceExportName(sourceName:string,format:keyof typeof suffixes):string{
 const suffix=suffixes[format];
 const stem=trimStem(sourceName.replace(/\.[^.]+$/,"").normalize("NFC").replace(/[^\p{L}\p{N}._\- \u200c]/gu,"_"))||"program";
 // Windows treats the part before the first dot as a device name even
 // when the rest of the suggestion contains valid extensions.
 const prefix=deviceName.test(stem.split(".")[0].trimEnd())?"_":"";
 const budget=255-suffix.length-prefix.length;
 let kept="";
 // Count UTF-16 code units for the Windows filename, but never split a scalar.
 for(const character of stem){
  if(kept.length+character.length>budget)break;
  kept+=character;
 }
 return prefix+(trimStem(kept)||"program")+suffix;
}
