import runpy
import sqlite3

stats = runpy.run_path("deploy/monitor/status.py")
eligible = runpy.run_path("deploy/monitor/disk.py")["eligible"]
db = sqlite3.connect(":memory:")
assert stats["usage"]((100, 25), (300, 75)) == 75
row = stats["snapshot"](db)
assert 0 <= row[1] <= 100 and 0 <= row[2] <= 100
stats["record"](db, row)
stats["report"](db, row[0])
t = row[0] + stats["DAY"] * 8
for i in range(3):
    now = t + i*60
    stats["record"](db, (now, 98, 95, 50, 25, 92, 1, 94))
    assert len(stats["warnings"](db, now)) == (2 if i < 2 else 4)
assert db.execute("SELECT count(*) FROM samples").fetchone()[0] == 3
assert stats["warnings"](db, t+400) == ["stale samples"]

info = {"Config":{"Labels":{"org.opencontainers.image.revision":"a"*40}},
        "Id":"id","Created":0}
tag = "a"*12
assert eligible(tag, info, set(), set(), t)
assert not eligible(tag, info, {tag}, set(), t)
assert not eligible(tag, info, set(), {"id"}, t)
assert not eligible(tag, info, set(), set(), 100)
assert not eligible("b"*12, info, set(), set(), t)
assert not eligible(tag, dict(info,Config={}), set(), set(), t)
print("Resource monitor and retention tests passed")
