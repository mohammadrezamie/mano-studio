"""Reconcile an existing public manual Windows Setup against independent review pins.

The official GitHub records and separately obtained runtime are local inputs.
No network call, installer execution, signature check or approval is performed.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess

from check_guarded_setup_payload import (
    AGREEMENT, LIMIT, RUNTIME, REQUIRED_LIMITS, files_equal, inspect, pins, record,
)
from check_guarded_setup_source import CHANNELS, SEMVER_BASE, unique_object
from gen2_candidate_pair import REPO, check_git_source, require, trusted_git

REVIEW_KEYS = {
    "schema", "channel", "version", "release_id", "source_commit", "source_checkout",
    "source_tree", "asset_pins", "payload_pins",
}
API = f"https://api.github.com/repos/{REPO}"
GITHUB = f"https://github.com/{REPO}"
METADATA_LIMIT = 1024**2
SMALL_ASSET_LIMIT = 1024**2


def parse_json(raw):
    def invalid_constant(_):
        raise ValueError("Nonfinite JSON value")
    return json.loads(raw.decode("utf-8"), object_pairs_hook=unique_object,
                      parse_constant=invalid_constant)


def regular_input(path, limit, exact=None):
    require(path.is_file() and not path.is_symlink(), "Expected a regular review input: " + path.name)
    with path.open("rb") as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= limit,
                "Invalid review input size: " + path.name)
        if exact is not None:
            require(info.st_size == exact, "Size disagrees with pin: " + path.name)
        raw = stream.read(limit + 1)
    require(0 < len(raw) <= limit and (exact is None or len(raw) == exact),
            "Review input length changed: " + path.name)
    return raw


def positive_id(value):
    return type(value) is int and value > 0


def schema_one(value):
    return type(value) is int and value == 1


def select_assets(release, tag, reviewed):
    require(isinstance(reviewed, dict) and reviewed.keys() == REVIEW_KEYS
            and schema_one(reviewed["schema"]) and positive_id(reviewed["release_id"]),
            "Invalid independent review pin document")
    channel, version = reviewed["channel"], reviewed["version"]
    require(isinstance(channel, str) and channel in CHANNELS and isinstance(version, str)
            and re.fullmatch(SEMVER_BASE + CHANNELS[channel][2], version),
            "Version does not belong to the independently selected channel")
    source = {key: reviewed[key] for key in ("source_commit", "source_checkout", "source_tree")}
    require(all(isinstance(x, str) and re.fullmatch(r"[a-f0-9]{40}", x) for x in source.values()),
            "Expected full reviewed Git object IDs")
    commit = source["source_commit"]
    tag_name = "v" + version
    require(isinstance(tag, dict) and tag["ref"] == "refs/tags/" + tag_name
            and tag["url"] == API + "/git/refs/tags/" + tag_name
            and tag["object"] == {"sha": commit, "type": "commit", "url": API + "/git/commits/" + commit},
            "GitHub direct tag does not resolve to the reviewed commit")
    require(isinstance(release, dict) and positive_id(release["id"]) and release["id"] == reviewed["release_id"]
            and release["tag_name"] == tag_name and release["draft"] is False
            and release["prerelease"] is (channel == "beta")
            and release["target_commitish"] == commit
            and release["html_url"] == GITHUB + "/releases/tag/" + tag_name,
            "Public release does not match the reviewed channel, tag, release ID and source")

    setup, members = pins(reviewed["payload_pins"])
    mpl_path, = members.keys() - REQUIRED_LIMITS.keys()
    setup_name = f"ManoStudio-Setup-{tag_name}-x64.exe"
    checksum_name = setup_name + ".sha256"
    mpl_name = mpl_path.rsplit("/", 1)[1]
    agreement_name = AGREEMENT.rsplit("/", 1)[1]
    qualification_name = "qualification.json"
    by_name = {setup_name: setup, agreement_name: members[AGREEMENT], mpl_name: members[mpl_path]}
    asset_pins = reviewed["asset_pins"]
    require(isinstance(asset_pins, dict)
            and asset_pins.keys() == by_name.keys() | {checksum_name, qualification_name},
            "Pin Setup, checksum, agreement, MPL archive and qualification JSON")
    assets = release["assets"]
    require(isinstance(assets, list) and all(isinstance(a, dict) and isinstance(a.get("name"), str)
                                            and positive_id(a.get("id")) for a in assets)
            and len({a["id"] for a in assets}) == len(assets), "Invalid release asset list")
    selected = {}
    for name, pin in asset_pins.items():
        require(isinstance(pin, dict) and pin.keys() == {"id", "bytes", "sha256"}
                and positive_id(pin["id"]), "Invalid reviewed asset pin: " + name)
        selected_record = record({"bytes": pin["bytes"], "sha256": pin["sha256"]},
                                 LIMIT if name == setup_name else SMALL_ASSET_LIMIT)
        if name in by_name:
            require(selected_record == by_name[name], "Public asset and packaged member pins disagree: " + name)
        matches = [a for a in assets if a["name"].strip(" .").casefold() == name.casefold()]
        require(len(matches) == 1, "Missing or ambiguous public asset: " + name)
        asset, = matches
        require(asset["name"] == name and asset["id"] == pin["id"]
                and type(asset["size"]) is int and asset["size"] == pin["bytes"]
                and asset["digest"] == "sha256:" + pin["sha256"] and asset["state"] == "uploaded"
                and asset["browser_download_url"] == f"{GITHUB}/releases/download/{tag_name}/{name}",
                "GitHub asset disagrees with its exact reviewed ID, URL, size or digest: " + name)
        selected[name] = pin
    return source, selected, members, setup_name, checksum_name, qualification_name


def check_qualification(raw, reviewed, members, setup):
    value = parse_json(raw)
    require(isinstance(value, dict) and schema_one(value.get("schema"))
            and all(value.get(key) == reviewed[key] for key in
                    ("channel", "version", "source_commit", "source_checkout", "source_tree")),
            "Qualification document refers to another channel or source")
    audit = value.get("original_independent_byte_audit")
    require(isinstance(audit, dict) and schema_one(audit.get("schema"))
            and audit.get("head") == reviewed["source_commit"]
            and audit.get("checkout") == reviewed["source_checkout"]
            and audit.get("tree") == reviewed["source_tree"]
            and audit.get("channel") == reviewed["channel"] and audit.get("version") == reviewed["version"]
            and audit.get("setup_bytes") == setup["bytes"] and audit.get("setup_sha256") == setup["sha256"]
            and audit.get("verified_members") == {name.rsplit("/", 1)[-1]: pin for name, pin in members.items()},
            "Original byte audit does not bind this Setup and all four member records")


def verify(source_repo, asset_dir, runtime_reference, extractor, release, tag, reviewed):
    source, assets, members, setup_name, checksum_name, qualification_name = select_assets(release, tag, reviewed)
    relation = check_git_source(trusted_git(source_repo), source["source_commit"],
                                source["source_checkout"], source["source_tree"])
    companions = {}
    for name, pin in assets.items():
        if name == setup_name:
            continue
        raw = regular_input(asset_dir / name, SMALL_ASSET_LIMIT, pin["bytes"])
        require(hashlib.sha256(raw).hexdigest() == pin["sha256"], "Local companion digest differs: " + name)
        companions[name] = raw
    setup_pin = reviewed["payload_pins"]["setup"]
    expected_checksum = setup_pin["sha256"].encode("ascii") + b"  " + setup_name.encode("ascii")
    require(companions[checksum_name] in (expected_checksum + b"\n", expected_checksum + b"\r\n"),
            "Checksum file must name this exact Setup with its independently reviewed SHA-256")
    check_qualification(companions[qualification_name], reviewed, members, setup_pin)
    require(runtime_reference.is_file() and not runtime_reference.is_symlink()
            and not runtime_reference.samefile(asset_dir / setup_name),
            "Expected a separate regular runtime reference file")
    with runtime_reference.open("rb") as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_size == members[RUNTIME]["bytes"]
                and files_equal(members[RUNTIME], stream), "Runtime reference does not match the pinned embedded member")
    payload = inspect(asset_dir / setup_name, extractor, reviewed["payload_pins"])
    return {
        "schema": 1, "channel": reviewed["channel"], "version": reviewed["version"],
        "release_id": reviewed["release_id"], "source": source, "source_relationship": relation,
        "public_manual_assets": assets, "static_payload": payload,
        "tag_metadata_and_selected_asset_bytes_match": True, "qualification_fields_match": True,
        "embedded_runtime_matches_supplied_reference": True, "runtime_source_or_signature_authenticated": False,
        "publisher_assent_verified": False, "native_windows_offline_acceptance_verified": False,
        "upgrade_rollback_verified": False, "publication_approved": False, "automatic_install_approved": False,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source-repo", "asset-dir", "release-metadata", "tag-metadata", "review-pins",
                 "runtime-reference", "seven-zip"):
        parser.add_argument("--" + name, required=True, type=Path)
    args = parser.parse_args()
    try:
        release, tag, reviewed = (parse_json(regular_input(path, METADATA_LIMIT))
                                  for path in (args.release_metadata, args.tag_metadata, args.review_pins))
        result = verify(args.source_repo, args.asset_dir, args.runtime_reference,
                        args.seven_zip, release, tag, reviewed)
    except (OSError, ValueError, TypeError, KeyError, RecursionError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Public guarded Setup review rejected: {error}\n")
    print(json.dumps(result, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
