"""One-time owner-directed manual publication of exact full offline Setup packages.

No execution, rebuild, Portable, historical asset replacement, or updater trust.
The actual guest observations remain missing, not passed.
"""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

from scripts.audit_guarded_offline_review import API, REPO, api, decode, need
from scripts.audit_retained_offline_candidate import (
    PINS, MAX_ARCHIVE, MAX_SMALL, MPL, TERMS, file_digest, require_fields,
    setup_name, verify_remote, verify_zip
)
from scripts.prepare_guarded_offline_review_kit import AUDITS, checked_audit

ROOT = Path(__file__).resolve().parents[1]
APPROVAL = ROOT / "release-approvals/owner-manual-offline-20261214.json"
PUBLISHER = ROOT / "docs/release-evidence/evergreen-publisher-decision-20261214.json"
OWNER_REF = "https://github.com/mohammadrezamie/mano-studio/issues/719#issuecomment-7682164681"
PUBLISHER_REF = "https://github.com/mohammadrezamie/mano-studio/issues/719#issuecomment-7680790180"
HISTORICAL = {"v1.0.0":470656723,"v1.1.0-beta.1":470929760,"v1.1.0-beta.2":480666313}

def gh(*args):
    return subprocess.check_output(["gh", *args], timeout=900)

def download(artifact, dest):
    with dest.open("xb") as out:
        subprocess.run(["gh","api",f"{API}/actions/artifacts/{artifact}/zip"],
                       stdout=out, check=True, timeout=600)

def approval(channel, pin):
    a=decode(APPROVAL.read_bytes())
    require_fields(a,{"schema":1,"scope":"owner-directed-exact-offline-manual-publication",
        "owner_instruction_ref":OWNER_REF,"publisher_assent_ref":PUBLISHER_REF,
        "manual_publication_authorized":True,"automatic_install_authorized":False,
        "ordinary_guest_acceptance_waived":True,
        **dict.fromkeys(("actual_clean_offline_install_verified","actual_runtime_present_skip_verified",
            "actual_upgrade_verified","actual_coexistence_verified","actual_rollback_verified",
            "full_data_preservation_verified","actual_application_executed_in_exact_package_review",
            "independent_legal_opinion","official_dialog_byte_identity_verified","end_user_assent"),False)})
    need(set(a["channels"])=={"stable","beta"},"Approval channel inventory")
    require_fields(a["channels"][channel],{k:pin[k] for k in ("version","artifact","head","setup_sha256")})
    p=decode(PUBLISHER.read_bytes())
    require_fields(p,{"owner_publisher_assent_recorded":True,"review_reference":PUBLISHER_REF,
        "end_user_assent":False,"automatic_install_approved":False})
    need(any(x["channel"]==channel and x["version"]==pin["version"] for x in p["channels"]),"Publisher assent version mismatch")
    return a

def matching(tag):
    pages=decode(gh("api","--paginate","--slurp",API+"/releases?per_page=100"))
    return [x for page in pages for x in page if x["tag_name"]==tag]

def historical_snapshot():
    result={}
    for tag,release_id in HISTORICAL.items():
        d=api(f"{API}/releases/{release_id}")
        need(d["tag_name"]==tag and not d["draft"] and d["prerelease"]==(tag!="v1.0.0"),"Historical release identity")
        ref=api(f"{API}/git/ref/tags/{tag}")["object"]
        result[tag]=(d["id"],ref,sorted((x["id"],x["name"],x["digest"],x["size"]) for x in d["assets"]))
    return result

def verify_release(d,pin,notes,assets,draft):
    tag="v"+pin["version"]
    require_fields(d,{"tag_name":tag,"target_commitish":pin["head"],"name":"Mano Studio "+tag,
                      "draft":draft,"prerelease":pin["channel"]=="beta"})
    # Windows writes CRLF note files; compare only normalized line endings.
    need(d["body"].replace("\r\n","\n").strip()==notes.replace("\r\n","\n").strip(),"Release notes mismatch")
    need(len(d["assets"])==len(assets),"Release asset count")
    actual={x["name"]:(x["size"],x["digest"],x["state"]) for x in d["assets"]}
    need(actual=={k:(n,"sha256:"+h,"uploaded") for k,(n,h) in assets.items()},"Release asset mismatch")

