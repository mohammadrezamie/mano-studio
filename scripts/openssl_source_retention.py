"""Retain one exact, independently identified OpenSSL source archive.

The watcher always verifies the current official source first. A small immutable
receipt ties that source identity to an existing full artifact without changing
the full artifact's historical name or treating its outer ZIP digest as the
source digest. Failed runs, foreign branches, expired receipts, and ambiguous
evidence cannot authorize reuse.
"""

import argparse
import hashlib
import io
import json
import os
import re
import subprocess
import zipfile
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote

REPO = "mohammadrezamie/mano-studio"
WORKFLOW_PATH = ".github/workflows/openssl-lts-watch.yml"
WORKFLOW_FILE = "openssl-lts-watch.yml"
FINGERPRINT = "B146647E45A7B33947AB226B2A2C87D161692D40"
RECEIPT_FILE = "openssl-source-identity.json"
EXPIRY_BUFFER = timedelta(days=14)
MAX_RECEIPT_BYTES = 64 * 1024
MAX_MANIFEST_BYTES = 8 * 1024
MAX_MARKERS = 200
HEX64 = re.compile(r"[0-9a-f]{64}")
HEX40 = re.compile(r"[0-9a-f]{40}")


class EvidenceError(RuntimeError):
    """The available evidence cannot safely establish an artifact identity."""


def require(condition, message):
    if not condition:
        raise EvidenceError(message)


def positive_int(value):
    return type(value) is int and value > 0


def parse_id(value):
    require(isinstance(value, str) and re.fullmatch(r"[1-9][0-9]*", value),
            "Invalid positive decimal identity")
    return int(value)


def exact_digest(value):
    require(isinstance(value, str) and re.fullmatch(r"sha256:[0-9a-f]{64}", value),
            "Missing or malformed artifact digest")
    return value


