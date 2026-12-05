"""Retire only the two explicitly approved never-published legacy drafts."""
import argparse
import json
from pathlib import Path
import subprocess

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
RETIRE = {460598745, 460607136}
PRESERVE = 470656723


def need(ok, message):
    if not ok:
        raise ValueError(message)


def gh(*args):
    return subprocess.check_output(["gh", "api", *args])


def api(path):
    return json.loads(gh(API + path))


def identity(release):
    keys = ("id", "tag_name", "name", "target_commitish", "draft", "prerelease", "published_at")
    value = {key: release[key] for key in keys}
    value["assets"] = sorted([
        {key: asset.get(key) for key in ("id", "name", "size", "digest")}
        for asset in release["assets"]
    ], key=lambda asset: asset["id"])
    return value


def check_published(expected):
    actual = api("/releases/" + str(PRESERVE))
    need(expected["id"] == PRESERVE and actual["draft"] is False
         and actual["tag_name"] == "v1.0.0" and actual["prerelease"] is False
         and identity(actual) == expected, "Public Stable differs: stop")
    ref = api("/git/ref/tags/v1.0.0")
    need(ref["object"]["type"] == "commit" and ref["object"]["sha"] == expected["target_commitish"],
         "Public Stable tag differs: stop")


def check_draft(expected):
    need(expected["id"] in RETIRE and expected["draft"] is True and expected["published_at"] is None,
         "Not an approved unpublished legacy draft")
    actual = api("/releases/" + str(expected["id"]))
    need(identity(actual) == expected and actual["draft"] is True and actual["published_at"] is None,
         "Legacy draft changed: stop")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--delete", action="store_true")
    args = parser.parse_args()
    record = json.loads(Path("docs/archive/legacy-release-retirement.json").read_text())
    need({x["id"] for x in record["retire"]} == RETIRE and len(record["retire"]) == 2,
         "Wrong retirement inventory")
    check_published(record["preserve"])
    for item in record["retire"]:
        check_draft(item)
        print("Verified legacy draft", item["id"], "assets", len(item["assets"]), flush=True)
    if not args.delete:
        print("Read-only verification passed")
        return
    for item in record["retire"]:
        check_published(record["preserve"])
        check_draft(item)
        gh("--method", "DELETE", API + "/releases/" + str(item["id"]))
        print("Deleted obsolete draft", item["id"], flush=True)
    check_published(record["preserve"])
    listing = json.loads(gh("--paginate", "--slurp", API + "/releases?per_page=100"))
    need(not any(x["id"] in RETIRE for page in listing for x in page), "Legacy draft still listed")
    print("Both obsolete drafts absent; public Stable preserved exactly")


if __name__ == "__main__":
    main()
