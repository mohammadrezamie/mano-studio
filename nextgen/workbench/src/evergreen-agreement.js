// Local review-state only. No publisher approval, telemetry or security boundary.
export function agreementKey(channel){
 if(channel!=="stable"&&channel!=="beta")throw Error("Unknown agreement channel");
 return "mano.evergreen.review."+channel;
}
export function readAgreement(storage,channel,text){
 try{return typeof text==="string"&&text.length>0&&storage.getItem(agreementKey(channel))===text;}catch{return false;}
}
export function storeAgreement(storage,channel,text){
 try{if(typeof text!=="string"||!text.length)return false;storage.setItem(agreementKey(channel),text);return readAgreement(storage,channel,text);}catch{return false;}
}
export function nativeAgreementContext(native,protocol,hostname){
 return native===true&&((protocol==="tauri:"&&hostname==="localhost")||(["http:","https:"].includes(protocol)&&hostname==="tauri.localhost"));
}
