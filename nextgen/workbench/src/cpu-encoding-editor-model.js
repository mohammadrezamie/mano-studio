// Standalone bit editor: edits raw fields, never silently normalizes an encoding.
import {inspectCpuEncoding} from "./cpu-encoding-model.js";
import {assembleCpuWords} from "./cpu-assembler-model.js";
/** @param {string} source */
export function parseEncodingWord(source){
 if(typeof source!=="string"||!/^(?:0x)?[0-9a-f]{8}$/i.test(source.trim()))return null;
 return parseInt(source.trim().replace(/^0x/i,""),16)>>>0;
}
/** @param {number} word @param {number} bit */
export function toggleEncodingBit(word,bit){
 inspectCpuEncoding(word);
 if(!Number.isInteger(bit)||bit<0||bit>31)throw new RangeError("ENCODING_BIT");
 return (word^(2**bit))>>>0;
}
/** @param {number} word @param {string} field @param {number} value */
export function replaceEncodingField(word,field,value){
 const group=inspectCpuEncoding(word).groups.find(g=>g.name===field);
 if(!group||!Number.isInteger(value)||value<0||value>=2**group.width)throw new RangeError("ENCODING_FIELD");
 const mask=((2**group.width-1)*2**group.lo)>>>0;
 return ((word&~mask)|(value*2**group.lo))>>>0;
}
/** @param {string} source */
export function encodeSingleInstruction(source){
 const a=assembleCpuWords(source);
 if(a.error)return {word:null,error:a.error.code};
 if(a.words.length!==1)return {word:null,error:"single-instruction"};
 return {word:a.words[0],error:null};
}
