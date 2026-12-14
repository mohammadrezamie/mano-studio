export function readyToCheck(status:unknown,channel:unknown):boolean;
export function validOffer(value:unknown,channel:unknown,installed:unknown):boolean;
export function validCheckReply(status:unknown,reply:unknown):boolean;
export function validProgress(value:unknown,expectedTotal:unknown):boolean;

export function manualDownloadGuide(status:unknown):{channel:"stable"|"beta";url:string}|null;
