import type {ButtonHTMLAttributes} from "react";

type Props=Omit<ButtonHTMLAttributes<HTMLButtonElement>,"disabled"|"type"|"aria-disabled"> & {unavailable:boolean};

/** Recorded replay is local and inert at a boundary. Keep the same button
 * focusable when a successful seek makes its own direction unavailable. */
export function ReplayBoundaryButton({unavailable,onClick,className,...props}:Props){
 return <button {...props} type="button" className={(className?className+" ":"")+"cpuReplayBoundary"}
  aria-disabled={unavailable} onClick={event=>{if(!unavailable)onClick?.(event);}}/>;
}
