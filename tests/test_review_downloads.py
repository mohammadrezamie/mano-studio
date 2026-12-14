from pathlib import Path
import pytest
from scripts.check_review_downloads import RELEASE_URL, targets, validate_links, validate_provenance, check, check_catalog, public_catalog, version_key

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


@pytest.mark.parametrize("surface", ["readme", "ledger"])
@pytest.mark.parametrize("defect", ["wrong_channel", "wrong_setup", "extra_historical", "wrong_release_page"])
def test_visible_recommendations_reject_drift_even_with_all_links_present(surface, defect):
    specs = targets(ROOT)
    docs = [(ROOT / path).read_text(encoding="utf-8") for path in ("README.md", "docs/DOWNLOADS.md")]
    index = 0 if surface == "readme" else 1
    current = next(line for line in docs[index].splitlines()
                   if line.startswith("| ") and "Stable 1.0.1" in line
                   and "/releases/download/v1.0.1/" in line)
    setup = RELEASE_URL + "v1.0.1/ManoStudio-Setup-v1.0.1-x64.exe"
    older_setup = RELEASE_URL + "v1.0.0/ManoStudio-Setup-v1.0.0-x64.exe"
    release = "https://github.com/mohammadrezamie/mano-studio/releases/tag/v1.0.1"
    if defect == "wrong_channel":
        replacement = current.replace("Stable 1.0.1", "Beta 1.0.1")
    elif defect == "wrong_setup":
        replacement = current.replace("(" + setup + ")", "(" + older_setup + ")")
    elif defect == "wrong_release_page":
        replacement = current.replace(release, release.removesuffix("v1.0.1") + "v1.0.0")
    else:
        replacement = current + "\n" + current.replace("Stable 1.0.1", "Stable 1.0.0").replace(setup, older_setup)
    assert replacement != current
    docs[index] = docs[index].replace(current, replacement, 1)
    # Keep the canonical link elsewhere: a stale visible CTA, not a missing URL.
    docs[index] += f"\n[Canonical but not the recommended button]({setup})\n"
    with pytest.raises(ValueError, match="Recommended download"):
        validate_links(specs, *docs)


def test_download_center_keeps_current_evidence_in_the_correct_row():
    specs = targets(ROOT)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    ledger = (ROOT / "docs/DOWNLOADS.md").read_text(encoding="utf-8")
    stable = RELEASE_URL + "v1.0.1/qualification.json"
    beta = RELEASE_URL + "v1.1.0-beta.3/qualification.json"
    assert ledger.count(stable) == 1
    with pytest.raises(ValueError, match="Recommended download mismatch for Stable"):
        validate_links(specs, readme, ledger.replace(stable, beta, 1))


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


def catalogue_fixture():
    specs, data = fixture()
    releases = [data["/releases/" + str(s["id"])] for s in specs]
    data["/releases?per_page=100&page=1"] = releases
    stable = next(s for s in specs if s.get("latest"))
    data["/releases/latest"] = data["/releases/" + str(stable["id"])].copy()
    return specs, data, releases


def test_anonymous_catalogue_accepts_all_known_releases_regardless_of_order():
    specs, data, releases = catalogue_fixture()
    releases.reverse()
    releases.append({"draft": True, "tag_name": "v99.0.0-beta.1"})
    assert check_catalog(specs, data.__getitem__) == []


@pytest.mark.parametrize("channel", ["stable", "beta"])
@pytest.mark.parametrize("defect", ["missing", "draft", "id", "channel", "unknown", "stale_recommendation"])
def test_catalogue_rejects_untracked_or_changed_current_release(channel, defect):
    specs, data, releases = catalogue_fixture()
    current = next(s for s in specs if s.get("recommended") and s["prerelease"] == (channel == "beta"))
    entry = next(r for r in releases if r["id"] == current["id"])
    if defect == "missing":
        releases.remove(entry)
    elif defect == "draft":
        entry["draft"] = True
    elif defect == "id":
        entry["id"] = 99999999
    elif defect == "channel":
        entry["prerelease"] = not entry["prerelease"]
    elif defect == "unknown":
        releases.append({**entry, "id": 99999999,
                         "tag_name": "v99.0.0-beta.1" if channel == "beta" else "v99.0.0"})
    elif defect == "stale_recommendation":
        current["recommended"] = False
        next(s for s in specs if s["prerelease"] == current["prerelease"] and s is not current)["recommended"] = True
    assert check_catalog(specs, data.__getitem__)


