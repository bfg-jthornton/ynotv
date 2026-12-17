"""Compare the two remote branches, allowing reviewed pairs of file versions."""
import json
import os
from pathlib import Path
import subprocess
import sys


def git(*args):
    return subprocess.check_output(["git", *args]).decode("utf-8")


def snapshot(ref):
    entries = git("ls-tree", "-rz", ref, "--", "packages", "package.json",
                  "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", "scripts")
    files = {}
    for entry in entries.split("\0"):
        if entry:
            metadata, path = entry.split("\t", 1)
            files[path] = metadata.split()[-1]
    return files


def main():
    windows = git("rev-parse", "refs/remotes/origin/local/ynotv-with-my-updates").strip()
    android = git("rev-parse", "refs/remotes/origin/android-tv").strip()
    left, right = snapshot(windows), snapshot(android)
    reviewed = json.loads(git("show", android + ":.github/platform-differences.json"))
    pending = {}
    for path in sorted(left.keys() | right.keys()):
        pair = [left.get(path), right.get(path)]
        if pair[0] != pair[1] and reviewed.get(path) != pair:
            pending[path] = pair

    report = (f"Windows `{windows[:10]}` and Android TV `{android[:10]}`\n\n"
              f"Files needing review: {len(pending)}\n")
    if pending:
        report += ("\nSee docs/platform-sync.md. File versions appear in Windows, "
                   "Android order. A null means the file is missing.\n\n"
                   "```json\n" + json.dumps(pending, indent=2) + "\n```\n")
    print(report)
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as out:
            out.write(report)
    return int(bool(pending))


if __name__ == "__main__":
    sys.exit(main())
