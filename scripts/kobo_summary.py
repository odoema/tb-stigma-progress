#!/usr/bin/env python3
"""Build the public, totals-only summary for the TB Stigma Assessment website.

Pulls submissions for the four questionnaires from the KoboToolbox API and writes
data/summary.json. Only counts are written: no names, IDs, GPS points, free text
or individual records ever leave this script.

Environment:
  KOBO_TOKEN   KoboToolbox API token (GitHub secret; never commit it)
  KOBO_SERVER  optional, default https://kf.kobotoolbox.org
"""
import json
import os
import statistics
import sys
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timezone

CONFIG = "kobo_config.json"
OUT = "data/summary.json"

# Fields per questionnaire, as named in the XLSForms (Appendices I-IV).
FORMS = {
    "pwtb": {"label": "People with TB", "date": "id05",
             "profile": {"Sex": "stp_j", "Age group": "stp_k", "Residence": "p10", "Type of TB": "stp_n"}},
    "fam": {"label": "Family members", "date": "fa_date",
            "profile": {"Sex": "stp_j", "Age group": "stp_k", "Residence": "s11", "Relationship": "stp_l"}},
    "com": {"label": "Community adults", "date": "co_date",
            "profile": {"Sex": "co_j", "Age group": "co_k", "Residence": "co_area"}},
    "hw": {"label": "Health workers", "date": "hc_date",
           "profile": {"Sex": "hc_j", "Age group": "hc_k", "Cadre": "u101"}},
}
SHORT_MINUTES = 15  # completed interviews shorter than this are flagged for review


def fetch_all(server, token, uid):
    url = f"{server.rstrip('/')}/api/v2/assets/{uid}/data.json?limit=1000"
    rows = []
    while url:
        req = urllib.request.Request(url, headers={"Authorization": f"Token {token}", "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as r:
            page = json.load(r)
        rows.extend(page.get("results", []))
        url = page.get("next")
    return rows


def flatten(rec):
    """Kobo keys carry group paths (e.g. 'ident/id04/tbu'); keep the last segment."""
    out = {}
    for k, v in rec.items():
        out[k.split("/")[-1]] = v
    return out


def parse_time(s):
    if not s:
        return None
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None


def day_of(rec, date_field):
    d = rec.get(date_field) or rec.get("today") or (rec.get("_submission_time") or "")[:10]
    return str(d)[:10] if d else None


def summarise(key, records, start=None):
    spec = FORMS[key]
    status = Counter()
    done_by_unit = Counter()
    status_by_unit = defaultdict(Counter)
    by_day = Counter()
    profile = {dim: Counter() for dim in spec["profile"]}
    durations = []
    gps = 0
    uids = Counter()
    for raw in records:
        r = flatten(raw)
        day = day_of(r, spec["date"])
        if start and day and day < start:
            continue  # test or training record from before fieldwork began
        st = r.get("final_status") or "unknown"
        unit = str(r.get("tbu") or "unknown")
        status[st] += 1
        status_by_unit[unit][st] += 1
        if r.get("uid"):
            uids[r["uid"]] += 1
        if st != "completed":
            continue
        done_by_unit[unit] += 1
        if day:
            by_day[day] += 1
        for dim, field in spec["profile"].items():
            profile[dim][str(r.get(field) or "not_recorded")] += 1
        a, b = parse_time(r.get("start")), parse_time(r.get("end"))
        if a and b and b > a:
            durations.append((b - a).total_seconds() / 60)
        if r.get("start-geopoint") or r.get("_geolocation", [None])[0] is not None:
            gps += 1
    completed = status.get("completed", 0)
    approached = sum(status.values())
    return {
        "label": spec["label"],
        "submissions": approached,
        "completed": completed,
        "status": dict(status),
        "done_by_unit": dict(done_by_unit),
        "status_by_unit": {u: dict(c) for u, c in status_by_unit.items()},
        "by_day": dict(sorted(by_day.items())),
        "profile": {dim: dict(c) for dim, c in profile.items()},
        "quality": {
            "median_minutes": round(statistics.median(durations), 1) if durations else None,
            "short_interviews": sum(1 for m in durations if m < SHORT_MINUTES),
            "short_threshold_minutes": SHORT_MINUTES,
            "with_gps": gps,
            "duplicate_ids": sum(c - 1 for c in uids.values() if c > 1),
            "refused": status.get("refused", 0),
        },
    }


def main():
    token = os.environ.get("KOBO_TOKEN")
    if not token:
        print("KOBO_TOKEN is not set yet: add it under Settings > Secrets and variables > Actions. Nothing refreshed.")
        return
    server = os.environ.get("KOBO_SERVER", "https://kf.kobotoolbox.org")
    with open(CONFIG) as f:
        cfg = json.load(f)
    assets = cfg["assets"]
    start = cfg.get("count_from") or None
    groups = {}
    for key in FORMS:
        uid = assets.get(key, "")
        if not uid or uid.startswith("PASTE"):
            print(f"Skipping {key}: no asset UID in {CONFIG}")
            continue
        recs = fetch_all(server, token, uid)
        print(f"{key}: {len(recs)} submissions")
        groups[key] = summarise(key, recs, start)
        # One sub-summary per fieldwork day, so the command centre can show a single day (e.g. only 9 December).
        by_day_recs = defaultdict(list)
        for raw in recs:
            d = day_of(flatten(raw), FORMS[key]["date"])
            if d and (not start or d >= start):
                by_day_recs[d].append(raw)
        groups[key]["days"] = {d: summarise(key, rs) for d, rs in sorted(by_day_recs.items())}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump({"generated_at": datetime.now(timezone.utc).isoformat(timespec="minutes"), "count_from": start, "groups": groups}, f, indent=1, sort_keys=True)
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    main()
