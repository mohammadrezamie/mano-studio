"""Read-only independent evidence acceptance; never grants release approval."""
import argparse
import json
from pathlib import Path
from publish_gen2_v1 import gh, read_zip, need, digest

API = "repos/mohammadrezamie/mano-studio"
PLAN = Path(__file__).resolve().parents[1] / "release-approvals/december-evidence-input.json"
FILE_HASH = "ff2aae899ba2684474665feab134706710a4edf68b04e161e98afedd73cccb06"

def api(path):
    return json.loads(gh("api", API + path))

def flags(report, yes=(), no=()):
    for key in yes:
        need(report.get(key) is True, "Missing passed gate: " + key)
    for key in no:
        need(report.get(key) is False, "Unexpected acceptance claim: " + key)

def verify_report(p, e, q):
    need(e["tag"] == p["tag"] and e["candidate_head"] == p["head"] and e["tree"] == p["tree"], "Wrong source identity")
    need(e["artifact_id"] == p["artifact_id"] and e["artifact_sha256"] == p["artifact_sha256"], "Wrong package identity")
    setup = "ManoStudio-Setup-" + p["tag"] + "-x64.exe"
    need(e["assets"][setup] == p["setup"], "Wrong Setup hash")
    flags(e, no=("publication_approved", "automatic_install_approved"))
    flags(q, yes=("interactive_save_as_performed",), no=("rollback_verified",) if p["lane"] == "stable" and not p.get("runtime_review") else ())
    need(q.get("phase") == "complete" and "primary_error" in q and q["primary_error"] is None and "cleanup_error" in q and q["cleanup_error"] is None, "Incomplete native review")
    n = q["native_save"]
    flags(n, yes=("guided_instruction_bytes_verified","localized_warning_bytes_verified","persian_filename_verified","cancel_preserves_file","overwrite_confirmed_and_verified"), no=("publication_approved",))
    need(n["language"] == "fa" and n["file_bytes"] == 554 and n["file_sha256"] == FILE_HASH, "Wrong exact Persian output")
    if p["lane"] == "stable":
        need(e["candidate_exe_sha256"] == p["exe"] and q["upgraded_exe_sha256"] == p["exe"] and q["candidate_setup_sha256"] == p["setup"], "Wrong Stable binary")
        need(q["previous_version"] == "1.0.0" and q["candidate_version"] == "1.0.1" and q["previous_setup_sha256"] == e["prior"]["stable"]["setup_sha256"] and q["previous_exe_sha256"] == e["prior"]["stable"]["exe_sha256"], "Wrong prior Stable")
        flags(q, yes=("previous_smoke","in_place_upgrade","sampled_settings_preservation_verified","external_saved_file_preserved","uninstall_passed","localized_smoke_not_repeated"), no=("public_release_approved","settings_preservation_verified","unsaved_draft_preservation_verified","disconnected_vm_performed","missing_webview2_performed"))
        if p.get("runtime_review"):
            flags(q, yes=("rollback_verified","rollback_preferences_sampled","rollback_export_preserved"))
            need(q["rollback_method"] == "manual uninstall candidate then reinstall exact public Stable 1.0.0", "Unexpected Stable rollback method")
    elif p["lane"] == "beta":
        need(e["beta2_exe_sha256"] == p["exe"] and q["candidate_head"] == p["head"] and q["source_tree"] == p["tree"] and q["beta2_setup_sha256"] == p["setup"], "Wrong Beta binary")
        need(q["stable_setup_sha256"] == e["prior"]["stable"]["setup_sha256"] and q["beta1_setup_sha256"] == e["prior"]["beta1"]["setup_sha256"], "Wrong prior release")
        flags(q, yes=("prior_coexistence_passed","beta_upgrade_passed","stable_unchanged_after_upgrade","beta2_uninstall_preserves_stable","beta_uninstall_preserves_stable","external_document_bytes_preserved","sampled_settings_isolation_verified","sampled_settings_upgrade_verified","rollback_verified","rollback_preferences_sampled","rollback_export_preserved","cleanup_passed"), no=("publication_approved","settings_isolation_verified","clean_missing_runtime_performed","disconnected_vm_performed","gen1_migration_performed"))
        need(q["rollback_method"] == "manual uninstall candidate then reinstall exact prior Beta1", "Unexpected rollback method")
    else:
        raise ValueError("Unknown lane")
    return {"tag":p["tag"],"candidate_head":p["head"],"setup_sha256":p["setup"],"exe_sha256":p["exe"],"review_run":p["review_run"],"review_artifact":p["review_artifact"],"review_archive_sha256":p["review_sha256"],"native_persian_verified":True,"sampled_preferences_verified":True,"manual_rollback_verified":q["rollback_verified"],"full_settings_verified":False,"disconnected_verified":False,"publication_approved":False,"automatic_install_approved":False}

