export type CircuitOrigin = {x:number;y:number};
export const CIRCUIT_CANVAS={width:920,height:440,partWidth:100,partHeight:56};
export const CIRCUIT_POSITION_LIMIT=30_000;
export const DEFAULT_CIRCUIT_ORIGIN:CircuitOrigin={x:0,y:0};
export const CIRCUIT_X_SPAN=CIRCUIT_CANVAS.width-CIRCUIT_CANVAS.partWidth;
export const CIRCUIT_Y_SPAN=CIRCUIT_CANVAS.height-CIRCUIT_CANVAS.partHeight;

export function offsetForCircuitAxis(points:number[],span:number):number|null{
 if(!points.length)return 0;
 const low=Math.min(...points),high=Math.max(...points);
 if(high-low>span)return null;
 if(low>=0&&high<=span)return 0;
 // Center a translated layout when possible without extending the accepted
 // component coordinate range. Never translate the saved part coordinates.
 const midpoint=(low+high-span)/2;
 return Math.max(-CIRCUIT_POSITION_LIMIT,Math.min(CIRCUIT_POSITION_LIMIT-span,midpoint));
}
