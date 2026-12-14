const suffixes={asm:".asm",guided:".guided.asm",rtl:".rtl"} as const;
const deviceName=/^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[1-9¹²³])$/i;
const trimStem=(value:string)=>value.replace(/^[. ]+|[. ]+$/g,"");

function fitStem(stem:string,budget:number):string{
 let kept="",bytes=0;
 // Fit a portable UTF-8 component without cutting through a Unicode scalar.
 for(const character of stem){
  const code=character.codePointAt(0)!;
  const width=code<=0x7f?1:code<=0x7ff?2:code<=0xffff?3:4;
  if(bytes+width>budget)break;
  bytes+=width;
  kept+=character;
 }
 return trimStem(kept)||"program";
}

/** Suggest a new file, not a path. Native validation still owns the chosen destination. */
export function sourceExportName(sourceName:string,format:keyof typeof suffixes):string{
 const suffix=suffixes[format];
 const stem=trimStem(sourceName.replace(/\.[^.]+$/,"").normalize("NFC").replace(/[^\p{L}\p{N}._\- \u200c]/gu,""));
 const root=format==="guided"?trimStem(stem.replace(/\.guided$/i,"")):stem;
 const budget=255-suffix.length;
 const kept=fitStem(root,budget);
 // Clipping and trimming can turn an originally ordinary first basename into
 // a reserved one. Test the final stem; refit if adding the protective prefix.
 return (deviceName.test(kept.split(".")[0].trimEnd())?"_"+fitStem(root,budget-1):kept)+suffix;
}
