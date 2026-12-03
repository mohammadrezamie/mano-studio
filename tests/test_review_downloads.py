from datetime import datetime, timezone
from pathlib import Path
import pytest
from scripts.check_review_downloads import artifact_links, check

NOW = datetime(2026, 11, 30, tzinfo=timezone.utc)
SHA = "a" * 40

def fake(expires="2026-12-30T00:00:00Z", expired=False, actual_run=1):
    def get(path):
        if "/artifacts/" in path:
            return {"id": 2, "name": "Review", "expires_at": expires, "expired": expired,
                    "digest": "sha256:" + "b" * 64,
                    "workflow_run": {"id": actual_run, "head_sha": SHA}}
        return {"id": 1, "head_sha": SHA, "conclusion": "success"}
    return get

def test_current_download_valid():
    assert check([("1", "2")], get=fake(), now=NOW) == []

@pytest.mark.parametrize("get,phrase", [
    (fake("2026-12-01T00:00:00Z"), "expires soon"),
    (fake("2026-11-29T00:00:00Z", True), "expired"),
    (fake(actual_run=9), "evidence mismatch"),
])
def test_invalid_or_expiring_download(get, phrase):
    assert any(phrase in error for error in check([("1", "2")], get=get, now=NOW))

def test_exact_four_distinct_links_required():
    prefix = "https://github.com/mohammadrezamie/mano-studio/actions/runs/1/artifacts/"
    links = "\n".join(prefix + str(i) for i in range(4))
    assert len(artifact_links(links)) == 4
    with pytest.raises(ValueError):
        artifact_links(prefix + "1")


def test_gen2_preview_links_are_not_stable_or_beta_review_links():
    prefix = "https://github.com/mohammadrezamie/mano-studio/actions/runs/1/artifacts/"
    markdown = "\r\n".join([
        prefix + "10",
        prefix + "11",
        prefix + "12",
        "## Generation 2 engineering previews",
        prefix + "20",
        "### Earlier artifacts",
        prefix + "21",
        "## Further review links",
        prefix + "13",
    ])
    assert artifact_links(markdown) == tuple(("1", str(i)) for i in range(10, 14))
    with pytest.raises(ValueError, match="four distinct"):
        artifact_links(markdown.replace(prefix + "13", "No fourth review link"))


def test_readme_and_checked_in_ledger_list_the_same_review_artifacts():
    root = Path(__file__).resolve().parents[1]
    readme = artifact_links((root / "README.md").read_text(encoding="utf-8"))
    ledger = artifact_links((root / "docs" / "DOWNLOADS.md").read_text(encoding="utf-8"))
    assert set(readme) == set(ledger)
