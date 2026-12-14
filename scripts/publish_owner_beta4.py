"""Publish the explicitly approved, independently audited exact Beta 4 only."""
import argparse
import json
from pathlib import Path
import tempfile

from scripts.audit_beta4_refresh_review import PINS, validate_pins
from scripts.audit_beta4_review import download_artifact
from scripts.audit_guarded_offline_review import API, REPO, api, decode, need
from scripts.audit_retained_offline_candidate import MAX_ARCHIVE, MPL, TERMS, file_digest, require_fields
from scripts.publish_owner_offline_20261214 import gh, matching, verify_release
from scripts.stage_beta4_refresh_payload import AUDIT_ARTIFACT, AUDIT_RUN, AUDIT_SHA256, stage

ROOT = Path(__file__).resolve().parents[1]
APPROVAL = ROOT / "release-approvals/beta4-owner-manual-publication.json"
TAG = "v1.1.0-beta.4"
OWNER_REF = "https://github.com/mohammadrezamie/mano-studio/pull/796#issuecomment-7716948109"


def validate_approval(a, pin):
    require_fields(a, {"schema": 1, "scope": "exact-beta4-owner-manual-publication",
        "owner_reference": OWNER_REF, "channel": "beta", "version": pin["version"],
        "head": pin["head"], "artifact": pin["artifact"], "setup_sha256": pin["setup_sha256"],
        "audit_artifact": AUDIT_ARTIFACT, "audit_sha256": AUDIT_SHA256,
        "publisher_assent_recorded": True, "manual_publication_authorized": True,
        "ordinary_guest_acceptance_waived": True, "automatic_install_authorized": False,
        "signpath_accepted": False, "actual_offline_install_verified": False,
        "actual_runtime_present_skip_verified": False, "actual_upgrade_verified": False,
        "actual_coexistence_verified": False, "actual_rollback_verified": False,
        "full_data_preservation_verified": False, "end_user_assent": False})
    return a


def snapshot():
    pages = decode(gh("api", "--paginate", "--slurp", API+"/releases?per_page=100"))
    result = {}
    for page in pages:
        for d in page:
            if d["tag_name"] == TAG:
                continue
            if d["draft"]:
                continue
            ref = api(API+"/git/ref/tags/"+d["tag_name"])["object"]
            result[d["tag_name"]] = (d["id"], d["prerelease"], ref,
                sorted((x["id"],x["name"],x["digest"],x["size"]) for x in d["assets"]))
    need(set(result) == {"v1.0.0", "v1.0.1", "v1.1.0-beta.1", "v1.1.0-beta.2", "v1.1.0-beta.3"},
         "Unexpected existing public release inventory")
    need(api(API+"/releases/latest")["tag_name"] == "v1.0.1", "Stable Latest changed")
    return result


def notes(pin):
    return f"""# Mano Studio {TAG}

Beta prerelease: interactive arithmetic, Gray/BCD/parity and Hamming/SECDED experiments, bilingual academy discovery, translator source/output navigation, classroom file recovery, keyboard-accessible dialogs and Circuit Lab file handling. The full offline package is unchanged from the audited review candidate; subsequent forward-development changes are not included.

**Windows x64 full offline Setup, manual download only.** Includes the original Microsoft-signed WebView2 Evergreen Standalone Installer. Setup is designed to reuse a suitable existing runtime or install the bundled prerequisite locally after required user consent. No external runtime download is required by this design. No new Portable package.

**Unsigned Mano Studio package:** Windows may display reputation/publisher warnings. Keep Windows security protections enabled and verify SHA-256. A checksum is not publisher authentication. No SignPath signature or endorsement is claimed; the application for free signing remains under review. Automatic installation is disabled. [Code signing policy](https://github.com/{REPO}/blob/main/docs/WINDOWS_CODE_SIGNING.md) · [Privacy policy](https://github.com/{REPO}/blob/main/PRIVACY.md) · [WebView2 runtime notice](https://github.com/{REPO}/blob/main/docs/WEBVIEW2_PRIVACY_AND_DISTRIBUTION.md).

The exact package and embedded files passed independent byte/source/metadata checks, including the Microsoft runtime signature, synthetic prerequisite decisions and actual refusal/cancellation checks. Actual disconnected installation and launch with missing runtime, runtime-present skip, upgrade, coexistence, rollback and full data preservation were not verified. The owner accepted these residual limitations for manual publication only. Save work and back up documents/settings before upgrade; use a test machine for first installation if practical. Microsoft runtime terms require user consent; no automatic assent is provided. No independent legal opinion is claimed.

- Source: {pin['head']} (tree {pin['tree']})
- [Candidate workflow](https://github.com/{REPO}/actions/runs/{pin['run']})
- [Independent byte audit](https://github.com/{REPO}/actions/runs/{AUDIT_RUN})
- [Owner decision]({OWNER_REF})
- Setup SHA-256: {pin['setup_sha256']}

The release includes the original MPL corresponding-source archive, the embedded agreement, checksum and qualification record. Historical releases remain unchanged.
"""


