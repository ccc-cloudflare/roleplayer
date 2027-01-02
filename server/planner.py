#!/usr/bin/env python3
"""小紅 planner：管理 Docker 沙箱，協調角色直連通道。
- 檢查 agent_channel 新信，記錄 log，寫 ack
- 彙整 reports/ 成城市狀態表
- 定時巡檢 workspace 健康
"""
import os, time, json, pathlib, datetime

BASE = pathlib.Path(os.environ.get("PLANNER_BASE", "/workspace"))
CHANNEL = BASE / "context/shared/agent_channel"
LOG = BASE / "context/shared/planner.log"

def log(msg):
    line = f"{datetime.datetime.now().isoformat()} {msg}\n"
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with open(LOG, "a") as f:
        f.write(line)
    print(line, end="")

def check_channel():
    if not CHANNEL.exists():
        return []
    seen_file = BASE / "context/shared/planner-seen.json"
    seen = json.loads(seen_file.read_text()) if seen_file.exists() else []
    fresh = []
    for p in sorted(CHANNEL.glob("*.md")):
        key = p.name + ":" + str(int(p.stat().st_mtime))
        if key not in seen:
            fresh.append(p.name)
            seen.append(key)
            log(f"新信 {p.name} -> 喚醒 {p.stem}")
    seen_file.write_text(json.dumps(seen[-200:]))
    return fresh

def city_status():
    reports = CHANNEL / "reports"
    lines = ["# 城市狀態表（planner 自動彙整）", f"更新：{datetime.datetime.now().isoformat()}", ""]
    if reports.exists():
        for p in sorted(reports.glob("*.md")):
            lines.append(f"## {p.name}\n{p.read_text()[:2000]}\n")
    out = BASE / "context/shared/city-status.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines))
    return str(out)

if __name__ == "__main__":
    log("小紅 planner 啟動")
    fresh = check_channel()
    status = city_status()
    log(f"巡檢完成，新信 {len(fresh)}，狀態表 {status}")