def no_duplicate_keys(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON property")
        result[key] = value
    return result


DECODER = json.JSONDecoder(object_pairs_hook=no_duplicate_keys)


def decode_json(raw):
    try:
        return DECODER.decode(raw.decode("utf-8"))
    except (UnicodeError, ValueError) as exc:
        raise EvidenceError("Malformed GitHub JSON") from exc


def decode_pages(raw):
    try:
        remaining = raw.decode("utf-8").lstrip()
        require(bool(remaining), "Missing artifact inventory")
        pages = []
        while remaining:
            page, end = DECODER.raw_decode(remaining)
            require(isinstance(page, dict), "Unexpected artifact page")
            pages.append(page)
            remaining = remaining[end:].lstrip()
        return pages
    except (UnicodeError, ValueError) as exc:
        raise EvidenceError("Malformed GitHub artifact pages") from exc


@dataclass(frozen=True)
class Identity:
    repository: str
    repository_id: int
    version: str
    source_sha256: str
    signing_fingerprint: str
    current_run_id: int

    def __post_init__(self):
        require(self.repository == REPO and positive_int(self.repository_id) and
                positive_int(self.current_run_id), "Unexpected repository or run")
        require(isinstance(self.version, str) and
                re.fullmatch(r"3\.5\.(?:0|[1-9][0-9]*)", self.version) and
                int(self.version.rsplit(".", 1)[1]) > 9, "Invalid newer LTS version")
        require(isinstance(self.source_sha256, str) and HEX64.fullmatch(self.source_sha256),
                "Missing freshly verified source SHA-256")
        require(self.signing_fingerprint == FINGERPRINT,
                "Unexpected freshly verified OpenPGP primary fingerprint")

    @property
    def source_name(self):
        return f"openssl-{self.version}-official-source-verified"

    @property
    def marker_name(self):
        return (f"openssl-{self.version}-source-identity-"
                f"{self.source_sha256}-{self.signing_fingerprint}")

    def manifest(self, *, run_id, run_attempt, head_sha, artifact_id, artifact_digest):
        require(positive_int(run_id) and positive_int(run_attempt) and positive_int(artifact_id)
                and isinstance(head_sha, str) and HEX40.fullmatch(head_sha),
                "Invalid receipt identity")
        return {
            "schema": 1,
            "repository": self.repository,
            "repository_id": self.repository_id,
            "workflow_path": WORKFLOW_PATH,
            "version": self.version,
            "source_sha256": self.source_sha256,
            "signing_fingerprint": self.signing_fingerprint,
            "run_id": run_id,
            "run_attempt": run_attempt,
            "head_sha": head_sha,
            "source_artifact_id": artifact_id,
            "source_artifact_digest": exact_digest(artifact_digest),
        }


class Github:
    def __init__(self, repository):
        self.repository = repository

    def api(self, endpoint, *, paginate=False):
        command = ["gh", "api"]
        if paginate:
            command.append("--paginate")
        command.append(f"repos/{self.repository}/{endpoint}")
        # A failed request or incomplete response stops the decision. In
        # particular, it is not evidence that no retained artifact exists.
        try:
            return subprocess.run(command, check=True, stdout=subprocess.PIPE,
                                  timeout=60).stdout
        except (OSError, subprocess.SubprocessError) as exc:
            raise EvidenceError("GitHub evidence request failed") from exc

    def json(self, endpoint):
        return decode_json(self.api(endpoint))


def artifact_rows(api, identity):
    endpoint = "actions/artifacts?per_page=100&name=" + quote(identity.marker_name, safe="")
    pages = decode_pages(api.api(endpoint, paginate=True))
    count = pages[0].get("total_count")
    require(type(count) is int and 0 <= count <= MAX_MARKERS, "Invalid artifact inventory count")
    rows = []
    for page in pages:
        require(type(page.get("total_count")) is int and page["total_count"] == count
                and isinstance(page.get("artifacts"), list), "Inconsistent artifact inventory")
        rows.extend(page["artifacts"])
    require(len(rows) == count, "Incomplete artifact inventory")
    ids = set()
    for row in rows:
        require(isinstance(row, dict) and positive_int(row.get("id"))
                and row.get("name") == identity.marker_name and row["id"] not in ids,
                "Unexpected or duplicate artifact listing row")
        ids.add(row["id"])
    return rows


def expiry(value):
    require(isinstance(value, str) and value.endswith("Z"), "Invalid artifact expiry")
    try:
        result = datetime.fromisoformat(value[:-1] + "+00:00")
    except ValueError as exc:
        raise EvidenceError("Malformed artifact expiry") from exc
    return result


def has_buffer(row, now):
    require(type(row.get("expired")) is bool, "Missing artifact expiry state")
    return not row["expired"] and expiry(row.get("expires_at")) > now + EXPIRY_BUFFER


def related_run(row, identity, run_id=None, head_sha=None):
    run = row.get("workflow_run")
    require(isinstance(run, dict) and positive_int(run.get("id")), "Missing artifact workflow identity")
    return (run.get("repository_id") == identity.repository_id
            and run.get("head_repository_id") == identity.repository_id
            and run.get("head_branch") == "main"
            and isinstance(run.get("head_sha"), str) and HEX40.fullmatch(run["head_sha"])
            and (run_id is None or run["id"] == run_id)
            and (head_sha is None or run["head_sha"] == head_sha))


def trusted_run(run, identity, workflow_id, run_id, head_sha):
    require(isinstance(run, dict) and run.get("id") == run_id, "Run readback identity mismatch")
    if run.get("status") != "completed" or run.get("conclusion") != "success":
        return False
    return (run.get("workflow_id") == workflow_id and run.get("path") == WORKFLOW_PATH
            and run.get("event") in {"schedule", "workflow_dispatch"}
            and run.get("head_branch") == "main" and run.get("head_sha") == head_sha
            and run.get("repository", {}).get("id") == identity.repository_id
            and run.get("repository", {}).get("full_name") == identity.repository
            and run.get("head_repository", {}).get("id") == identity.repository_id
            and run.get("head_repository", {}).get("full_name") == identity.repository
            and positive_int(run.get("run_attempt")))


def read_marker(api, row):
    length = row.get("size_in_bytes")
    require(positive_int(length) and length <= MAX_RECEIPT_BYTES, "Invalid receipt ZIP size")
    marker_digest = exact_digest(row.get("digest"))
    raw = api.api(f"actions/artifacts/{row['id']}/zip")
    require(len(raw) == length and "sha256:" + hashlib.sha256(raw).hexdigest() == marker_digest,
            "Receipt ZIP transport identity mismatch")
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            members = archive.infolist()
            require(len(members) == 1 and members[0].filename == RECEIPT_FILE
                    and not members[0].is_dir() and not members[0].flag_bits & 1
                    and 0 < members[0].file_size <= MAX_MANIFEST_BYTES,
                    "Unexpected receipt ZIP content")
            return decode_json(archive.read(members[0]))
    except (OSError, RuntimeError, zipfile.BadZipFile, NotImplementedError) as exc:
        raise EvidenceError("Invalid receipt ZIP") from exc


def find_reusable(api, identity, now):
    workflow = api.json("actions/workflows/" + WORKFLOW_FILE)
    require(isinstance(workflow, dict) and positive_int(workflow.get("id"))
            and workflow.get("path") == WORKFLOW_PATH, "Unexpected watcher workflow identity")
    candidates = []
    for marker in artifact_rows(api, identity):
        if not has_buffer(marker, now) or not related_run(marker, identity):
            continue
        meta = marker["workflow_run"]
        run_id = meta["id"]
        if run_id == identity.current_run_id:
            continue
        run = api.json(f"actions/runs/{run_id}")
        if not trusted_run(run, identity, workflow["id"], run_id, meta["head_sha"]):
            continue
        payload = read_marker(api, marker)
        require(isinstance(payload, dict), "Invalid receipt manifest")
        source_id = payload.get("source_artifact_id")
        expected = identity.manifest(
            run_id=run_id, run_attempt=run["run_attempt"], head_sha=meta["head_sha"],
            artifact_id=source_id, artifact_digest=payload.get("source_artifact_digest"))
        # Explicit type checks prevent bool/int equality accepting forged schema or IDs.
        require(set(payload) == set(expected)
                and all(type(payload[k]) is type(v) and payload[k] == v for k, v in expected.items()),
                "Receipt source identity or run attempt mismatch")
        require(source_id != marker["id"], "Receipt cannot name itself as the source")
        source = api.json(f"actions/artifacts/{source_id}")
        require(isinstance(source, dict) and source.get("id") == source_id
                and source.get("name") == identity.source_name
                and exact_digest(source.get("digest")) == expected["source_artifact_digest"]
                and positive_int(source.get("size_in_bytes"))
                and related_run(source, identity, run_id, meta["head_sha"]),
                "Full source artifact readback mismatch")
        if not has_buffer(source, now):
            # A matching source which is expiring is not suitable for reuse.
            continue
        candidates.append((source_id, run_id))
    require(len(candidates) <= 1, "Ambiguous retained source evidence")
    return candidates[0] if candidates else None


def current_identity():
    return Identity(
        repository=os.environ["GH_REPO"],
        repository_id=parse_id(os.environ["GITHUB_REPOSITORY_ID"]),
        version=os.environ["VERSION"],
        source_sha256=os.environ["SOURCE_SHA256"],
        signing_fingerprint=os.environ["SIGNING_FINGERPRINT"],
        current_run_id=parse_id(os.environ["GITHUB_RUN_ID"]),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["lookup", "receipt"])
    args = parser.parse_args()
    identity = current_identity()
    if args.mode == "lookup":
        retained = find_reusable(Github(identity.repository), identity, datetime.now(timezone.utc))
        # The workflow requires an explicit false before uploading. A failed
        # decision cannot accidentally activate the upload path.
        with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf-8") as output:
            output.write(f"marker_name={identity.marker_name}\n")
            output.write(f"reuse={'true' if retained else 'false'}\n")
            if retained:
                output.write(f"source_artifact_id={retained[0]}\nsource_run_id={retained[1]}\n")
        if retained:
            url = f"https://github.com/{identity.repository}/actions/runs/{retained[1]}/artifacts/{retained[0]}"
            print(f"Retaining exact verified source from successful watcher run {retained[1]}: {url}")
        else:
            print("No eligible retained exact-source receipt; preserve this freshly verified source.")
    else:
        digest = os.environ["SOURCE_ARTIFACT_DIGEST"]
        if HEX64.fullmatch(digest):
            digest = "sha256:" + digest
        manifest = identity.manifest(
            run_id=identity.current_run_id, run_attempt=parse_id(os.environ["GITHUB_RUN_ATTEMPT"]),
            head_sha=os.environ["GITHUB_SHA"], artifact_id=parse_id(os.environ["SOURCE_ARTIFACT_ID"]),
            artifact_digest=digest)
        Path(RECEIPT_FILE).write_text(json.dumps(manifest, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
