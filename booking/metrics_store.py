"""Anonymous daily totals for the staging website."""
import csv
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
with (ROOT / "launch-keywords-by-page.csv").open(newline="") as source:
    PAGES = {row["canonical_path"] for row in csv.DictReader(source)}

ACTIONS = {
    "page_view": {""},
    "menu_click": PAGES,
    "service_tab": {"diy", "dropoff", "bigbay"},
    "book_click": {"header", "hero", "body", "footer"},
    "path_selected": {"diy", "dropoff"},
    "slot_selected": {"diy", "dropoff"},
}
ZONE = ZoneInfo("America/Vancouver")


def record_event(db, payload, *, reservation=False):
    page = payload.get("page")
    landing = payload.get("landing")
    event = payload.get("event")
    detail = payload.get("detail", "")
    device = payload.get("device")
    allowed = {"diy", "dropoff"} if reservation and event == "booking_confirmed" else ACTIONS.get(event, set())
    if (page not in PAGES or landing not in PAGES or
            detail not in allowed or device not in {"mobile", "desktop"}):
        raise ValueError("Unknown event dimensions.")
    db.execute("""CREATE TABLE IF NOT EXISTS site_events (
        day TEXT, landing TEXT, page TEXT, event TEXT, detail TEXT, device TEXT, total INTEGER,
        PRIMARY KEY(day, landing, page, event, detail, device)
    )""")
    db.execute("""INSERT INTO site_events VALUES (?, ?, ?, ?, ?, ?, 1)
        ON CONFLICT(day, landing, page, event, detail, device)
        DO UPDATE SET total=total+1""",
        (datetime.now(ZONE).date().isoformat(), landing, page, event, detail, device))
    if not reservation:
        db.commit()
    return {"counted": True}


def write_report(db, stream):
    """Export only aggregated counts with the same dimensions used for collection."""
    writer = csv.writer(stream)
    writer.writerow(["day", "landing", "page", "event", "detail", "device", "total"])
    if db.execute("SELECT 1 FROM sqlite_master WHERE name='site_events'").fetchone():
        writer.writerows(db.execute("""
            SELECT day, landing, page, event, detail, device, total FROM site_events
            ORDER BY day DESC, landing, page, event, detail, device
        """))
