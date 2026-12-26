"""Select only future routine desktop-preview artifact retention."""

from __future__ import annotations

import json
import os
from pathlib import Path


REPOSITORY = "mohammadrezamie/mano-studio"
ROUTINE_PREFIXES = ("fix/", "feat/", "feature/", "ci/", "test/")
PROTECTED_MARKERS = (
    "release", "stable", "beta", "review", "audit", "gallery", "evidence",
    "native", "offline", "installer", "package", "packaging", "provenance",
    "security", "rollback", "upgrade", "acceptance", "handoff",
)


def preview_retention_days(event_name: str, event: object) -> int:
    """Keep 90 days unless the event proves a routine same-repo PR."""
    if event_name != "pull_request" or not isinstance(event, dict):
        return 90
    pr = event.get("pull_request")
    if not isinstance(pr, dict) or pr.get("draft") is not False:
        return 90
    # Any label protects the capture, including retain-exact-evidence and
    # track: stable/beta. Missing or malformed label metadata also protects it.
    if pr.get("labels") != []:
        return 90
    head = pr.get("head")
    base = pr.get("base")
    if not isinstance(head, dict) or not isinstance(base, dict):
        return 90
    for side in (head, base):
        repo = side.get("repo")
        if not isinstance(repo, dict) or repo.get("full_name") != REPOSITORY:
            return 90
    ref = head.get("ref")
    if base.get("ref") != "main" or not isinstance(ref, str):
        return 90
    if not any(ref.startswith(prefix) and len(ref) > len(prefix) for prefix in ROUTINE_PREFIXES):
        return 90
    if any(marker in ref.lower() for marker in PROTECTED_MARKERS):
        return 90
    # Titles may carry an evidence designation absent from the branch name.
    title = pr.get("title")
    if not isinstance(title, str) or not title.strip():
        return 90
    if any(marker in title.lower() for marker in PROTECTED_MARKERS):
        return 90
    return 30


def main() -> None:
    try:
        event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    except (KeyError, OSError, UnicodeError, ValueError):
        event = None
    days = preview_retention_days(os.environ.get("GITHUB_EVENT_NAME", ""), event)
    with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf-8") as output:
        output.write(f"days={days}\n")
    print(f"Desktop preview retention: {days} days")


if __name__ == "__main__":
    main()