def publish(seven):
    pin = validate_pins(decode(PINS.read_bytes()))
    decision = validate_approval(decode(APPROVAL.read_bytes()), pin)
    before = snapshot()
    with tempfile.TemporaryDirectory(prefix="mano-beta4-publication-") as tmp:
        root = Path(tmp)
        for key, name in (("artifact","candidate.zip"),("evidence_artifact","evidence.zip")):
            download_artifact(pin[key], root/name)
        download_artifact(AUDIT_ARTIFACT, root/"audit.zip")
        staged = root/"staged"
        stage(root/"candidate.zip",root/"evidence.zip",root/"audit.zip",staged,seven,pin)
        assets_dir=staged/"payload-review-only"
        (assets_dir/"qualification.json").write_text(json.dumps({
            "schema":1,"scope":"owner-directed-manual-release-with-disclosed-incomplete-acceptance",
            "channel":"beta","version":pin["version"],"source_commit":pin["head"],
            "source_checkout":pin["checkout"],"source_tree":pin["tree"],
            "owner_publication_decision":decision,
            "original_independent_byte_audit":decode((staged/"beta4-refresh-independent-byte-audit.json").read_bytes()),
            "unsigned_manual_only":True,"automatic_install_approved":False,
            "actual_offline_install_verified":False,"actual_upgrade_verified":False
        },indent=2)+"\n",encoding="utf-8")
        files=sorted(assets_dir.iterdir())
        setup="ManoStudio-Setup-v"+pin["version"]+"-x64.exe"
        need({p.name for p in files}=={setup,setup+".sha256",TERMS,MPL,"qualification.json"},"Wrong asset inventory")
        assets={p.name:file_digest(p,MAX_ARCHIVE) for p in files}
        body=notes(pin)
        note_path=root/"notes.md";note_path.write_bytes(body.encode("utf-8"))
        rows=matching(TAG)
        refs=api(API+"/git/matching-refs/tags/"+TAG)
        existing=[x for x in refs if x["ref"]=="refs/tags/"+TAG]
        if rows:
            need(len(rows)==1,"Ambiguous target release")
            d=api(f"{API}/releases/{rows[0]['id']}")
            verify_release(d,pin,body,assets,d["draft"])
            if existing:
                need(len(existing)==1,"Ambiguous tag")
                require_fields(existing[0]["object"],{"type":"commit","sha":pin["head"]})
        else:
            need(not existing,"Existing tag; never overwrite")
            gh("release","create",TAG,"--repo",REPO,"--draft","--prerelease","--latest=false","--target",pin["head"],
               "--title","Mano Studio "+TAG,"--notes-file",str(note_path),*map(str,files))
            rows=matching(TAG);need(len(rows)==1,"Draft not found")
            d=api(f"{API}/releases/{rows[0]['id']}")
            verify_release(d,pin,body,assets,True)
        need(snapshot()==before,"Historical or Stable release changed")
        if d["draft"]:
            patch=root/"publish.json"
            patch.write_text(json.dumps({"draft":False,"prerelease":True,"make_latest":"false"}),encoding="utf-8")
            d=decode(gh("api","--method","PATCH",f"{API}/releases/{d['id']}","--input",str(patch)))
        verify_release(d,pin,body,assets,False)
        require_fields(api(API+"/git/ref/tags/"+TAG)["object"],{"type":"commit","sha":pin["head"]})
        need(snapshot()==before,"Historical or Stable release changed")
        readback=root/"readback";readback.mkdir()
        gh("release","download",TAG,"--repo",REPO,"--pattern","*","--dir",str(readback))
        need({p.name for p in readback.iterdir()}==set(assets),"Public readback inventory mismatch")
        for name,expected in assets.items():
            need(file_digest(readback/name,MAX_ARCHIVE)==expected,"Published bytes differ: "+name)
        print(json.dumps({"channel":"beta","version":pin["version"],"release_id":d["id"],
            "public_url":d["html_url"],"source":pin["head"],"assets":assets,
            "public_readback_verified":True,"automatic_install_approved":False},indent=2))


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seven",required=True)
    args=parser.parse_args()
    publish(args.seven)
