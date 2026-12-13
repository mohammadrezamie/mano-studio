"""Read-only exact historical guarded-payload review; never a release approval."""
import argparse
import base64
import io
import json
from pathlib import Path
import zipfile
from scripts.audit_guarded_offline_review import (
    ROOT, API, NAMES, LIMIT, need, sha, hexstr, decode, flags, verify, gh, api,
)
RECORD = ROOT / "docs/release-evidence/guarded-corrective-payload-20261213.json"
PAYLOAD = "guarded-setup-payload-review.json"
SNAPSHOT = RECORD.with_name("guarded-corrective-payload-audited-20261213.json")

def load_record():
    r=decode(RECORD.read_bytes())
    need(r["schema"]==1 and r["scope"]=="historical-guarded-engineering-review-only","Record scope")
    flags(r,(),("actual_install_verified","physical_disconnected_verified","publisher_assent","publication_approved","automatic_install_approved","production_binary_retained"))
    need(set(r["channels"])=={"stable","beta"},"Channel inventory")
    for key in ("runtime_sha256","agreement_sha256","mpl_sha256"):
        need(hexstr(r[key]),"Digest "+key)
    for c,p in r["channels"].items():
        need(p["version"]=={"stable":"1.0.1","beta":"1.1.0-beta.3"}[c],"Historical version")
        for key in ("head","base","checkout","tree"):
            need(hexstr(p[key],40),"Git digest "+key)
        for key in ("outer","setup","exe"):
            need(hexstr(p[key]),"Digest "+key)
        need(r["runtime_bytes"]<p["bytes"]<1024**3,"Size")
    return r

def unpack_current(raw,pin):
    need(len(raw)==pin["artifact_bytes"] and len(raw)<=LIMIT and sha(raw)==pin["outer"],"Archive identity")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries=z.infolist()
        names=NAMES|{PAYLOAD}
        need(len(entries)==len(names) and {e.filename for e in entries}==names,"Review inventory")
        need(sum(e.file_size for e in entries)<=LIMIT,"Expansion limit")
        for e in entries:
            need(not e.is_dir() and (e.external_attr>>16)&0o170000!=0o120000,"Invalid member")
        return {e.filename:z.read(e) for e in entries}

def validate(files,r,channel):
    p=r["channels"][channel]
    need(set(files)==NAMES|{PAYLOAD},"Payload inventory")
    result=verify({k:files[k] for k in NAMES},channel,{r["agreement_sha256"]})
    for key,val in (("setup_sha256",p["setup"]),("setup_bytes",p["bytes"]),
                    ("runtime_sha256",r["runtime_sha256"]),("runtime_bytes",r["runtime_bytes"]),
                    ("synthetic_decisions",r["synthetic_decisions_per_setup"]),
                    ("actual_refusals",r["actual_refusals_per_setup"]),("actual_cancellations",r["actual_cancellations_per_setup"])):
        need(result[key]==val,"Prior review mismatch: "+key)
    q=decode(files[PAYLOAD])
    flags(q,("completed",),("actual_application_executed","actual_terms_accepted","publication_approved","automatic_install_approved"))
    for key,val in (("schema",1),("channel",channel),("version",p["version"]),("product_name","Mano Studio Gen2"+(" Beta" if channel=="beta" else "")),
                    ("identifier","io.manostudio.gen2"+(".beta" if channel=="beta" else "")),("source_checkout",p["checkout"]),("source_tree",p["tree"]),
                    ("setup_sha256",p["setup"]),("setup_bytes",p["bytes"]),("runtime_sha256",r["runtime_sha256"]),("runtime_bytes",r["runtime_bytes"]),
                    ("file_version",p["version"]),("product_version",p["version"]),("agreement_notice_sha256",r["agreement_sha256"]),
                    ("mpl_corresponding_source_sha256",r["mpl_sha256"]),("setup_signature_status","NotSigned"),("exe_signature_status","NotSigned")):
        need(q.get(key)==val,"Payload mismatch: "+key)
    exe=q["application"]
    need(exe["exe_sha256"]==p["exe"] and type(exe["exe_bytes"]) is int and 0<exe["exe_bytes"]<100*1024**2,"Application identity")
    need(isinstance(exe["imports"],list) and len(exe["imports"])>0 and exe["imports"]==sorted(set(exe["imports"])),"Import inventory")
    need(exe["delay_imports"]==[] and exe["known_external_runtime_imports"]==[],"Unexpected dependency")
    flags(exe,("dynamic_loading_not_exhaustively_audited",),("clean_windows_prerequisites_verified",))
    return {"channel":channel,"head":p["head"],"checkout":p["checkout"],"tree":p["tree"],"run":p["run"],"artifact":p["artifact"],"archive_sha256":p["outer"],
            "member_sha256":{k:sha(v) for k,v in sorted(files.items())},"payload":q,"guard":result}

