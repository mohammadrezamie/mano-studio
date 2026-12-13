"""Verify consistency of two operator-driven guest reports; never approve release."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from scripts.audit_guarded_offline_review import decode, need, hexstr

LIMIT=128*1024
STAGES=("preflight","install-before","install-after","first-use-before","first-use-after",
        "native-smoke-before","native-smoke-after","uninstall-before","uninstall-after","complete")
IDENTITY=("channel","version","candidate_head","source_tree","candidate_artifact_id","setup_sha256","runtime_sha256","agreement_sha256","review_reference")
FIXTURE=hashlib.sha256(b"AC <- 0").hexdigest()
TRUE=("non_admin_token_observed","install_passed","native_smoke_passed","uninstall_passed","first_use_operator_reported")
FALSE=("external_observer_reviewed","publisher_assent_verified","publication_approved","automatic_install_approved")

def read(path,limit):
    with path.open("rb") as f:raw=f.read(limit+1)
    need(0<len(raw)<=limit,"Evidence size limit")
    return raw

def snapshot(s, present):
    need(isinstance(s,dict) and set(s)=={"registrations","binaries","directories"},"Invalid runtime snapshot")
    regs,bins,dirs=s["registrations"],s["binaries"],s["directories"]
    need(type(dirs) is int and isinstance(regs,list) and isinstance(bins,list),"Invalid runtime snapshot fields")
    if not present:
        need(not regs and not bins and dirs==0,"Runtime must genuinely be absent")
        return
    need(1<=len(regs)<=4 and 1<=len(bins)<=64 and 1<=dirs<=3,"Missing runtime")
    versions=set()
    for r in regs:
        v=r.get("version")
        need(isinstance(v,str) and re.fullmatch(r"[0-9]{1,10}(?:\.[0-9]{1,10}){3}",v) and any(int(x) for x in v.split(".")),"Invalid runtime registration")
        need(isinstance(r.get("key"),str) and r["key"].endswith("{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),"Unexpected runtime registration key")
        versions.add(v)
    for b in bins:
        need(hexstr(b.get("sha256")) and isinstance(b.get("root"),str) and isinstance(b.get("last_write_utc"),str) and isinstance(b.get("version"),str),"Missing actual runtime binary evidence")
    need(any(b["version"] in versions for b in bins),"No matching runtime executable")

def verify_manifest(raw):
    need(0<len(raw)<=32768,"Manifest size")
    m=decode(raw)
    need(type(m.get("schema")) is int and m["schema"]==1 and m.get("scope")=="operator-reviewed-production-offline-guest","Manifest scope")
    for flag in ("production_agreement_reviewed","manual_guest_test_authorized"):
        need(m.get(flag) is True,"Missing separate review record")
    need(m.get("publication_approved") is False and type(m.get("native_package_assertion")) is bool,"Unexpected authorization")
    need(m.get("channel") in ("stable","beta") and isinstance(m.get("version"),str),"Invalid channel")
    suffix=r"-beta\.[1-9][0-9]*" if m["channel"]=="beta" else ""
    need(re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+"+suffix,m["version"]) is not None,"Invalid version")
    need(m["version"] not in ("1.0.0","1.1.0-beta.1","1.1.0-beta.2"),"Historical version cannot be reused")
    for key in ("setup_sha256","exe_sha256","runtime_sha256","agreement_sha256"):need(hexstr(m.get(key)),"Missing manifest "+key)
    for key in ("candidate_head","source_tree"):need(hexstr(m.get(key),40),"Missing manifest "+key)
    need(type(m.get("candidate_artifact_id")) is int and m["candidate_artifact_id"]>0,"Invalid artifact")
    need(isinstance(m.get("review_reference"),str) and re.fullmatch(r"https://github\.com/mohammadrezamie/mano-studio/(issues|pull)/[1-9][0-9]*",m["review_reference"]),"Missing review reference")
    return m

def verify(raw, m, manifest_hash, state):
    need(0<len(raw)<=LIMIT,"Report size")
    q=decode(raw)
    need(type(q.get("schema")) is int and q["schema"]==3 and q.get("initial_runtime")==state,"Report identity")
    need(q.get("manifest_sha256")==manifest_hash and all(q.get(k)==m[k] for k in IDENTITY),"Candidate evidence mismatch")
    need(type(q.get("candidate_artifact_id")) is int,"Artifact ID type")
    need(q.get("expected_exe_sha256")==q.get("installed_exe_sha256")==m["exe_sha256"] and q.get("installed_notice_sha256")==m["agreement_sha256"],"Installed identity mismatch")
    need(q.get("registered_version")==m["version"] and q.get("phase")=="complete" and "error" in q and q["error"] is None,"Incomplete acceptance")
    for k in TRUE:need(q.get(k) is True,"Missing observed flag: "+k)
    for k in FALSE:need(q.get(k) is False,"Unexpected approval: "+k)
    need(q.get("external_fixture_before")==q.get("external_fixture_after")==FIXTURE,"External file mismatch")
    need(isinstance(q.get("snapshot_id"),str) and re.fullmatch(r"[A-Za-z0-9_.-]{8,100}",q["snapshot_id"]),"Missing snapshot ID")
    need(isinstance(q.get("vm_manufacturer"),str) and isinstance(q.get("vm_model"),str) and re.search(r"Virtual Machine|VMware|VirtualBox|QEMU|KVM|Parallels",q["vm_manufacturer"]+" "+q["vm_model"],re.I),"Guest identity")
    need(isinstance(q.get("windows_build"),str) and re.fullmatch(r"[0-9]+(?:\.[0-9]+){2,3}",q["windows_build"]),"Windows version")
    checks=q.get("network_checks")
    need(isinstance(checks,list) and len(checks)==len(STAGES),"Network snapshot count")
    for row,stage in zip(checks,STAGES):
        need(row.get("stage")==stage and all(type(row.get(k)) is int and row[k]==0 for k in ("up_adapters","default_routes")),"Network observation failed")
    snapshot(q["runtime_before"],state=="present")
    snapshot(q["runtime_after_install"],True)
    snapshot(q["runtime_after_uninstall"],True)
    need(q["runtime_after_install"]==q["runtime_after_uninstall"],"Shared runtime changed during uninstall")
    if state=="present":
        need(q["runtime_before"]==q["runtime_after_install"],"Existing runtime changed")
    need(q.get("operator_observed_branch")==("SKIPPED" if state=="present" else "INSTALLED"),"Missing operator branch observation")
    return {"snapshot_id":q["snapshot_id"],"initial_runtime":state,"report_sha256":hashlib.sha256(raw).hexdigest(),
            "self_report_consistent":True,"network_snapshot_count":len(checks),"independent_process_trace_reviewed":False,
            "external_hypervisor_evidence_reviewed":False,"publication_approved":False}

def verify_pair(manifest, present, absent):
    m=verify_manifest(manifest)
    h=hashlib.sha256(manifest).hexdigest()
    reports=[verify(present,m,h,"present"),verify(absent,m,h,"absent")]
    need(reports[0]["snapshot_id"]!=reports[1]["snapshot_id"],"Independent snapshots required")
    return {"schema":3,"manifest_sha256":h,"reports":reports,"offline_gate_approved":False,
            "publisher_assent_verified":False,"publication_approved":False,"automatic_install_approved":False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("manifest","present","absent"):p.add_argument("--"+k,type=Path,required=True)
    a=p.parse_args()
    print(json.dumps(verify_pair(read(a.manifest,32768),read(a.present,LIMIT),read(a.absent,LIMIT)),indent=2))

if __name__=="__main__":main()
