// Exact decimal-to-binary16 educational encoding; no floating-point pre-rounding.
import {decodeHalf} from "./floating-pipeline.js";
const unit=2**24;
export function inspectHalf(word){
 const x=decodeHalf(word);
 return {...x,value:x.units===null?null:x.units/unit,
  unbiasedExponent:x.exponent===31?null:Math.max(1,x.exponent)-15,
  significand:x.exponent===31?null:(x.exponent?1024+x.fraction:x.fraction)/1024,
  quietNaN:x.kind==="nan"?Boolean(x.fraction&512):null};
}
// Positive finite binary16 encodings are ordered by value. Compare exact
// integer multiples of 2^-24 against a decimal rational with BigInt.
export function encodeHalfDecimal(input){
 if(typeof input!=="string"||input.length>64)throw new RangeError("FLOAT_DECIMAL");
 const m=/^([+-]?)([0-9]{1,6})(?:\.([0-9]{1,25}))?$/.exec(input.trim());
 if(!m)throw new RangeError("FLOAT_DECIMAL");
 const frac=m[3]??"",den=10n**BigInt(frac.length),target=BigInt(m[2]+frac)*BigInt(unit),sign=m[1]==="-"?32768:0;
 if(target>=65520n*BigInt(unit)*den)return {word:sign|0x7c00,status:"overflow",tie:target===65520n*BigInt(unit)*den};
 const scaled=word=>BigInt(decodeHalf(word).units)*den;
 let low=0,high=0x7bff;
 while(low<high){const mid=Math.ceil((low+high)/2);if(scaled(mid)<=target)low=mid;else high=mid-1;}
 const lower=scaled(low);
 if(lower===target)return {word:sign|low,status:"exact",tie:false};
 if(low===0x7bff)return {word:sign|low,status:"rounded",tie:false};
 const upper=scaled(low+1),left=target-lower,right=upper-target,tie=left===right;
 const word=low+Number(left>right||(tie&&low%2===1));
 return {word:sign|word,status:word===0?"underflow-to-zero":"rounded",tie};
}
