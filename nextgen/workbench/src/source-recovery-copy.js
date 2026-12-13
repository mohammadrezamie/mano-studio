// Explicit, local, cross-session recovery copies; never an automatic document save.
export const RECOVERY_LIMIT=1024*1024;
const NAME_LIMIT=1024, RECORD_LIMIT=(RECOVERY_LIMIT+NAME_LIMIT)*6+512;
const kinds=["rtl","asm","cpu"];
export function recoveryKey(kind){
 if(!kinds.includes(kind))throw Error("Invalid recovery kind");
 return "mano.classroom.recovery-copy.v1."+kind;
}
export function recoveryBytes(text){
 if(typeof text!=="string")return Infinity;
 if(text.length>RECOVERY_LIMIT)return text.length;
 let size=0;
 for(const ch of text){
  const n=ch.codePointAt(0);
  size+=n<=0x7f?1:n<=0x7ff?2:n<=0xffff?3:4;
  if(size>RECOVERY_LIMIT)return size;
 }
 return size;
}
const nameAllowed=name=>typeof name==="string"&&name.length<=NAME_LIMIT&&name!=="."&&name!==".."&&!/[/\\\u0000-\u001f\u007f]/.test(name);
export function createRecoveryCopy(kind,draft,modes,savedAt){
 if(!kinds.includes(kind)||!draft||typeof draft.source!=="string"||recoveryBytes(draft.source)>RECOVERY_LIMIT||!nameAllowed(draft.sourceName)||!modes.includes(draft.mode)||!Number.isSafeInteger(savedAt)||savedAt<0||savedAt>8640000000000000)return null;
 return {version:1,kind,source:draft.source,mode:draft.mode,sourceName:draft.sourceName,savedAt};
}
export function decodeRecoveryCopy(raw,kind,modes){
 if(typeof raw!=="string"||raw.length>RECORD_LIMIT)return null;
 try{
  const value=JSON.parse(raw);
  if(!value||Array.isArray(value)||Object.keys(value).length!==6||!["version","kind","source","mode","sourceName","savedAt"].every(k=>Object.hasOwn(value,k))||value.version!==1||value.kind!==kind)return null;
  const copy=createRecoveryCopy(kind,value,modes,value.savedAt);
  // Only accept records produced by our writer. Canonical encoding also rejects
  // duplicate fields, alternate shapes and whitespace-corrupted records.
  return copy&&JSON.stringify(copy)===raw?copy:null;
 }catch{return null;}
}
export function readRecoveryCopy(storage,kind,modes){
 try{
  const raw=storage.getItem(recoveryKey(kind));
  if(raw===null)return {status:"missing",raw:null,copy:null};
  const copy=decodeRecoveryCopy(raw,kind,modes);
  return {status:copy?"ready":"invalid",raw,copy};
 }catch{return {status:"unavailable",raw:null,copy:null};}
}
export function changeRecoveryCopy(storage,kind,modes,expectedRaw,next){
 try{
  const key=recoveryKey(kind),observed=storage.getItem(key);
  if(observed!==expectedRaw)return "conflict";
  if(next!==null){
   // Never silently overwrite damaged or unknown-format data.
   if(observed!==null&&!decodeRecoveryCopy(observed,kind,modes))return "invalid";
   const validated=createRecoveryCopy(kind,next,modes,next.savedAt);
   if(!validated||next.kind!==kind||next.version!==1)return "invalid";
   const raw=JSON.stringify(validated);
   storage.setItem(key,raw);
   return storage.getItem(key)===raw?"ok":"unavailable";
  }
  storage.removeItem(key);
  return storage.getItem(key)===null?"ok":"unavailable";
 }catch{return "unavailable";}
}
export function sameRecoverySource(a,b){
 return !!a&&!!b&&a.source===b.source&&a.mode===b.mode&&a.sourceName===b.sourceName;
}
