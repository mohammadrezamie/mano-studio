// Binary16 teaching ALU. Finite operands are exact multiples of 2^-24.
import {decodeHalf} from "./floating-pipeline.js";
const U=1n<<24n,MAX=0x7bff;
const modes=["nearest","zero","up","down"];
function abs(n){return n<0n?-n:n;}
function gcd(a,b){a=abs(a);while(b){const t=a%b;a=b;b=t;}return a;}
function fraction(n,d){if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};}
function special(word,status){return {word,status,exact:null,rounding:null};}
// Compare exact rational magnitude to ordered positive finite encodings.
// At the top boundary, use conceptual next finite value 65536 for nearest
// rounding; selecting it produces infinity. Directed rounding can retain max.
function rounded(n,d,zeroSign,mode){
 const q=fraction(n,d),sign=q.n<0n||q.n===0n&&zeroSign===1?1:0,target=abs(q.n)*U;
 const exact={numerator:String(q.n),denominator:String(q.d)};
 if(!target)return {word:sign<<15,status:"exact",exact,rounding:null};
 const scaled=w=>BigInt(decodeHalf(w).units)*q.d;
 let low=0,high=MAX;
 while(low<high){const mid=(low+high+1)>>1;if(scaled(mid)<=target)low=mid;else high=mid-1;}
 const lower=scaled(low);
 if(lower===target)return {word:(sign<<15)|low,status:"exact",exact,rounding:null};
 const upperWord=low+1,upper=upperWord>MAX?65536n*U*q.d:scaled(upperWord);
 const left=target-lower,right=abs(upper-target),tie=left===right;
 const up=mode==="nearest"?(left>right||tie&&low%2===1):mode==="up"?sign===0:mode==="down"?sign===1:false;
 const magnitude=up?upperWord:low,word=(sign<<15)|magnitude;
 return {word,status:magnitude===0x7c00?"overflow-to-infinity":low===MAX?"above-finite-range":magnitude===0?"rounded-to-zero":"rounded",exact,
  rounding:{lowerWord:low,upperWord,lowerUnits:String(decodeHalf(low).units),upperUnits:upperWord>MAX?String(65536n*U):String(decodeHalf(upperWord).units),distanceLowerNumerator:String(left),distanceUpperNumerator:String(right),distanceDenominator:String(q.d*U),tie,selected:up?"upper":"lower",upperVirtual:upperWord>MAX}};
}
export function floatingAlu(op,aWord,bWord,mode){
 if(!["ADD","SUB","MUL","DIV"].includes(op)||!modes.includes(mode))throw new RangeError("FLOAT_ALU_MODE");
 // Validate before applying the SUB sign inversion; bitwise coercion must not accept invalid input.
 const a=decodeHalf(aWord),originalB=decodeHalf(bWord),b=op==="SUB"?decodeHalf(originalB.word^0x8000):originalB;
 const sign=a.sign^b.sign,inf=s=>0x7c00|(s<<15);
 if(a.kind==="nan"||b.kind==="nan")return special(0x7e00,"nan");
 if(op==="ADD"||op==="SUB"){
  if(a.kind==="infinity"&&b.kind==="infinity"&&a.sign!==b.sign)return special(0x7e00,"invalid");
  if(a.kind==="infinity"||b.kind==="infinity")return special(inf(a.kind==="infinity"?a.sign:b.sign),"infinity");
  const n=BigInt(a.units)+BigInt(b.units);
  const zeroSign=a.kind==="zero"&&b.kind==="zero"&&a.sign===b.sign?a.sign:Number(mode==="down");
  return rounded(n,U,zeroSign,mode);
 }
 if(op==="MUL"){
  if((a.kind==="infinity"&&b.kind==="zero")||(b.kind==="infinity"&&a.kind==="zero"))return special(0x7e00,"invalid");
  if(a.kind==="infinity"||b.kind==="infinity")return special(inf(sign),"infinity");
  return rounded(BigInt(a.units)*BigInt(b.units),U*U,sign,mode);
 }
 if(a.kind===b.kind&&(a.kind==="zero"||a.kind==="infinity"))return special(0x7e00,"invalid");
 if(a.kind==="infinity")return special(inf(sign),"infinity");
 if(b.kind==="infinity")return rounded(0n,1n,sign,mode);
 if(b.kind==="zero")return special(inf(sign),"divide-by-zero");
 return rounded(BigInt(a.units),BigInt(b.units),sign,mode);
}