def release_notes(pin):
    tag="v"+pin["version"]
    intro=("Stable security-maintenance update." if pin["channel"]=="stable" else
           "Beta prerelease: product and security updates retained; replaces the runtime-dependent Beta 2 packaging route with a full offline Setup.")
    return f"""# Mano Studio {tag}

{intro}

**Windows x64 full offline Setup — manual download only.** The exact package includes the Microsoft Edge WebView2 Evergreen Standalone Installer. Setup is designed to reuse a suitable installed runtime or install the bundled runtime locally after required user consent. No separate Python, Node.js or Qt installation is needed. No new Portable package is offered.

**Unsigned:** Windows may display reputation or publisher warnings. Verify the SHA-256 checksum against this official GitHub release. A checksum proves integrity, not independent publisher identity. Keep Windows protections enabled. The in-app automatic installer remains disabled.

**Owner-directed publication with incomplete acceptance:** exact package, source tree, embedded application, bundled Microsoft runtime, agreement and MPL source bytes were independently audited; synthetic prerequisite decisions and agreement refusal/cancellation checks passed. Actual installation and launch of this exact corrected package on a disconnected machine with missing runtime, actual runtime-present skip, upgrade, coexistence, rollback and complete settings/data preservation were not verified. The owner explicitly authorized manual publication without waiting for those additional observations. Save open work and back up documents/settings before upgrade; use a test machine for first installation if practical. Keep existing Gen 1 installations. No unsaved-draft recovery guarantee.

The Microsoft runtime is separate and may perform its own updating and diagnostic reporting. Its applicable terms must be reviewed by the user; no automatic assent is provided. Publisher assent was recorded; no independent legal opinion or independently retrieved official dialog byte identity is claimed. See the bundled agreement and [runtime privacy and distribution notes](https://github.com/{REPO}/blob/main/docs/WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md).

- Source: {pin['head']} (exact tree {pin['tree']})
- [Candidate workflow](https://github.com/{REPO}/actions/runs/{pin['run']})
- [Independent byte audit](https://github.com/{REPO}/actions/runs/49171673107)
- [Owner manual-publication instruction]({OWNER_REF})
- Setup SHA-256: {pin['setup_sha256']}

The release includes the original MPL corresponding-source archive, the embedded agreement, checksum and qualification record. Historical releases remain unchanged.
"""

