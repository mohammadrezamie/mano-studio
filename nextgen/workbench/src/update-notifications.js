// Native-only, opt-in notification scheduler. No fetch, download or install.
import {readyToCheck,validCheckReply} from "./update-reply.js";
export const START_DELAY_MS = 15_000;
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function eligibleStatus(s) {
 return readyToCheck(s,s?.installed_channel) && s.automatic_checks_enabled === true;
}

export function notificationCandidate(status, result) {
 if (!eligibleStatus(status) || !validCheckReply(status,result) || result.available !== true) return null;
 return {channel:status.installed_channel,version:result.update.version};
}

export function startUpdateNotifications({enabled,invoke,schedule,cancel,readLast,writeLast,onAvailable,visible,now=Date.now,readNextCheck=()=>0,writeNextCheck=()=>{}}) {
 if (!enabled || typeof invoke !== "function") return () => {};
 let stopped = false, timer;
 const seen = new Set();
 const queue = delay => { if (!stopped) timer = schedule(tick, delay); };
 async function tick() {
  if (stopped) return;
  try {
   if (!visible()) return;
   const remaining = readNextCheck() - now();
   if (remaining > 0) return;
   writeNextCheck(now() + CHECK_INTERVAL_MS);
   const status = await invoke("update_center_status");
   if (stopped || !visible() || !eligibleStatus(status)) return;
   // Only the native, channel-bound check is called, never installation.
   const result = await invoke("check_for_update",{channel:status.installed_channel});
   if (stopped || !visible()) return;
   const candidate = notificationCandidate(status,result);
   if (!candidate) return;
   const key = candidate.channel + ":" + candidate.version;
   if (seen.has(key) || readLast(candidate.channel) === candidate.version) return;
   seen.add(key);
   onAvailable(candidate);
   writeLast(candidate.channel,candidate.version);
  } catch {
   // Offline or failed native checks are silent; a manual check remains available.
  } finally { queue(CHECK_INTERVAL_MS); }
 }
 queue(Math.max(START_DELAY_MS,readNextCheck()-now()));
 return () => { stopped = true; if (timer !== undefined) cancel(timer); };
}
