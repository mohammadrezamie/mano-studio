export type CircuitOrigin = {x:number;y:number};
export const CIRCUIT_CANVAS={width:920,height:440,partWidth:100,partHeight:56};
export type CircuitExtent = {width:number;height:number};
export const CIRCUIT_POSITION_LIMIT=30_000;
export const MAX_CIRCUIT_EXTENT:CircuitExtent={width:CIRCUIT_CANVAS.width*4,height:CIRCUIT_CANVAS.height*4};
export const DEFAULT_CIRCUIT_EXTENT:CircuitExtent={width:CIRCUIT_CANVAS.width,height:CIRCUIT_CANVAS.height};
export const DEFAULT_CIRCUIT_ORIGIN:CircuitOrigin={x:0,y:0};
export const CIRCUIT_X_SPAN=CIRCUIT_CANVAS.width-CIRCUIT_CANVAS.partWidth;
export const CIRCUIT_Y_SPAN=CIRCUIT_CANVAS.height-CIRCUIT_CANVAS.partHeight;

// Keep the arithmetic order identical for layout fitting and native file validation.
export function circuitAxisUpper(origin:number,extent:number,part:number):number{
 return origin+extent-part;
}

export function offsetForCircuitAxis(points:number[],extent:number,part:number):number|null{
 if(!points.length)return 0;
 const span=extent-part,low=Math.min(...points),high=Math.max(...points);
 if(high-low>span)return null;
 if(low>=0&&high<=span)return 0;
 // Center when it fits. Fractional positions at an exact full-frame span can
 // round the midpoint just past the first part; clamp the origin, not the parts.
 const lastOrigin=Math.min(low,CIRCUIT_POSITION_LIMIT-span);
 const centered=Math.max(-CIRCUIT_POSITION_LIMIT,Math.min(lastOrigin,(low+high-span)/2));
 if(high<=circuitAxisUpper(centered,extent,part))return centered;
 if(high<=circuitAxisUpper(lastOrigin,extent,part))return lastOrigin;
 return null;
}

export function expandedLayoutExtent(points:CircuitOrigin[]):CircuitExtent|null{
 const extentFor=(values:number[],base:number,part:number,max:number)=>{
  if(!values.length)return base;
  const span=Math.max(...values)-Math.min(...values);
  if(span<=base-part)return base;
  if(span>max-part)return null;
  return Math.min(max,Math.ceil(span+part+24));
 };
 const width=extentFor(points.map(p=>p.x),CIRCUIT_CANVAS.width,CIRCUIT_CANVAS.partWidth,MAX_CIRCUIT_EXTENT.width);
 const height=extentFor(points.map(p=>p.y),CIRCUIT_CANVAS.height,CIRCUIT_CANVAS.partHeight,MAX_CIRCUIT_EXTENT.height);
 return width===null||height===null?null:{width,height};
}
