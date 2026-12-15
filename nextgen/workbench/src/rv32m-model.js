// RV32M integer multiply/divide, M extension v2.0. All results are 32-bit words.
export const rv32mNames=Object.freeze(["MUL","MULH","MULHSU","MULHU","DIV","DIVU","REM","REMU"]);
export function executeRv32m(funct3,a,b){
 if(!Number.isInteger(funct3)||funct3<0||funct3>7||![a,b].every(v=>Number.isInteger(v)&&v>=0&&v<=0xffffffff))throw new RangeError("RV32M_OPERANDS");
 const au=BigInt(a),bu=BigInt(b),as=BigInt(a|0),bs=BigInt(b|0);
 const word=n=>Number(BigInt.asUintN(32,n));
 switch(funct3){
  case 0:return word(au*bu);
  case 1:return word((as*bs)>>32n);
  case 2:return word((as*bu)>>32n);
  case 3:return word((au*bu)>>32n);
  case 4:return b===0?0xffffffff:word(as/bs);
  case 5:return b===0?0xffffffff:word(au/bu);
  case 6:return b===0?a:word(as%bs);
  case 7:return b===0?a:word(au%bu);
 }
 throw new RangeError("RV32M_FUNCT3");
}
