"""Independent, read-only audit of exact guarded offline Setup review reports."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PINS = ROOT / "docs/release-evidence/guarded-offline-review-pins.json"
REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
NAMES = {"setup-sha256.json", "evergreen-agreement-review.json",
         "evergreen-setup-refusal.json", "evergreen-interactive-cancel.json",
         "offline-prerequisite-review.json", "offline-nsis-listing.txt"}
DECISIONS = (
    ("","",10),("0.0.0.0","",10),("0.0.0.00","",10),("1.2.3","",10),
    ("141.0.x.2","",10),("141.0.1.2.3","",10),("141..1.2","",10),("-141.0.1.2","",10),
    ("119.99.99.99","",10),("120.0.0.0","",0),("141.0.1.2","",0),
    ("","141.0.1.2",0),("0.0.0.0","141.0.1.2",0),("bad","141.0.1.2",0),
    ("119.0.0.0","141.0.1.2",0),("141.0.1.2","bad",0),("bad","bad",10),
    ("119.0.0.0","119.0.0.1",10),
)
MODES = ("/S","/P","/UPDATE","/S /P","/S /UPDATE","/P /UPDATE")
CANCEL = ("decline","back-reenter-decline")
LIMIT = 2*1024*1024

def need(ok, reason):
    if not ok:
        raise ValueError(reason)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def hexstr(value, length=64):
    return isinstance(value,str) and re.fullmatch(r"[a-f0-9]{"+str(length)+"}",value) is not None

def pairs(items):
    result={}
    for k,v in items:
        need(k not in result, "Duplicate JSON field")
        result[k]=v
    return result

def decode(raw):
    return json.loads(raw.decode("utf-8-sig"),object_pairs_hook=pairs)

def unpack(raw, pin):
    need(0<len(raw)<=LIMIT and sha(raw)==pin["outer"],"Archive identity mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries=z.infolist()
        need(len(entries)==len(NAMES) and {e.filename for e in entries}==NAMES,"Evidence inventory mismatch")
        need(sum(e.file_size for e in entries)<=LIMIT,"Archive expansion limit")
        for e in entries:
            need(not e.is_dir() and (e.external_attr>>16)&0o170000!=0o120000,"Invalid evidence member")
        return {e.filename:z.read(e) for e in entries}

def flags(obj, yes=(), no=()):
    for k in yes:
        need(obj.get(k) is True,"Missing passed flag: "+k)
    for k in no:
        need(obj.get(k) is False,"Unexpected acceptance: "+k)

def verify(files, channel, agreement_hashes):
    need(set(files)==NAMES,"Evidence inventory mismatch")
    setup=decode(files["setup-sha256.json"])
    if isinstance(setup,list):
        need(len(setup)==1,"Ambiguous Setup hashes")
        setup=setup[0]
    h=setup.get("Hash","").lower()
    need(hexstr(h) and setup.get("Algorithm")=="SHA256","Invalid Setup hash")
    agreement=decode(files["evergreen-agreement-review.json"])
    refusal=decode(files["evergreen-setup-refusal.json"])
    cancel=decode(files["evergreen-interactive-cancel.json"])
    offline=decode(files["offline-prerequisite-review.json"])
    for q in (agreement,refusal,offline):
        need(q.get("channel")==channel,"Channel mismatch")
    for q in (refusal,cancel,offline):
        need(q.get("setup_sha256")==h,"Setup evidence mismatch")
        flags(q,("completed",),("publication_approved",))
    flags(agreement,("rendered_guard",),("publisher_assent","publication_approved"))
    need(agreement.get("agreement_sha256") in agreement_hashes,"Agreement source mismatch")
    flags(refusal,(),("publisher_assent","interactive_acceptance_verified","missing_runtime_bootstrap_verified"))
    flags(cancel,(),("publisher_assent",))
    need(type(refusal.get("schema")) is int and refusal["schema"]==1 and type(cancel.get("schema")) is int and cancel["schema"]==2,"Refusal schema mismatch")
    need(cancel.get("mode")=="actual-cancel" and cancel.get("stage")=="complete" and "failure" in cancel and cancel["failure"] is None,"Incomplete cancellation")
    need([c.get("mode") for c in refusal["cases"]]==list(MODES),"Refusal case mismatch")
    for c in refusal["cases"]:
        need(type(c.get("exit_code")) is int and c["exit_code"]==2,"Unexpected refusal exit")
        flags(c,("target_absent","sampled_registry_unchanged","synthetic_document_unchanged"))
    need([c.get("case") for c in cancel["cases"]]==list(CANCEL),"Cancellation case mismatch")
    for c in cancel["cases"]:
        flags(c,("unchecked_initially","forward_disabled","sampled_registry_unchanged","document_unchanged"),("target_created","actual_terms_accepted"))
    need(type(offline.get("schema")) is int and offline["schema"]==1,"Offline schema mismatch")
    flags(offline,("actual_runtime_member_verified",),("actual_missing_runtime_install_verified","actual_skip_verified"))
    need(type(offline.get("setup_bytes")) is int and type(offline.get("runtime_bytes")) is int and
         100*1024**2<offline["runtime_bytes"]<offline["setup_bytes"]<1024**3,"Invalid package size")
    need(hexstr(offline.get("runtime_sha256")) and hexstr(offline.get("runtime_thumbprint","").lower(),40),"Runtime identity missing")
    need(re.search(r"(^|,\s*)O=Microsoft Corporation(,|$)",offline.get("runtime_signer","")) is not None,"Unexpected runtime signer")
    cases=offline["synthetic_cases"]
    need(len(cases)==len(DECISIONS),"Missing synthetic decisions")
    for c,(m,u,result) in zip(cases,DECISIONS):
        need(c.get("machine")==m and c.get("user")==u and type(c.get("expected")) is int and
             type(c.get("actual")) is int and c["expected"]==c["actual"]==result,"Synthetic decision mismatch")
    listing=files["offline-nsis-listing.txt"].decode("utf-8-sig")
    need(len(re.findall(r"^Path = .*MicrosoftEdgeWebView2RuntimeInstaller\.exe\s*$",listing,re.I|re.M))==1,"Missing or duplicate embedded member")
    need(re.search(r"^Path = .*MicrosoftEdgeWebview2Setup\.exe\s*$",listing,re.I|re.M) is None,"Bootstrapper member present")
    return {"channel":channel,"setup_sha256":h,"setup_bytes":offline["setup_bytes"],
            "runtime_sha256":offline["runtime_sha256"],"runtime_bytes":offline["runtime_bytes"],
            "runtime_signer":offline["runtime_signer"],"runtime_thumbprint":offline["runtime_thumbprint"],
            "agreement_sha256":agreement["agreement_sha256"],"synthetic_decisions":len(cases),
            "actual_refusals":len(refusal["cases"]),"actual_cancellations":len(cancel["cases"]),
            "embedded_member_report_verified":True,"actual_missing_runtime_install_verified":False,
            "actual_skip_verified":False,"publisher_assent":False,"publication_approved":False,
            "automatic_install_approved":False}

def gh(*args):
    return subprocess.check_output(["gh",*args],timeout=60)

def api(path):
    return decode(gh("api",path))

def audit(pin, channel):
    run=api(f"{API}/actions/runs/{pin['run']}")
    need(run["head_sha"]==pin["head"] and run["head_branch"]==pin["branch"] and
         run["event"]=="pull_request" and run["status"]=="completed" and run["conclusion"]=="success" and
         run["name"]==f"Evergreen {channel} installer agreement engineering review","Unexpected run")
    a=api(f"{API}/actions/artifacts/{pin['artifact']}")
    need(a["workflow_run"]["id"]==pin["run"] and a["name"]==f"evergreen-{channel}-guarded-agreement-review-evidence" and
         a["digest"]=="sha256:"+pin["outer"] and a["expired"] is False and 0<a["size_in_bytes"]<=LIMIT,"Unexpected artifact")
    raw=gh("api",f"{API}/actions/artifacts/{pin['artifact']}/zip")
    need(len(raw)==a["size_in_bytes"],"Archive size mismatch")
    record=api(f"{API}/contents/nextgen/workbench/src/evergreen-review.txt?ref={pin['head']}")
    text=base64.b64decode(record["content"],validate=False).replace(b"\r\n",b"\n")
    result=verify(unpack(raw,pin),channel,{sha(text),sha(text.replace(b"\n",b"\r\n"))})
    return {**pin,**result}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    pins=decode(PINS.read_bytes())
    need(set(pins)=={"stable","beta"},"Channel inventory mismatch")
    reports=[audit(pins[c],c) for c in ("stable","beta")]
    result={"schema":1,"reports":reports,"publication_approved":False,"automatic_install_approved":False,
            "physical_disconnected_verified":False,"actual_install_verified":False}
    data=json.dumps(result,indent=2)+"\n"
    args.output.write_text(data,encoding="utf-8")
    print(data)

if __name__=="__main__":
    main()