def publish(channel, seven):
    pin=decode(PINS.read_bytes())[channel]
    need(pin["channel"]==channel,"Wrong channel")
    a=approval(channel,pin)
    verify_remote(pin)
    record=decode(AUDITS.read_bytes())["channels"][channel]
    tag="v"+pin["version"]
    historical=historical_snapshot()
    latest=api(API+"/releases/latest")["tag_name"]
    need(latest in ("v1.0.0","v1.0.1"),"Unexpected Stable latest")
    with tempfile.TemporaryDirectory(prefix="mano-manual-release-") as tmp:
        root=Path(tmp)
        download(pin["artifact"],root/"candidate.zip")
        download(record["artifact_id"],root/"audit.zip")
        raw=checked_audit(root/"audit.zip",record,pin)
        assets_dir=root/"assets"
        assets_dir.mkdir()
        setup=verify_zip(root/"candidate.zip",pin,assets_dir)
        # Extract the already-audited notice and corresponding-source member only.
        members=root/"members";members.mkdir()
        subprocess.run([seven,"e",str(setup),"-r","-y","-o"+str(members),"*"+MPL,"*"+TERMS],
                       check=True,capture_output=True,timeout=300)
        need({p.name for p in members.iterdir()}=={MPL,TERMS},"Unexpected notice inventory")
        for name,key in ((MPL,"mpl_sha256"),(TERMS,"agreement_sha256")):
            need(file_digest(members/name,MAX_SMALL)[1]==pin[key],"Notice or source digest mismatch")
            (members/name).replace(assets_dir/name)
        (assets_dir/(setup.name+".sha256")).write_bytes((pin["setup_sha256"]+"  "+setup.name+"\n").encode("ascii"))
        (assets_dir/"qualification.json").write_text(json.dumps({
            "schema":1,"scope":"owner-directed-manual-release-with-disclosed-incomplete-acceptance",
            "channel":channel,"version":pin["version"],"source_commit":pin["head"],
            "source_checkout":pin["checkout"],"source_tree":pin["tree"],
            "owner_publication_decision":a,"original_independent_byte_audit":decode(raw),
            "unsigned_manual_only":True,"automatic_install_approved":False,
            "actual_offline_install_verified":False,"actual_upgrade_verified":False
        },indent=2)+"\n",encoding="utf-8")
        files=sorted(assets_dir.iterdir())
        need({p.name for p in files}=={setup.name,setup.name+".sha256",MPL,TERMS,"qualification.json"},"Wrong public inventory")
        assets={p.name:file_digest(p,MAX_ARCHIVE) for p in files}
        notes=release_notes(pin)
        note_path=root/"notes.md";note_path.write_bytes(notes.encode("utf-8"))
        rows=matching(tag)
        refs=api(API+"/git/matching-refs/tags/"+tag)
        existing=[x for x in refs if x["ref"]=="refs/tags/"+tag]
        if rows:
            need(len(rows)==1,"Ambiguous target release")
            d=api(f"{API}/releases/{rows[0]['id']}")
            verify_release(d,pin,notes,assets,d["draft"])
            if existing:
                need(len(existing)==1 and existing[0]["object"]=={"type":"commit","sha":pin["head"],"url":existing[0]["object"]["url"]},"Existing tag mismatch")
        else:
            need(not existing,"Existing tag; never overwrite")
            flags=["--prerelease","--latest=false"] if channel=="beta" else ["--latest=false"]
            gh("release","create",tag,"--repo",REPO,"--draft","--target",pin["head"],
               "--title","Mano Studio "+tag,"--notes-file",str(note_path),*flags,*map(str,files))
            rows=matching(tag)
            need(len(rows)==1,"Draft not found")
            d=api(f"{API}/releases/{rows[0]['id']}")
            verify_release(d,pin,notes,assets,True)
        need(historical_snapshot()==historical,"Historical releases changed")
        if d["draft"]:
            patch=root/"publish.json"
            patch.write_text(json.dumps({"draft":False,"prerelease":channel=="beta",
                                         "make_latest":"true" if channel=="stable" else "false"}),encoding="utf-8")
            d=decode(gh("api","--method","PATCH",f"{API}/releases/{d['id']}","--input",str(patch)))
        verify_release(d,pin,notes,assets,False)
        ref=api(f"{API}/git/ref/tags/{tag}")["object"]
        require_fields(ref,{"type":"commit","sha":pin["head"]})
        need(historical_snapshot()==historical,"Historical releases changed")
        need(api(API+"/releases/latest")["tag_name"]==(tag if channel=="stable" else latest),"Incorrect Latest channel")
        # Read back actual release asset bytes, not just digest metadata.
        readback=root/"readback";readback.mkdir()
        gh("release","download",tag,"--repo",REPO,"--pattern","*","--dir",str(readback))
        need({p.name for p in readback.iterdir()}==set(assets),"Public download inventory mismatch")
        for name,expected in assets.items():
            need(file_digest(readback/name,MAX_ARCHIVE)==expected,"Published bytes differ: "+name)
        print(json.dumps({"channel":channel,"version":pin["version"],"release_id":d["id"],
                          "public_url":d["html_url"],"source":pin["head"],"assets":assets,
                          "public_readback_verified":True,"automatic_install_approved":False},indent=2))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--channel",choices=("stable","beta"),required=True)
    p.add_argument("--seven",required=True)
    args=p.parse_args()
    publish(args.channel,args.seven)
