function bounded(n,max){if(!Number.isInteger(n)||n<0||n>max)throw new RangeError("Invalid code word");return n;}

function bit(n,p){return (n>>>(p-1))&1;}

function parity(n){let out=0;while(n){out^=n&1;n>>>=1;}return out;}

export function syndrome(word){bounded(word,255);let s=0;for(let p=1;p<=7;p++)if(bit(word,p))s^=p;return s;}

export function hammingEncode(data,extended=true){bounded(data,15);let word=0;[3,5,6,7].forEach((p,i)=>{word|=((data>>>i)&1)<<(p-1);});const s=syndrome(word);for(const p of [1,2,4])if(s&p)word|=1<<(p-1);return extended?word|(parity(word)<<7):word;}

export function hammingDecode(word,extended=true){bounded(word,extended?255:127);const s=syndrome(word),odd=extended?parity(word):null;let position=0,status="no-error-indicated",corrected=word;if(extended){if(s!==0&&odd===0){status="detected-uncorrectable";corrected=null;}else if(odd===1){position=s||8;status="corrected-assuming-single";}}else if(s!==0){position=s;status="corrected-assuming-single";}if(position)corrected=word^(1<<(position-1));const data=corrected===null?null:[3,5,6,7].reduce((n,p,i)=>n|(bit(corrected,p)<<i),0);return {syndrome:s,overallOdd:odd,position,status,corrected,data};}
