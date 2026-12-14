function byte(n){if(!Number.isInteger(n)||n<0||n>255)throw new RangeError("Expected an unsigned byte");return n;}

export function grayEncode(n){return byte(n)^(n>>>1);}

export function grayDecode(n){let out=0;for(let g=byte(n);g;g>>>=1)out^=g;return out;}

export function bcdEncode(n){if(!Number.isInteger(n)||n<0||n>99)throw new RangeError("Expected 0–99");return (Math.floor(n/10)<<4)|(n%10);}

export function bcdDecode(n){byte(n);const tens=n>>>4,ones=n&15;return tens<=9&&ones<=9?tens*10+ones:null;}

export function popcount(n){if(!Number.isInteger(n)||n<0||n>511)throw new RangeError("Expected 0–511");let k=0;while(n){k+=n&1;n>>>=1;}return k;}

export function parityFrame(n,odd){return (byte(n)<<1)|(popcount(n)%2^Number(odd));}

export function parityValid(frame,odd){return popcount(frame)%2===Number(odd);}
