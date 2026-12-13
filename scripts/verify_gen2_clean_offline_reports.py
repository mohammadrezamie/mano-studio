"""Read-only reviewer for clean-offline guest reports. Never grants release approval."""
import argparse
import hashlib
import json
import re
from pathlib import Path

SPECS = {
    "stable": ("1.0.1", "3a75c796d972e60a9c43f4604350f97c568194df",
        "c32983187959a8613ccf6da0966198f4e8297c7f61e2a5fde9c22af32f3748f4",
        "7f4f1e954e8f643a70aa130483f022dcea5701b3ee59e2c22294de7aab0af174"),
    "beta": ("1.1.0-beta.2", "ed8e2752e3795ece254f13d7ff075404ea9ec755",
        "b6b5c28b2947e5ce77ba257ba962b17f63d038f3390f3b9f5e160fa07c8dfef9",
        "0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7"),
}
PROVENANCE = {
    "stable": ("a4955f35a93b4422ff44e768e7018fa68a9bfa61", 16645148990),
    "beta": ("4b95dc9184072e8eda75de9a4e059e3e5fe31c1a", 16644522670),
}
NETWORK_STAGES = ("preflight", "install-before", "install-after", "native-smoke-before",
    "native-smoke-after", "uninstall-before", "uninstall-after", "complete")
TRUE_FLAGS = ("guest_operator_attested", "non_elevated_token", "admin_group_absent_from_token",
    "network_snapshots_only", "runtime_absent_before",
    "runtime_registry_after_verified", "offline_checks_passed", "install_passed",
    "native_smoke_passed", "uninstall_passed", "external_fixture_preserved",
    "missing_runtime_bootstrap_performed")
FALSE_FLAGS = ("publication_approved", "automatic_install_approved")
FIXTURE_HASH = hashlib.sha256(b"AC <- 0").hexdigest()
LIMIT = 32768

def need(ok, message):
    if not ok:
        raise ValueError(message)

def pairs(values):
    result = {}
    for key, value in values:
        need(key not in result, "Duplicate JSON field")
        result[key] = value
    return result

def verify(raw, channel):
    need(isinstance(raw, bytes) and 0 < len(raw) <= LIMIT, "Report size")
    q = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=pairs)
    need(isinstance(q, dict) and type(q.get("schema")) is int and q["schema"] == 2, "Report format")
    version, head, setup, exe = SPECS[channel]
    need(q.get("channel") == channel and q.get("candidate_head") == head, "Candidate mismatch")
    tree, artifact = PROVENANCE[channel]
    need(q.get("source_tree") == tree and type(q.get("candidate_artifact_id")) is int and q["candidate_artifact_id"] == artifact, "Candidate provenance mismatch")
    need(q.get("setup_sha256") == setup and q.get("expected_exe_sha256") == exe and q.get("installed_exe_sha256") == exe, "Binary mismatch")
    need(q.get("registered_version") == version and q.get("phase") == "complete" and "error" in q and q["error"] is None, "Incomplete acceptance")
    for flag in TRUE_FLAGS:
        need(q.get(flag) is True, "Missing passed gate: " + flag)
    for flag in FALSE_FLAGS:
        need(q.get(flag) is False, "Unexpected authorization: " + flag)
    need(q.get("native_package_assertion_performed") is (channel == "beta"), "Incorrect native package assertion scope")
    need(q.get("external_fixture_sha256_before") == FIXTURE_HASH and q.get("external_fixture_sha256_after") == FIXTURE_HASH, "External fixture mismatch")
    versions = q.get("runtime_versions_after")
    need(isinstance(versions, list) and 1 <= len(versions) <= 4, "Missing runtime version")
    for v in versions:
        need(isinstance(v, str) and re.fullmatch(r"[0-9]{1,10}(?:\.[0-9]{1,10}){3}", v) is not None, "Invalid runtime version")
        need(any(int(x) > 0 for x in v.split(".")), "Zero runtime version")
    checks = q.get("network_checks")
    need(isinstance(checks, list) and len(checks) == len(NETWORK_STAGES), "Missing network snapshots")
    for stage, check in zip(NETWORK_STAGES, checks):
        need(isinstance(check, dict) and check.get("stage") == stage, "Network stage mismatch")
        for field in ("up_adapters", "default_routes"):
            need(type(check.get(field)) is int and check[field] == 0, "Network isolation observation failed")
    manufacturer = q.get("vm_manufacturer")
    model = q.get("vm_model")
    build = q.get("windows_build")
    need(isinstance(model, str) and 1 <= len(model) <= 256 and isinstance(manufacturer, str) and 1 <= len(manufacturer) <= 256, "Missing guest identity")
    need(re.search(r"Virtual Machine|VMware|VirtualBox|QEMU|KVM|Parallels", manufacturer+" "+model, re.I) is not None, "Unrecognized guest identity")
    need(isinstance(build, str) and re.fullmatch(r"[0-9]+(?:\.[0-9]+){2,3}", build), "Missing Windows build")
    return {"channel":channel, "candidate_head":head, "source_tree":tree, "candidate_artifact_id":artifact,
        "setup_sha256":setup, "network_snapshot_count":len(checks), "admin_group_absent_from_token_reported":True,
        "installed_exe_sha256":exe, "report_sha256":hashlib.sha256(raw).hexdigest(),
        "self_report_consistent":True, "external_hypervisor_evidence_reviewed":False,
        "standard_account_membership_reviewed":False, "publication_approved":False,
        "automatic_install_approved":False}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stable", type=Path, required=True)
    parser.add_argument("--beta", type=Path, required=True)
    args = parser.parse_args()
    reports = []
    for channel, path in (("stable", args.stable), ("beta", args.beta)):
        with path.open("rb") as f:
            reports.append(verify(f.read(LIMIT+1), channel))
    print(json.dumps({"schema":2,"reports":reports,"offline_gate_approved":False,
        "publication_approved":False,"automatic_install_approved":False}, indent=2))

if __name__ == "__main__":
    main()
