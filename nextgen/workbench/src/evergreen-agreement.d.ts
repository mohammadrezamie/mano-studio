export function agreementKey(channel:"stable"|"beta"):string;
export function readAgreement(storage:Pick<Storage,"getItem">,channel:"stable"|"beta",text:string):boolean;
export function storeAgreement(storage:Pick<Storage,"getItem"|"setItem">,channel:"stable"|"beta",text:string):boolean;
export function nativeAgreementContext(native:boolean,protocol:string,hostname:string):boolean;
