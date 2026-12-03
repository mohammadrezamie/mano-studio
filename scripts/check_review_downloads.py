"""Read-only check for the four current Stable/Beta review download links.

This verifies GitHub metadata, not the safety/authenticity of the binaries.
It does not publish, renew or mirror an artifact.
"""
import argparse
from datetime import datetime, timezone, timedelta
import json
import os
from pathlib import Path
import re
import urllib.request

REPO = "mohammadrezamie/mano-studio"
LINK = re.compile(r"https://github\.com/" + REPO + r"/actions/runs/(\d+)/artifacts/(\d+)")


GEN2_PREVIEW_SECTION = re.compile(
    r"^## Generation 2 engineering previews[ \t]*\r?\n.*?(?=^#{1,2}[ \t]|\Z)",
    re.MULTILINE | re.DOTALL,
)


def artifact_links(markdown):
    # Short-lived engineering previews have their own evidence and expiry.
    review_markdown = GEN2_PREVIEW_SECTION.sub("", markdown)
    links = tuple(dict.fromkeys(LINK.findall(review_markdown)))
    if len(links) != 4 or len({artifact for _, artifact in links}) != 4:
        raise ValueError("Expected four distinct current review artifacts")
    return links


def fetch(path):
    request = urllib.request.Request(
        "https://api.github.com/repos/" + REPO + path,
        headers={"Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28",
                 "User-Agent": "Mano-Studio-download-check"},
    )
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        request.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)


def check(links, get=fetch, now=None, warning_days=7):
    now = now or datetime.now(timezone.utc)
    failures = []
    runs = {}
    for run_id, artifact_id in links:
        artifact = get("/actions/artifacts/" + artifact_id)
        run = runs.get(run_id)
        if run is None:
            run = get("/actions/runs/" + run_id)
            runs[run_id] = run
        expires = datetime.fromisoformat(artifact["expires_at"].replace("Z", "+00:00"))
        label = artifact.get("name", artifact_id)
        if (str(artifact.get("id")) != artifact_id
                or str(run.get("id")) != run_id
                or str(artifact.get("workflow_run", {}).get("id")) != run_id
                or artifact.get("workflow_run", {}).get("head_sha") != run.get("head_sha")
                or run.get("conclusion") != "success"
                or not re.fullmatch(r"sha256:[0-9a-f]{64}", artifact.get("digest") or "")):
            failures.append(f"{label}: artifact/run evidence mismatch")
        if artifact.get("expired") is not False or expires <= now:
            failures.append(f"{label}: expired")
        elif expires <= now + timedelta(days=warning_days):
            failures.append(f"{label}: expires soon ({expires.isoformat()})")
        print(f"{label}: run {run_id}, artifact {artifact_id}, expiry {expires.isoformat()}")
    return failures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--warning-days", type=int, default=7)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    links = artifact_links((root / "docs/DOWNLOADS.md").read_text(encoding="utf-8"))
    if set(links) != set(artifact_links((root / "README.md").read_text(encoding="utf-8"))):
        raise SystemExit("README and download center disagree")
    failures = check(links, warning_days=args.warning_days)
    if failures:
        raise SystemExit("\n".join(failures))
    print("Review links verified; this is not public release approval.")


if __name__ == "__main__":
    main()