def live(r,channel):
    p=r["channels"][channel]
    run=api(f"{API}/actions/runs/{p['run']}")
    for key,val in (("head_sha",p["head"]),("head_branch",p["branch"]),("event","pull_request"),("status","completed"),("conclusion","success"),("name",p["run_name"])):
        need(run.get(key)==val,"Run mismatch: "+key)
    co=api(f"{API}/git/commits/{p['checkout']}")
    need(co["tree"]["sha"]==p["tree"] and [v["sha"] for v in co["parents"]]==[p["base"],p["head"]],"Merge checkout identity")
    a=api(f"{API}/actions/artifacts/{p['artifact']}")
    need(a["workflow_run"]["id"]==p["run"] and a["name"]==p["artifact_name"] and a["digest"]=="sha256:"+p["outer"] and a["expired"] is False and a["size_in_bytes"]==p["artifact_bytes"],"Artifact identity")
    source=api(f"{API}/contents/nextgen/workbench/src/evergreen-review.txt?ref={p['head']}")
    raw=base64.b64decode(source["content"]).replace(b"\r\n",b"\n")
    need(r["agreement_sha256"] in {sha(raw),sha(raw.replace(b"\n",b"\r\n"))},"Agreement exact source")
    return validate(unpack_current(gh("api",f"{API}/actions/artifacts/{p['artifact']}/zip"),p),r,channel)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live",action="store_true",help="Verify unexpired pinned GitHub artifacts; does not create approval")
    parser.add_argument("--output",type=Path)
    a=parser.parse_args()
    r=load_record()
    snapshot=decode(SNAPSHOT.read_bytes())
    flags(snapshot,(),("actual_install_verified","physical_disconnected_verified","publisher_assent","publication_approved","automatic_install_approved"))
    need(snapshot["schema"]==1 and snapshot["scope"]==r["scope"] and len(snapshot["reports"])==2,"Historical snapshot scope")
    for c,report in zip(("stable","beta"),snapshot["reports"]):
        pin=r["channels"][c]
        need(report["channel"]==c and report["head"]==pin["head"] and report["tree"]==pin["tree"] and report["checkout"]==pin["checkout"] and report["archive_sha256"]==pin["outer"] and report["run"]==pin["run"] and report["artifact"]==pin["artifact"],"Historical snapshot identity")
        need(set(report["member_sha256"])==NAMES|{PAYLOAD} and all(hexstr(h) for h in report["member_sha256"].values()),"Historical member inventory")
        flags(report["payload"],("completed",),("publication_approved","automatic_install_approved","actual_application_executed","actual_terms_accepted"))
        flags(report["guard"],(),("actual_missing_runtime_install_verified","actual_skip_verified","publisher_assent","publication_approved","automatic_install_approved"))
        need(report["payload"]["setup_sha256"]==pin["setup"] and report["payload"]["application"]["exe_sha256"]==pin["exe"] and report["guard"]["setup_sha256"]==pin["setup"],"Historical payload identity")
    if not a.live:
        print("Historical record and preserved audit snapshot identity checked only; no live artifact or installation verified.")
        return
    q={"schema":1,"scope":r["scope"],"reports":[live(r,c) for c in ("stable","beta")],
       "actual_install_verified":False,"physical_disconnected_verified":False,"publisher_assent":False,"publication_approved":False,"automatic_install_approved":False}
    need(q==snapshot,"Live evidence differs from preserved independent audit snapshot")
    data=json.dumps(q,indent=2)+"\n"
    if a.output:a.output.write_text(data,encoding="utf-8")
    print(data)
if __name__=="__main__":main()
