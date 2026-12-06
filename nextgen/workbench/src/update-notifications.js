// Native-only, opt-in notification scheduler. No fetch, download or install.
export const START_DELAY_MS = 15_000;
export const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function eligibleStatus(s) {
 return s?.supported === true && s.updater_configured === true &&
  s.package_qualified === true && s.automatic_checks_enabled === true &&
  (s.installed_channel === "stable" || s.installed_channel === "beta");
}

export function notificationCandidate(status, result) {
 if (!eligibleStatus(status) || result?.ok !== true || result.available !== true ||
  result.code !== "UPDATE_AVAILABLE" || result.channel !== status.installed_channel ||
  result.current_version !== status.app_version) return null;
 const v = result.update?.version;
 if (typeof v !== "string" || v.length > 64 ||
  !/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-beta\.[1-9][0-9]*)?$/.test(v) ||
  v === status.app_version || (v.includes("-beta.") !== (status.installed_channel === "beta"))) return null;
 // Version monotonicity and artifact authenticity remain native responsibilities.
 return {channel:status.installed_channel,version:v};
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
