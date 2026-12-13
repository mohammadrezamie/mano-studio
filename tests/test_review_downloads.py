from pathlib import Path
import pytest
from scripts.check_review_downloads import RELEASE_URL, targets, validate_links, validate_provenance, check

ROOT = Path(__file__).resolve().parents[1]


def fixture():
    specs = targets(ROOT)
    data = {"/releases/latest": {"id": next(s["id"] for s in specs if s.get("latest"))}}
    for s in specs:
        tag = s["tag"]
        data["/releases/" + str(s["id"])] = {
            "id": s["id"], "tag_name": tag, "draft": False, "prerelease": s["prerelease"],
            "published_at": "2026-12-06T05:32:06Z",
            "assets": [{"name": n, "digest": "sha256:"+d, "size": s.get("sizes", {}).get(n, 1), "state": "uploaded",
                        "browser_download_url": RELEASE_URL+tag+"/"+n} for n,d in s["assets"].items()],
        }
        data["/git/ref/tags/" + tag] = {"object": {"type": "commit", "sha": s["head"]}}
        for revision in (s["head"], s["checkout"]):
            data["/git/commits/" + revision] = {"sha": revision, "tree": {"sha": s["tree"]}}
    return specs,data


def test_exact_public_download_metadata():
    specs, data = fixture()
    assert {s["tag"] for s in specs} == {"v1.0.0", "v1.1.0-beta.1", "v1.1.0-beta.2", "v1.0.1", "v1.1.0-beta.3"}
    assert check(specs, get=data.__getitem__) == []


@pytest.mark.parametrize("beta_index", [1, 2, 4])
@pytest.mark.parametrize("defect", ["draft", "wrong_channel", "wrong_tag", "missing_asset",
                                   "wrong_hash", "bad_url", "bad_state", "empty_asset", "wrong_latest", "wrong_head"])
def test_reject_changed_publication(defect, beta_index):
    specs, data = fixture()
    beta = data["/releases/" + str(specs[beta_index]["id"])]
    if defect == "draft": beta["draft"] = True
    elif defect == "wrong_channel": beta["prerelease"] = False
    elif defect == "wrong_tag": beta["tag_name"] = "v9.0.0"
    elif defect == "missing_asset": beta["assets"].pop()
    elif defect == "wrong_hash": beta["assets"][0]["digest"] = "sha256:" + "a"*64
    elif defect == "bad_url": beta["assets"][0]["browser_download_url"] = "https://example.com/a.exe"
    elif defect == "bad_state": beta["assets"][0]["state"] = "new"
    elif defect == "empty_asset": beta["assets"][0]["size"] = 0
    elif defect == "wrong_latest": data["/releases/latest"]["id"] = specs[beta_index]["id"]
    elif defect == "wrong_head": data["/git/ref/tags/" + specs[beta_index]["tag"]]["object"]["sha"] = "a"*40
    assert check(specs, get=data.__getitem__)


def test_public_ledger_distinguishes_tag_from_packaged_checkout():
    specs = targets(ROOT)
    ledger = (ROOT / "docs/DOWNLOADS.md").read_text(encoding="utf-8")
    validate_provenance(specs, ledger)
    with pytest.raises(ValueError, match="public source provenance row mismatch"):
        validate_provenance(specs, ledger.replace(specs[1]["head"], specs[0]["head"]))
    with pytest.raises(ValueError, match="public source provenance row mismatch"):
        validate_provenance(specs, ledger.replace(specs[1]["checkout"], specs[1]["head"]))
    row = next(line for line in ledger.splitlines() if line.startswith(f"| `{specs[1]['tag']}` |"))
    with pytest.raises(ValueError, match="public source provenance row mismatch"):
        validate_provenance(specs, ledger + "\n" + row)


@pytest.mark.parametrize("beta_index", [1, 2, 4])
@pytest.mark.parametrize("role", ["head", "checkout"])
def test_remote_commit_tree_cannot_drift_from_package(role, beta_index):
    specs, data = fixture()
    beta = specs[beta_index]
    data["/git/commits/" + beta[role]] = {"sha": beta[role], "tree": {"sha": "a"*40}}
    assert any("tree mismatch" in failure for failure in check(specs, get=data.__getitem__))


def test_readme_and_ledger_have_exact_public_links():
    specs = targets(ROOT)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    ledger = (ROOT / "docs/DOWNLOADS.md").read_text(encoding="utf-8")
    validate_links(specs, readme, ledger)
    with pytest.raises(ValueError, match="Missing canonical public download"):
        validate_links(specs, readme, "")


def test_current_full_offline_releases_have_no_portable_and_verify_sizes():
    specs, data = fixture()
    current = [s for s in specs if s["tag"] in ("v1.0.1", "v1.1.0-beta.3")]
    assert len(current) == 2
    for s in current:
        assert len(s["assets"]) == 5
        assert not any(n.endswith(".zip") for n in s["assets"])
        asset = next(a for a in data["/releases/" + str(s["id"])]["assets"] if a["name"].endswith(".exe"))
        asset["size"] += 1
    assert len([f for f in check(specs, get=data.__getitem__) if "asset identity mismatch" in f]) == 2