@pytest.mark.parametrize("field,value", [
    ("id", 1), ("tag_name", "v99.0.0"), ("draft", True), ("prerelease", True),
])
def test_anonymous_latest_stable_requires_exact_identity(field, value):
    specs, data, _ = catalogue_fixture()
    data["/releases/latest"][field] = value
    assert "Anonymous Latest Stable identity mismatch" in check_catalog(specs, data.__getitem__)


@pytest.mark.parametrize("field,value", [
    ("draft", None), ("id", True), ("prerelease", 1), ("published_at", ""),
])
def test_malformed_catalogue_is_rejected(field, value):
    specs, data, releases = catalogue_fixture()
    releases[0][field] = value
    with pytest.raises(ValueError, match="Invalid"):
        check_catalog(specs, data.__getitem__)


@pytest.mark.parametrize("duplicate", ["tag", "id", "both"])
def test_catalogue_rejects_duplicate_public_identity(duplicate):
    specs, data, releases = catalogue_fixture()
    entry = releases[0].copy()
    if duplicate == "tag":
        entry["id"] = 99999999
    elif duplicate == "id":
        entry["tag_name"] = "v99.0.0"
    releases.append(entry)
    with pytest.raises(ValueError, match="Duplicate public release"):
        check_catalog(specs, data.__getitem__)


def test_approved_catalogue_rejects_duplicate_identity():
    specs, data, _ = catalogue_fixture()
    with pytest.raises(ValueError, match="duplicate approved"):
        check_catalog(specs + [specs[0]], data.__getitem__)


def test_catalogue_follows_bounded_pagination():
    requests = []
    def get(path):
        requests.append(path)
        return list(range(100)) if len(requests) == 1 else [100]
    assert public_catalog(get) == list(range(101))
    assert requests == ["/releases?per_page=100&page=1", "/releases?per_page=100&page=2"]
    with pytest.raises(ValueError, match="bounded pagination"):
        public_catalog(lambda _: [None] * 100)
    with pytest.raises(ValueError, match="Invalid public release catalogue page"):
        public_catalog(lambda _: {"message": "unexpected shape"})


def test_numeric_beta_order_not_lexical():
    assert version_key("v1.1.0-beta.10") > version_key("v1.1.0-beta.9")
    assert version_key("v1.1.0") > version_key("v1.1.0-beta.99")
    assert version_key("v1.10.0") > version_key("v1.9.9")


@pytest.mark.parametrize("tag", ["v01.0.0", "v1.0.0-beta.0", "v1.0.0-beta.01",
                                  "v1.0.0+build", "v1.0.0-rc.1", "v1.0.0\n",
                                  "v4294967296.0.0", "v۱.0.0", None])
def test_catalogue_uses_strict_version_policy(tag):
    with pytest.raises(ValueError, match="Release version|Invalid release version"):
        version_key(tag)


def test_anonymous_requests_do_not_attach_token(monkeypatch):
    from scripts import check_review_downloads as monitor
    import io
    calls = []
    def fake(request, timeout):
        calls.append((request, timeout))
        return io.BytesIO(b"[]")
    monkeypatch.setenv("GITHUB_TOKEN", "synthetic-token")
    monkeypatch.setattr(monitor.urllib.request, "urlopen", fake)
    assert monitor.fetch("/releases", authenticated=False) == []
    assert monitor.fetch("/releases") == []
    assert calls[0][0].get_header("Authorization") is None
    assert calls[1][0].get_header("Authorization") == "Bearer synthetic-token"
    assert all(timeout == 20 for _, timeout in calls)
