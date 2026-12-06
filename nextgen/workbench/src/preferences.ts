// The workbench can run with storage disabled or full. Never copy application
// documents into this fallback: it is only for small preference values.
const temporary=new Map<string,string>();

export function readPreference(key:string):string|null{
 if(temporary.has(key))return temporary.get(key)!;
 try{return localStorage.getItem(key);}catch{return null;}
}

export function writePreference(key:string,value:string):boolean{
 try{
  localStorage.setItem(key,value);
  temporary.delete(key);
  return true;
 }catch{
  temporary.set(key,value);
  return false;
 }
}
