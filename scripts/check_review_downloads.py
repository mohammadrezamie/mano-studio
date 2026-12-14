"""Read-only public release availability/provenance check; no binary download or write.

GitHub metadata is not a security certification or signature verification.
Historical temporary Actions artifacts are not product distribution targets.
"""
import json
import os
import re
from pathlib import Path
import urllib.request

REPO = "mohammadrezamie/mano-studio"
RELEASE_URL = "https://github.com/" + REPO + "/releases/download/"
ROOT = Path(__file__).resolve().parents[1]


def fetch(path, *, authenticated=True):
    request = urllib.request.Request(
        "https://api.github.com/repos/" + REPO + path,
        headers={"Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28",
                 "User-Agent": "Mano-Studio-public-release-check"},
    )
    token = os.environ.get("GITHUB_TOKEN") if authenticated else None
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
    if beta2["tag"] != "v1.1.0-beta.2" or beta2["channel"] != "beta" or beta2["publication_approved"] is not True or beta2["automatic_install_approved"] is not False or beta2["system_runtime_required"] is not True:
        raise ValueError("Beta 2 approval mismatch")
    specs = [
        {"id": 470656723, "tag": stable["tag"], "prerelease": False,
         "head": stable["head_sha"], "checkout": stable["checkout_sha"],
         "tree": stable["source_tree"], "assets": stable["assets"]},
        {"id": 470929760, "tag": beta["tag"], "prerelease": True,
         "head": candidate["candidate_head"], "checkout": candidate["checkout"],
         "tree": candidate["tree"], "assets": beta["assets"]},
        {"id": 480666313, "tag": beta2["tag"], "prerelease": True,
         "head": "ed8e2752e3795ece254f13d7ff075404ea9ec755", "checkout": "d4dde09205a9e6dd8f7a0c52aa32e425d7dfb3d9",
         "tree": beta2["source_tree"], "assets": beta2["assets"]},
    ]
    record = json.loads((root / "docs/release-evidence/owner-offline-public-readback-20261214.json").read_text(encoding="utf-8"))
    pins = json.loads((root / "docs/release-evidence/retained-offline-candidate-pins.json").read_text(encoding="utf-8"))
    if record["scope"] != "log-transcribed-publication-readback" or record["run"] != 49176363746 or set(record["channels"]) != {"stable", "beta"}:
        raise ValueError("Offline publication identity mismatch")
    for channel in ("stable", "beta"):
        q, p = record["channels"][channel], pins[channel]
        tag = "v" + p["version"]
        setup = f"ManoStudio-Setup-{tag}-x64.exe"
        if (q["version"] != p["version"] or q["channel"] != channel or q["source"] != p["head"] or q["checkout"] != p["checkout"]
                or q["tree"] != p["tree"] or q["public_readback_verified"] is not True or q["automatic_install_approved"] is not False
                or q["assets"][setup] != [p["setup_bytes"], p["setup_sha256"]]
                or set(q["assets"]) != {setup, setup+".sha256", "qualification.json", "Evergreen-Agreement.txt", "option-ext-0.2.0.crate"}):
            raise ValueError("Offline public readback mismatch")
        specs.append({"id": q["release_id"], "tag": tag, "prerelease": channel == "beta",
                      "latest": channel == "stable", "recommended": True, "head": q["source"], "checkout": q["checkout"], "tree": q["tree"],
                      "assets": {k: v[1] for k, v in q["assets"].items()},
                      "sizes": {k: v[0] for k, v in q["assets"].items()}})
    return extend_catalogue(specs, read_extension(root))



# New manual releases extend the historical catalogue without rewriting its
# frozen approval or readback records. This is a monitor input, NOT a publisher
# or an approval mechanism. Signed feeds require a different reviewed contract.
EXTENSION = "docs/release-evidence/subsequent-manual-publications.json"


