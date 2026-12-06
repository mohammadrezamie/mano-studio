from pathlib import Path
import pytest
from scripts.check_review_downloads import RELEASE_URL, targets, validate_links, check

ROOT = Path(__file__).resolve().parents[1]


def fixture():
    specs = targets(ROOT)
    data = {"/releases/latest": {"id": specs[0]["id"]}}
    for s in specs:
        tag = s["tag"]
        data["/releases/" + str(s["id"])] = {
            "id": s["id"], "tag_name": tag, "draft": False, "prerelease": s["prerelease"],
            "published_at": "2026-12-06T05:32:06Z",
            "assets": [{"name": n, "digest": "sha256:"+d, "size": 1, "state": "uploaded",
                        "browser_download_url": RELEASE_URL+tag+"/"+n} for n,d in s["assets"].items()],
        }
        data["/git/ref/tags/" + tag] = {"object": {"type": "commit", "sha": s["head"]}}
    return specs,data


def test_exact_public_download_metadata():
    specs, data = fixture()
    assert check(specs, get=data.__getitem__) == []


@pytest.mark.parametrize("defect", ["draft", "wrong_channel", "wrong_tag", "missing_asset",
                                   "wrong_hash", "bad_url", "bad_state", "empty_asset", "wrong_latest", "wrong_head"])
def test_reject_changed_publication(defect):
    specs, data = fixture()
    beta = data["/releases/" + str(specs[1]["id"])]
    if defect == "draft": beta["draft"] = True
    elif defect == "wrong_channel": beta["prerelease"] = False
    elif defect == "wrong_tag": beta["tag_name"] = "v9.0.0"
    elif defect == "missing_asset": beta["assets"].pop()
    elif defect == "wrong_hash": beta["assets"][0]["digest"] = "sha256:" + "a"*64
    elif defect == "bad_url": beta["assets"][0]["browser_download_url"] = "https://example.com/a.exe"
    elif defect == "bad_state": beta["assets"][0]["state"] = "new"
    elif defect == "empty_asset": beta["assets"][0]["size"] = 0
    elif defect == "wrong_latest": data["/releases/latest"]["id"] = specs[1]["id"]
    elif defect == "wrong_head": data["/git/ref/tags/" + specs[1]["tag"]]["object"]["sha"] = "a"*40
    assert check(specs, get=data.__getitem__)


def test_readme_and_ledger_have_exact_public_links():
    specs = targets(ROOT)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    ledger = (ROOT / "docs/DOWNLOADS.md").read_text(encoding="utf-8")
    validate_links(specs, readme, ledger)
    with pytest.raises(ValueError, match="Missing canonical public download"):
        validate_links(specs, readme, "")
