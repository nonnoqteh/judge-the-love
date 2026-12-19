#!/usr/bin/python3 -I
"""Preview old project image tags. Only --apply untags eligible images."""
import fcntl
import json
import re
import subprocess
import sys
import time
from pathlib import Path

STATE = Path("/var/lib/mewo-release")


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, timeout=60).strip()


def eligible(tag, info, protected, used, now):
    revision = (info["Config"].get("Labels") or {}).get("org.opencontainers.image.revision", "")
    return (re.fullmatch("[0-9a-f]{40}", revision) is not None
            and revision[:12] == tag and tag not in protected
            and info["Id"] not in used and info["Created"] < now - 7*86400)


def plan():
    if (STATE/"pending").exists():
        sys.exit("Deployment pending. Skipping image maintenance.")
    previous, current = (STATE/"success").read_text().split()
    if not re.fullmatch("[0-9a-f]{12}", previous) or not re.fullmatch("[0-9a-f]{40}", current):
        sys.exit("Invalid deployment state")
    used = set(docker("ps", "-aq", "--no-trunc").splitlines())
    used = {docker("inspect", "-f", "{{.Image}}", cid) for cid in used}
    from datetime import datetime
    for tag in docker("image", "ls", "mewo", "--format", "{{.Tag}}").splitlines():
        if not re.fullmatch("[0-9a-f]{12}", tag):
            continue
        name = "mewo:" + tag
        info, = json.loads(docker("image", "inspect", name))
        info["Created"] = datetime.fromisoformat(info["Created"].replace("Z", "+00:00")).timestamp()
        if eligible(tag, info, {previous, current[:12]}, used, time.time()):
            yield name


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["--apply"]):
        sys.exit("Usage: mewo-disk [--apply]")
    with (STATE/"lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        candidates = list(plan())
        print("Eligible tags:", ", ".join(candidates) or "none")
        if sys.argv[1:]:
            for name in candidates:
                print(docker("image", "rm", "--no-prune", name))
    print(docker("system", "df"))