def verify_runtime(p, q):
    need(q["candidate_head"] == p["head"] and q["source_tree"] == p["tree"] and q["candidate_artifact"] == p["artifact_id"] and q["setup_sha256"] == p["setup"], "Runtime evidence source mismatch")
    need(q["setup_signature_status"] == "NotSigned" and q["signature_status"] == "Valid", "Unexpected signer status")
    need(q["runtime_sha256"] == "00e9d4b9a1fc262393234092f4aa5ec565479caed2801d2df01634a7429674eb" and q["runtime_bytes"] == 295406344, "Unexpected embedded runtime identity")
    need("O=Microsoft Corporation" in q["signer_subject"] and q["timestamp_subject"], "Missing Microsoft signature or timestamp")
    flags(q, yes=("same_bytes_as_reviewed_beta2_runtime",), no=("runtime_executed","clean_missing_runtime_performed","disconnected_vm_performed","redistribution_approved","publication_approved"))
    return {"runtime_sha256":q["runtime_sha256"],"microsoft_signature_verified":True,"same_as_beta2":True,"publisher_signature_verified":False,"redistribution_approved":False}

def collect(p):
    r = api("/actions/runs/" + str(p["review_run"]))
    need(r["head_sha"] == p["review_head"] and r["name"] == p["review_name"] and r["event"] == "pull_request" and r["head_repository"]["full_name"] == "mohammadrezamie/mano-studio" and r["status"] == "completed" and r["conclusion"] == "success", "Wrong review run")
    a = api("/actions/artifacts/" + str(p["review_artifact"]))
    need(a["name"] == p["review_artifact_name"] and a["workflow_run"]["id"] == p["review_run"] and a["expired"] is False and a["digest"] == "sha256:" + p["review_sha256"] and 0 < a["size_in_bytes"] <= 1048576, "Wrong review artifact")
    raw = gh("api", API + "/actions/artifacts/" + str(p["review_artifact"]) + "/zip")
    need(len(raw) <= 1048576 and digest(raw) == p["review_sha256"], "Archive SHA256 mismatch")
    expected = {"evidence.json", p["report"]}
    if p.get("runtime_review"):
        expected |= {"runtime-review/runtime-identity.json","runtime-review/nsis-listing.txt"}
    files = read_zip(raw, expected)
    need(all(len(v) <= 1048576 for v in files.values()), "Oversize report")
    result = verify_report(p, json.loads(files["evidence.json"].decode("utf-8-sig")), json.loads(files[p["report"]].decode("utf-8-sig")))
    if p.get("runtime_review"):
        result["runtime"] = verify_runtime(p, json.loads(files["runtime-review/runtime-identity.json"].decode("utf-8-sig")))
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    plan = json.loads(PLAN.read_text())
    need([p["lane"] for p in plan] == ["stable","beta","stable"] and plan[2].get("runtime_review") is True, "Wrong review lanes")
    result = {"schema":1,"evidence":[collect(p) for p in plan],"publication_approved":False,"automatic_install_approved":False,"remaining":["applicable Evergreen redistribution terms","clean disconnected missing-runtime bootstrap","full data preservation and final authenticity review"]}
    with args.out.open("x", encoding="utf-8") as file:
        json.dump(result,file,indent=2);file.write("\n")
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
