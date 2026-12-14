// Normalize only the search index, never a student's source text or project.
/** @param {string} value */
export function normalizeDiscovery(value){
 return value.normalize("NFKC").toLowerCase().replace(/[\u064a\u0649]/g,"ی").replace(/\u0643/g,"ک").replace(/[\u0660-\u0669\u06f0-\u06f9]/g,d=>String(d.charCodeAt(0)-(d.charCodeAt(0)>=0x6f0?0x6f0:0x660))).replace(/[\p{M}\u0640]/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}

/** @param {string} query @param {readonly string[]} fields */
export function matchesDiscovery(query,fields){
 const tokens=normalizeDiscovery(query).split(" ").filter(Boolean);
 const texts=fields.map(normalizeDiscovery);
 return tokens.every(token=>texts.some(text=>/^\d+$/.test(token)?text.split(" ").includes(token):text.includes(token)||(token.length>=3&&text.replace(/ /g,"").includes(token))));
}
