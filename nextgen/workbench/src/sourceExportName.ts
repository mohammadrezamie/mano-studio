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
 let kept="",bytes=0;
 // Fit a portable UTF-8 filesystem component as well as a Windows filename.
 // Count whole scalars and reserve space for the complete extension.
 for(const character of stem){
  const code=character.codePointAt(0)!;
  const width=code<=0x7f?1:code<=0x7ff?2:code<=0xffff?3:4;
  if(bytes+width>budget)break;
  bytes+=width;
  kept+=character;
 }
 return prefix+(trimStem(kept)||"program")+suffix;
}
