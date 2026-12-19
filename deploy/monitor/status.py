#!/usr/bin/python3 -I
"""Bounded host statistics. No HTTP listener or Docker socket required."""
import sqlite3
import sys
import time
from pathlib import Path
from datetime import datetime

DB = "/var/lib/mewo-monitor/host.sqlite"
DAY = 86400


def counters():
    # guest and guest_nice are already included in user and nice.
    with open("/proc/stat") as f:
        values = list(map(int, f.readline().split()[1:9]))
    return sum(values), values[3] + values[4]


def usage(before, after):
    total, idle = (a - b for b, a in zip(before, after))
    if total <= 0 or not 0 <= idle <= total:
        raise ValueError("Invalid CPU interval")
    return round(100 * (1 - idle / total), 1)


def snapshot(db):
    import os
    boot = Path("/proc/sys/kernel/random/boot_id").read_text().strip()
    now = int(time.time())
    db.execute("CREATE TABLE IF NOT EXISTS baseline (boot TEXT, ts INTEGER, total INTEGER, idle INTEGER)")
    last = db.execute("SELECT * FROM baseline").fetchone()
    if last and last[0] == boot and 10 <= now-last[1] <= 180:
        before = last[2:]
    else:
        before = counters()
        time.sleep(1)
    after = counters()
    cpu = usage(before, after)
    with db:
        db.execute("DELETE FROM baseline")
        db.execute("INSERT INTO baseline VALUES(?,?,?,?)", (boot, now, *after))
    mem = {s.split(':')[0]: int(s.split()[1]) for s in Path("/proc/meminfo").read_text().splitlines()}
    disk = os.statvfs("/")
    available = mem["MemAvailable"]
    return (int(time.time()), cpu, round(100*(1-available/mem["MemTotal"]), 1),
            available // 1024, (mem["SwapTotal"]-mem["SwapFree"]) // 1024,
            round(100*(1-disk.f_bavail/disk.f_blocks), 1),
            round(disk.f_bavail*disk.f_frsize/2**30, 2),
            round(100*(1-disk.f_favail/disk.f_files), 1) if disk.f_files else 0)


def record(db, row):
    with db:
        db.execute("""CREATE TABLE IF NOT EXISTS samples
          (ts INTEGER PRIMARY KEY, cpu REAL, ram REAL, available INTEGER,
           swap INTEGER, disk REAL, free REAL, inodes REAL)""")
        db.execute("INSERT OR REPLACE INTO samples VALUES(?,?,?,?,?,?,?,?)", row)
        db.execute("DELETE FROM samples WHERE ts <= ?", (row[0]-7*DAY,))


def warnings(db, now):
    recent = db.execute("SELECT * FROM samples WHERE ts >= ? ORDER BY ts DESC LIMIT 3",
                        (now-210,)).fetchall()
    if not recent:
        return ["stale samples"]
    alerts = []
    if len(recent) == 3:
        if min(r[1] for r in recent) >= 90:
            alerts.append("CPU >= 90%")
        if max(r[3] for r in recent) < 128:
            alerts.append("available RAM < 128 MiB")
    if recent[0][5] >= 85 or recent[0][6] < 2:
        alerts.append("low disk space")
    if recent[0][7] >= 90:
        alerts.append("low free inodes")
    return alerts


def report(db, now):
    row = db.execute("SELECT * FROM samples ORDER BY ts DESC LIMIT 1").fetchone()
    if not row:
        sys.exit("No samples yet")
    ts, cpu, ram, available, swap, disk, free, inodes = row
    print(datetime.fromtimestamp(ts).astimezone().isoformat())
    print(f"CPU {cpu}% | RAM {ram}% ({available} MiB available) | Swap {swap} MiB")
    print(f"Disk / {disk}% ({free} GiB free) | Inodes {inodes}%")
    for hours in (24, 168):
        count, avg, peak, low, minimum = db.execute(
            "SELECT count(*), avg(cpu), max(cpu), min(available), min(free) FROM samples WHERE ts>=?",
            (now-hours*3600,)).fetchone()
        if count:
            print(f"{hours}h ({count} samples): CPU avg {avg:.1f}% peak {peak}% | "
                  f"min RAM available {low} MiB | min disk free {minimum} GiB")
    print("Status:", ", ".join(warnings(db, now)) or "OK")


if __name__ == "__main__":
    if sys.argv[1:] == ["--sample"]:
        db = sqlite3.connect(DB)
        row = snapshot(db)
        record(db, row)
        alerts = warnings(db, row[0])
        if alerts:
            print("<4>MEWO WARNING", ", ".join(alerts), flush=True)
    elif not sys.argv[1:]:
        report(sqlite3.connect("file:"+DB+"?mode=ro", uri=True), int(time.time()))
    else:
        sys.exit("Usage: mewo-status [--sample]")
