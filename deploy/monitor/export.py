#!/usr/bin/python3 -I
"""Publish a small allowlisted report to the paired SSH account, with no network calls."""
import grp
import json
import os
from pathlib import Path
import re
import sqlite3
import time

HOME = Path('/var/lib/mewo-panel')
RELEASE = Path('/var/lib/mewo-release/success')
FETCH = Path('/opt/mewoghaser-kie/.git/FETCH_HEAD')
BACKUPS = Path('/var/lib/docker/volumes/mewoghaser_backups/_data')


def samples(db, now):
    db.execute('PRAGMA trusted_schema=OFF')
    latest = db.execute('SELECT ts,cpu,ram,available,swap,disk,free,inodes FROM samples ORDER BY ts DESC LIMIT 1').fetchone()
    if not latest:
        return {}
    def trend(seconds, span):
        return db.execute('''SELECT max(ts),round(avg(cpu),1),round(avg(ram),1)
            FROM samples WHERE ts>? AND ts<=? GROUP BY ts/? ORDER BY 1''',
                          (now-span, now, seconds)).fetchall()
    return dict(latest=latest, day=trend(300,86400), week=trend(3600,604800),
                recent=db.execute('SELECT cpu,available FROM samples WHERE ts>=? ORDER BY ts DESC LIMIT 3',
                                  (now-210,)).fetchall())


def metadata(release, fetch, backups):
    data = {}
    try:
        version = release.read_text().split()[1]
        if re.fullmatch('[a-f0-9]{40}', version):
            data.update(version=version, deployed=int(release.stat().st_ctime))
    except (OSError, IndexError):
        pass
    try:
        for line in fetch.read_text().splitlines():
            if "branch 'main' of https://github.com/nonnoqteh/mewoghaser-kie" in line:
                sha = line.split()[0]
                if re.fullmatch('[a-f0-9]{40}', sha):
                    data.update(main=sha, checked=int(fetch.stat().st_mtime))
                break
    except OSError:
        pass
    try:
        data['backup'] = max((int(p.stat().st_mtime) for p in backups.iterdir()
                              if re.fullmatch(r'mewo-\d{8}T\d{6}Z\.dump',p.name)
                              and not p.is_symlink() and p.is_file() and p.stat().st_size),default=None)
    except OSError:
        pass
    return data


if __name__ == '__main__':
    now = int(time.time())
    data = metadata(RELEASE, FETCH, BACKUPS)
    data['generated'] = now
    try:
        db = sqlite3.connect('file:/var/lib/mewo-monitor/host.sqlite?mode=ro', uri=True)
        data.update(samples(db, now))
    except sqlite3.Error:
        print('<4>Monitor history unavailable')
    tmp = HOME/'health.new'
    tmp.write_text(json.dumps(data, separators=(',',':')))
    os.chown(tmp,0,grp.getgrnam('mewo-panel').gr_gid)
    tmp.chmod(0o640)
    tmp.replace(HOME/'health.json')
