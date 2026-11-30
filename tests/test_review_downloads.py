from datetime import datetime, timezone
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
