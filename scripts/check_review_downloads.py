"""Read-only public release availability/provenance check; no binary download or write.

GitHub metadata is not a security certification or signature verification.
Historical temporary Actions artifacts are not product distribution targets.
"""
import json
import os
from pathlib import Path
import urllib.request

REPO = "mohammadrezamie/mano-studio"
RELEASE_URL = "https://github.com/" + REPO + "/releases/download/"
ROOT = Path(__file__).resolve().parents[1]


def fetch(path):
    request = urllib.request.Request(
        "https://api.github.com/repos/" + REPO + path,
        headers={"Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28",
                 "User-Agent": "Mano-Studio-public-release-check"},
    )
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        request.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)


def targets(root=ROOT):
    approvals = root / "release-approvals"
    stable = json.loads((approvals / "gen2-v1.json").read_text(encoding="utf-8"))
    beta = json.loads((approvals / "gen2-beta-publication.json").read_text(encoding="utf-8"))
    candidate = json.loads((approvals / "gen2-beta-candidate-evidence.json").read_text(encoding="utf-8"))
    if beta["assets"] != candidate["assets"] or beta["source_tree"] != candidate["tree"] or beta["publication_approved"] is not True:
        raise ValueError("Beta approval mismatch")
    beta2 = json.loads((approvals / "gen2-beta2-runtime-required.json").read_text(encoding="utf-8"))
    audit = json.loads((root / "docs/release-evidence/december-beta2-final-runtime-audit.json").read_text(encoding="utf-8"))
    q = audit["qualification"]
    if (beta2["tag"] != "v1.1.0-beta.2" or beta2["channel"] != "beta" or beta2["publication_approved"] is not True
            or beta2["automatic_install_approved"] is not False or beta2["system_runtime_required"] is not True
            or beta2["assets"] != audit["assets"] or beta2["source_tree"] != q["source_tree"]
            or beta2["review_head"] != audit["review_head"] or beta2["artifact_sha256"] != audit["artifact_sha256"]
            or q["version"] != "1.1.0-beta.2" or q["channel"] != "beta"):
        raise ValueError("Beta 2 approval mismatch")
    return [
        {"id": 470656723, "tag": stable["tag"], "prerelease": False,
         "head": stable["head_sha"], "checkout": stable["checkout_sha"],
         "tree": stable["source_tree"], "assets": stable["assets"]},
        {"id": 470929760, "tag": beta["tag"], "prerelease": True,
         "head": candidate["candidate_head"], "checkout": candidate["checkout"],
         "tree": candidate["tree"], "assets": beta["assets"]},
        {"id": 480666313, "tag": beta2["tag"], "prerelease": True,
         "head": q["original_candidate"], "checkout": q["source_commit"],
         "tree": q["source_tree"], "assets": beta2["assets"]},
    ]


def validate_links(specs, *markdown):
    for spec in specs:
        tag = spec["tag"]
        for name in (f"ManoStudio-Setup-{tag}-x64.exe", f"ManoStudio-{tag}-Windows-x64.zip"):
            url = RELEASE_URL + tag + "/" + name
            if name not in spec["assets"] or any("(" + url + ")" not in doc for doc in markdown):
                raise ValueError("Missing canonical public download: " + url)


def validate_provenance(specs, ledger):
    # The public tag and candidate checkout can be different commits with an
    # identical tree. Require the exact three values for each release row.
    rows = [tuple(cell.strip() for cell in line.strip("|").split("|"))
            for line in ledger.splitlines() if line.startswith("|")]
    for spec in specs:
        expected = tuple(f"`{spec[key]}`" for key in ("tag", "head", "checkout", "tree"))
        matching = [row for row in rows if row and row[0] == expected[0]]
        if matching != [expected]:
            raise ValueError(spec["tag"] + ": public source provenance row mismatch")


def check(specs, get=fetch):
    failures = []
    stable = [s for s in specs if s["prerelease"] is False]
    if len(stable) != 1 or get("/releases/latest").get("id") != stable[0]["id"]:
        failures.append("Latest Stable identity mismatch")
    for s in specs:
        tag = s["tag"]
        release = get("/releases/" + str(s["id"]))
        if (release.get("id") != s["id"] or release.get("tag_name") != tag
                or release.get("draft") is not False or release.get("prerelease") is not s["prerelease"]
                or not release.get("published_at")):
            failures.append(tag + ": release identity mismatch")
        ref = get("/git/ref/tags/" + tag).get("object", {})
        if ref.get("type") != "commit" or ref.get("sha") != s["head"]:
            failures.append(tag + ": tag target mismatch")
        for source in dict.fromkeys((s["head"], s["checkout"])):
            commit = get("/git/commits/" + source)
            if commit.get("sha") != source or commit.get("tree", {}).get("sha") != s["tree"]:
                failures.append(tag + ": approved source tree mismatch at " + source)
        assets = release.get("assets", [])
        if (len(assets) != len(s["assets"])
                or {a.get("name"): a.get("digest") for a in assets} != {k:"sha256:"+v for k,v in s["assets"].items()}
                or any(a.get("state") != "uploaded" or not isinstance(a.get("size"), int) or a["size"] <= 0
                       or a.get("browser_download_url") != RELEASE_URL + tag + "/" + a.get("name", "") for a in assets)):
            failures.append(tag + ": asset identity mismatch")
        print(f"{tag}: checked release {s['id']}, {len(assets)} assets")
    return failures


def main():
    specs = targets()
    ledger = (ROOT / "docs/DOWNLOADS.md").read_text(encoding="utf-8")
    validate_links(specs, (ROOT / "README.md").read_text(encoding="utf-8"), ledger)
    validate_provenance(specs, ledger)
    failures = check(specs)
    if failures:
        raise SystemExit("\n".join(failures))
    print("All public release tags, approved source trees, exact asset metadata and download links verified.")


if __name__ == "__main__":
    main()
