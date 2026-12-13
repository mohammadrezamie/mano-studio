export type FabricObservation={cycles:number;transfers:number;totalWait:number;prefix:{served:number[];waited:number[];granted:number;busyBanks:number}[]};
export function inspectFabricTrace(trace:unknown,requests:unknown,fabric:unknown):FabricObservation|null;
export function fabricComparison(bus:FabricObservation|null,crossbar:FabricObservation|null):{busCycles:number;crossbarCycles:number;cycleDelta:number;busTransfersPerCycle:number;crossbarTransfersPerCycle:number}|null;