def unique_fields(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate publication JSON field: " + key)
        result[key] = value
    return result


def read_extension(root):
    path = root / EXTENSION
    with path.open("rb") as stream:
        raw = stream.read(1024 * 1024 + 1)
    if len(raw) > 1024 * 1024:
        raise ValueError("Publication extension exceeds size bound")
    return json.loads(raw.decode("utf-8"), object_pairs_hook=unique_fields)


def extend_catalogue(baseline, extension):
    def require(ok, message):
        if not ok:
            raise ValueError("Publication extension: " + message)

    def positive(value):
        return type(value) is int and value > 0

    def digest(value, length):
        return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{" + str(length) + "}", value) is not None

    require(isinstance(extension, dict) and set(extension) == {"schema", "scope", "releases"}
            and type(extension["schema"]) is int and extension["schema"] == 1
            and extension["scope"] == "subsequent-manual-offline-publications"
            and isinstance(extension["releases"], list) and len(extension["releases"]) <= 500,
            "invalid ledger structure")
    specs = [dict(s) for s in baseline]
    tags = {s["tag"] for s in specs}
    ids = {s["id"] for s in specs}
    previous = {}
    for prerelease in (False, True):
        current = [s for s in specs if s["prerelease"] is prerelease and s.get("recommended") is True]
        require(len(current) == 1, "invalid baseline recommendation")
        previous[prerelease] = current[0]
    required = {"tag", "channel", "release_id", "previous_tag", "head", "checkout", "tree",
                "assets", "publication_run_id", "readback_job_id", "owner_approval",
                "full_offline_setup", "public_readback_verified", "automatic_install_approved",
                "distribution"}
    for record in extension["releases"]:
        require(isinstance(record, dict) and set(record) == required, "invalid record fields")
        tag, channel = record["tag"], record["channel"]
        key = version_key(tag)
        require(channel in ("stable", "beta") and (channel == "stable") is key[3], "channel mismatch")
        beta = channel == "beta"
        prior = previous[beta]
        require(record["previous_tag"] == prior["tag"] and key > version_key(prior["tag"]),
                "nonmonotonic or disconnected channel history")
        release_id = record["release_id"]
        require(positive(release_id) and release_id not in ids and tag not in tags, "duplicate release identity")
        require(all(digest(record[k], 40) for k in ("head", "checkout", "tree")), "invalid source identity")
        require(positive(record["publication_run_id"]) and positive(record["readback_job_id"]), "missing evidence identity")
        require(isinstance(record["owner_approval"], str) and re.fullmatch(
            r"https://github\.com/mohammadrezamie/mano-studio/issues/[1-9][0-9]*#issuecomment-[1-9][0-9]*",
            record["owner_approval"]) is not None, "missing owner approval reference")
        require(record["full_offline_setup"] is True and record["public_readback_verified"] is True
                and record["automatic_install_approved"] is False
                and record["distribution"] == "unsigned-manual-only", "unsupported distribution or approval state")
        setup = f"ManoStudio-Setup-{tag}-x64.exe"
        assets = record["assets"]
        require(isinstance(assets, dict) and set(assets) == {setup, setup+".sha256",
                "qualification.json", "Evergreen-Agreement.txt", "option-ext-0.2.0.crate"},
                "unexpected asset inventory")
        for size_hash in assets.values():
            require(isinstance(size_hash, list) and len(size_hash) == 2 and positive(size_hash[0])
                    and size_hash[0] <= 512 * 1024 * 1024 and digest(size_hash[1], 64),
                    "invalid asset length or digest")
        # A small runtime-required installer must never be recommended by this
        # manual offline catalogue. The actual bundled-runtime proof is reviewed
        # separately; size is only a conservative sanity check, not proof.
        require(assets[setup][0] > 100 * 1024 * 1024, "Setup is too small for the current offline prerequisite contract")
        spec = {"id": release_id, "tag": tag, "prerelease": beta,
                "recommended": True, "latest": not beta,
                **{k: record[k] for k in ("head", "checkout", "tree")},
                "assets": {name: v[1] for name, v in assets.items()},
                "sizes": {name: v[0] for name, v in assets.items()}}
        prior["recommended"] = False
        prior["latest"] = False
        previous[beta] = spec
        specs.append(spec)
        tags.add(tag)
        ids.add(release_id)
    return specs


# Check the complete anonymously visible catalogue, not only the known IDs.
# The separate pinned metadata check below remains responsible for hashes,
# source trees and individual asset inventory. Unknown public versions must
# be reviewed and added to the ledger; drafts are not public releases.
def version_key(tag):
    if not isinstance(tag, str):
        raise ValueError("Invalid release version")
    match = re.fullmatch(r"v(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})(?:-beta\.([1-9][0-9]{0,9}))?", tag)
    if not match:
        raise ValueError("Invalid release version: " + tag)
    major, minor, patch = (int(match[i]) for i in (1, 2, 3))
    beta = int(match[4]) if match[4] is not None else None
    if max(major, minor, patch, beta or 0) > 2**32-1:
        raise ValueError("Release version out of range: " + tag)
    return (major, minor, patch, beta is None, beta or 0)


def public_catalog(get):
    rows = []
    for page in range(1, 11):
        batch = get(f"/releases?per_page=100&page={page}")
        if not isinstance(batch, list) or len(batch) > 100:
            raise ValueError("Invalid public release catalogue page")
        rows.extend(batch)
        if len(batch) < 100:
            return rows
    raise ValueError("Public release catalogue exceeds bounded pagination")


def check_catalog(specs, get):
    expected = {}
    seen_ids = set()
    for spec in specs:
        tag, release_id = spec["tag"], spec["id"]
        key = version_key(tag)
        if (tag in expected or type(release_id) is not int or release_id <= 0
                or release_id in seen_ids or spec["prerelease"] is not (not key[3])):
            raise ValueError("Invalid or duplicate approved release identity")
        expected[tag] = spec
        seen_ids.add(release_id)
    failures = []
    public = {}
    ids = set()
    for release in public_catalog(get):
        if not isinstance(release, dict) or type(release.get("draft")) is not bool:
            raise ValueError("Invalid release catalogue entry")
        if release["draft"]:
            continue
        tag, release_id = release.get("tag_name"), release.get("id")
        if (not isinstance(tag, str) or type(release_id) is not int or release_id <= 0
                or type(release.get("prerelease")) is not bool
                or not isinstance(release.get("published_at"), str) or not release["published_at"]):
            raise ValueError("Invalid public release identity")
        if tag in public or release_id in ids:
            raise ValueError("Duplicate public release identity: " + tag)
        public[tag] = release
        ids.add(release_id)
        spec = expected.get(tag)
        if spec is None:
            failures.append("Untracked public release: " + tag)
        elif release_id != spec["id"] or release["prerelease"] is not spec["prerelease"]:
            failures.append(tag + ": catalogue identity mismatch")
    for tag in expected.keys() - public.keys():
        failures.append("Approved release not publicly visible: " + tag)
    for prerelease in (False, True):
        channel = "Beta" if prerelease else "Stable"
        lane = [s for s in specs if s["prerelease"] is prerelease]
        recommended = [s for s in lane if s.get("recommended") is True]
        if len(recommended) != 1 or max(lane, key=lambda s: version_key(s["tag"])) != recommended[0]:
            failures.append(channel + ": recommended release is not the newest approved version")
            continue
        current = recommended[0]
        if current["tag"] not in public:
            failures.append(channel + ": recommended release not public")
        if not prerelease:
            latest = get("/releases/latest")
            if (not isinstance(latest, dict) or latest.get("id") != current["id"]
                    or latest.get("tag_name") != current["tag"]
                    or latest.get("draft") is not False or latest.get("prerelease") is not False):
                failures.append("Anonymous Latest Stable identity mismatch")
    return failures


def current_download_rows(document, heading, header, surface):
    lines = document.splitlines()
    sections = [i for i, line in enumerate(lines) if re.fullmatch(heading, line)]
    if len(sections) != 1:
        raise ValueError(f"Recommended download section missing or ambiguous: {surface}")
    body = []
    for line in lines[sections[0] + 1:]:
        if line.startswith(("## ", "### ")):
            break
        body.append(line.strip())
    cells = lambda line: [cell.strip() for cell in line[1:-1].split("|")]
    start = next((i for i, line in enumerate(body) if line.startswith("|")), None)
    if start is None or not body[start].endswith("|") or cells(body[start]) != header:
        raise ValueError(f"Recommended download table header mismatch: {surface}")
    table = []
    for line in body[start + 1:]:
        if not line.startswith("|"):
            break
        if not line.endswith("|"):
            raise ValueError(f"Recommended download table row mismatch: {surface}")
        table.append(cells(line))
    if (not table or len(table[0]) != len(header)
            or any(not re.fullmatch(r":?-{3,}:?", cell) for cell in table[0])
            or any(len(row) != len(header) for row in table[1:])):
        raise ValueError(f"Recommended download table structure mismatch: {surface}")
    return table[1:]


def validate_current_downloads(specs, document, *, ledger):
    surface = "Download Center" if ledger else "README"
    heading = r"## Current full offline releases(?: — .+)?" if ledger else r"## Download"
    package = "Setup" if ledger else "Windows x64"
    supporting = "Checksums and qualification" if ledger else "Status"
    rows = current_download_rows(document, heading, ["Channel", package, supporting], surface)
    recommended = sorted((s for s in specs if s.get("recommended") is True), key=lambda s: s["prerelease"])
    if [s["prerelease"] for s in recommended] != [False, True] or len(rows) != len(recommended):
        raise ValueError(f"Recommended download must list one Stable and one Beta: {surface}")
    release_prefix = "https://github.com/" + REPO + "/releases/tag/"
    link = r"\[([^\[\]]+)\]\((https://[^\s()]+)\)"
    for (channel_cell, setup_cell, supporting_cell), spec in zip(rows, recommended):
        tag = spec["tag"]
        channel = "Beta" if spec["prerelease"] else "Stable"
        label = f"{channel} {tag.removeprefix('v')}"
        notes_url = release_prefix + tag
        asset_prefix = RELEASE_URL + tag + "/"
        setup = f"ManoStudio-Setup-{tag}-x64.exe"
        setup_match = re.fullmatch(link, setup_cell)
        channel_ok = channel_cell == f"**{label}**"
        if ledger:
            channel_ok = channel_cell == f"[{label}]({notes_url})"
            evidence_links = [re.fullmatch(link, item.strip()) for item in supporting_cell.split("·")]
            expected = {asset_prefix + name for name in spec["assets"] if name != setup}
            evidence_ok = (all(evidence_links) and len(evidence_links) == len(expected)
                           and {match[2] for match in evidence_links} == expected)
        else:
            status = "Prerelease" if spec["prerelease"] else "Latest"
            evidence_ok = supporting_cell == f"[{status}]({notes_url})"
        if (not channel_ok or not evidence_ok or not setup_match
                or setup_match[2] != asset_prefix + setup or setup not in spec["assets"]):
            raise ValueError(f"Recommended download mismatch for {label}: {surface}")


def validate_links(specs, readme, ledger):
    for spec in specs:
        tag = spec["tag"]
        setup = f"ManoStudio-Setup-{tag}-x64.exe"
        portable = f"ManoStudio-{tag}-Windows-x64.zip"
        for name in (setup, portable) if portable in spec["assets"] else (setup,):
            url = RELEASE_URL + tag + "/" + name
            if name not in spec["assets"] or any("(" + url + ")" not in doc for doc in (readme, ledger)):
                raise ValueError("Missing canonical public download: " + url)
    validate_current_downloads(specs, readme, ledger=False)
    validate_current_downloads(specs, ledger, ledger=True)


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
    stable = [s for s in specs if s.get("latest") is True and s["prerelease"] is False]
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
                       or ("sizes" in s and a.get("size") != s["sizes"].get(a.get("name")))
                       or a.get("browser_download_url") != RELEASE_URL + tag + "/" + a.get("name", "") for a in assets)):
            failures.append(tag + ": asset identity mismatch")
        print(f"{tag}: checked release {s['id']}, {len(assets)} assets")
    return failures


def main():
    specs = targets()
    ledger = (ROOT / "docs/DOWNLOADS.md").read_text(encoding="utf-8")
    validate_links(specs, (ROOT / "README.md").read_text(encoding="utf-8"), ledger)
    validate_provenance(specs, ledger)
    failures = check_catalog(specs, get=lambda path: fetch(path, authenticated=False))
    failures.extend(check(specs))
    if failures:
        raise SystemExit("\n".join(failures))
    print("Anonymous public catalogue, recommended Stable/Beta identities, approved source trees, exact asset metadata and download links verified.")


if __name__ == "__main__":
    main()
