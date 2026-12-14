// Shared presentation/IPC validation only. Native signature and installation
// gates remain authoritative; these functions do not grant any trust.
const TARGET = "windows-x86_64-nsis";
const MAX_BYTES = 512 * 1024 * 1024;
const MAX_U32 = 4294967295n; // Same component bounds as the native Rust Version policy.
const VERSION = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-beta\.([1-9][0-9]*))?$/;
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
function versionParts(value, channel) {
 if (typeof value !== "string" || value.length > 64 || !["stable","beta"].includes(channel)) return null;
 const match = VERSION.exec(value);
 if (!match || match[0] !== value || Boolean(match[4]) !== (channel === "beta")) return null;
 const parts = match.slice(1,4).map(BigInt);
 if (parts.some(n => n > MAX_U32)) return null;
 if (match[4]) {
  const beta = BigInt(match[4]);
  if (beta > MAX_U32) return null;
  parts.push(beta);
 }
 return parts;
}
export function readyToCheck(status, channel) {
 return record(status) && status.supported === true && status.updater_configured === true &&
  status.package_qualified === true && status.target === TARGET &&
  status.installed_channel === channel && versionParts(status.app_version,channel) !== null;
}
// Official documentation only, not a feed, offer or automatic download.
// Never derive URLs from untrusted release metadata or a selected other channel.
export function manualDownloadGuide(status) {
 if (!record(status) || status.supported !== true || status.target !== TARGET ||
  versionParts(status.app_version,status.installed_channel) === null ||
  readyToCheck(status,status.installed_channel)) return null;
 return {channel:status.installed_channel,url:"https://github.com/mohammadrezamie/mano-studio/blob/main/docs/DOWNLOADS.md"};
}
export function validOffer(value, channel, installed) {
 if (!record(value)) return false;
 const a = versionParts(value.version,channel), b = versionParts(installed,channel);
 if (!a || !b) return false;
 const first = a.findIndex((part,i) => part !== b[i]);
 if (first < 0 || a[first] < b[first]) return false;
 return typeof value.sha256 === "string" && /^[a-f0-9]{64}$/.test(value.sha256) &&
  Number.isSafeInteger(value.size_bytes) && value.size_bytes > 0 && value.size_bytes <= MAX_BYTES &&
  typeof value.notes === "string" &&
  (value.published_at === null || typeof value.published_at === "string");
}
export function validCheckReply(status, reply) {
 const channel = status?.installed_channel;
 if (!readyToCheck(status,channel) || !record(reply) || reply.ok !== true ||
  reply.channel !== channel || reply.current_version !== status.app_version) return false;
 if (reply.available === false) return reply.code === "UP_TO_DATE" && reply.update === null;
 return reply.available === true && reply.code === "UPDATE_AVAILABLE" && validOffer(reply.update,channel,status.app_version);
}
export function validProgress(value, expectedTotal) {
 if (!record(value) || !["download","verifying","installing"].includes(value.phase) ||
  !Number.isSafeInteger(value.total) || value.total <= 0 || value.total > MAX_BYTES ||
  value.total !== expectedTotal || !Number.isSafeInteger(value.downloaded) ||
  value.downloaded < 0 || value.downloaded > value.total) return false;
 return value.phase === "download" || value.downloaded === value.total;
}
