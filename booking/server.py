"""Local staging server for the site and its reservation calendar."""
import argparse
from contextlib import closing
from datetime import datetime, date, time, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import secrets
import sqlite3
import sys
import re
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo
from ipaddress import ip_address

ZONE = ZoneInfo("America/Vancouver")
# Example compatible resources. The sixth machine is held for staffed production.
RESOURCES = {"standard": ["C4","C5","C1","C2","C3"], "extended": ["C1","C2","C3"], "dropoff": ["intake"]}
DB = os.environ.get("UBLAST_DB", str(Path.home()/".ublast-stage.sqlite3"))

def init():
    with closing(sqlite3.connect(DB)) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS visits(
            token TEXT PRIMARY KEY, resource TEXT, kind TEXT, start TEXT, end TEXT,
            name TEXT, contact TEXT, item TEXT, requested TEXT, confirmed TEXT DEFAULT '',
            status TEXT DEFAULT 'booked')""")
        if "request_id" not in {r[1] for r in db.execute("PRAGMA table_info(visits)")}:
            db.execute("ALTER TABLE visits ADD COLUMN request_id TEXT")
        columns = {r[1] for r in db.execute("PRAGMA table_info(visits)")}
        for field, definition in [("metadata", "TEXT DEFAULT '{}'"), ("lead_status", "TEXT DEFAULT 'new'"), ("lead_note", "TEXT DEFAULT ''")]:
            if field not in columns:
                db.execute(f"ALTER TABLE visits ADD COLUMN {field} {definition}")
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS visit_request ON visits(request_id)")
        db.commit()

def stamp(day, hour):
    return datetime.combine(day, time(hour))

def slots(db, day, kind, minutes):
    if kind not in RESOURCES or minutes not in ([30] if kind == "dropoff" else [30,60,120,180,240,300]):
        raise ValueError("Choose a valid appointment type and duration.")
    now = datetime.now(ZONE).replace(tzinfo=None)
    if day < now.date() or day > now.date()+timedelta(days=60) or day.weekday()==6:
        return {}
    start = stamp(day,8)+timedelta(minutes=30)
    end = stamp(day,16)+timedelta(minutes=30)
    booked = db.execute("SELECT resource,start,end FROM visits WHERE start < ? AND end > ? AND status!='cancelled'",(end.isoformat(),start.isoformat())).fetchall()
    result = {}
    while start + timedelta(minutes=minutes) <= end:
        a,b=start.isoformat(),(start+timedelta(minutes=minutes)).isoformat()
        free=[r for r in RESOURCES[kind] if all(r!=resource or b<=s or a>=e for resource,s,e in booked)]
        if free and start>now: result[a]=free
        start+=timedelta(minutes=30)
    return result

def block(db,resource,a,b):
    if resource not in RESOURCES['standard']+['C6','intake']:
        raise ValueError("Unknown resource.")
    a,b=[datetime.fromisoformat(x).isoformat() for x in (a,b)]
    db.execute('BEGIN IMMEDIATE')
    if b<=a or db.execute("SELECT 1 FROM visits WHERE resource=? AND start<? AND end>? AND status!='cancelled'",(resource,b,a)).fetchone():
        raise ValueError("Invalid or occupied block.")
    db.execute("INSERT INTO visits(token,resource,start,end,status) VALUES(?,?,?,?,'blocked')",(secrets.token_urlsafe(),resource,a,b))
    db.commit()

def reserve(db,p):
    kind,minutes,start=p['kind'],int(p['minutes']),datetime.fromisoformat(p['start'])
    vals=[str(p[k]).strip() for k in ('name','contact','item')]
    if any(not v or len(v)>500 for v in vals): raise ValueError("Enter a name, contact method and project description.")
    pickup=p.get('pickup','')
    if pickup and (kind!='dropoff' or datetime.fromisoformat(pickup)<=start): raise ValueError("Choose a pickup after the drop-off.")
    db.execute("BEGIN IMMEDIATE")
    request_id=p.get('request_id')
    if request_id is not None:
        if not isinstance(request_id,str) or not re.fullmatch(r'[a-f0-9-]{36}',request_id):
            raise ValueError('Invalid request ID.')
        prior=db.execute('SELECT token,end FROM visits WHERE request_id=?',(request_id,)).fetchone()
        if prior:
            return {'token':prior[0],'end':prior[1]}
    free=slots(db,start.date(),kind,minutes).get(start.isoformat())
    if not free: raise ValueError("That time is unavailable. Choose another opening.")
    token=secrets.token_urlsafe(24)
    end=start+timedelta(minutes=minutes)
    db.execute("INSERT INTO visits(token,resource,kind,start,end,name,contact,item,requested,request_id) VALUES (?,?,?,?,?,?,?,?,?,?)",(token,free[0],kind,start.isoformat(),end.isoformat(),*vals,pickup,request_id))
    from metrics_store import PAGES, record_event
    allowed = PAGES | {"/booking-widget/"}
    if isinstance(p.get("landing"), str) and p["landing"] in allowed:
        journey = p.get("journey", [])
        if not isinstance(journey, list):
            journey = []
        paths = [v for v in journey[-64:] if isinstance(v, str) and v in allowed]
        submission = p.get("submission")
        referrer = p.get("referrer", "")
        booking_from = p.get("bookingFrom")
        meta = {"bookingFrom": booking_from if isinstance(booking_from, str) and booking_from in PAGES else "", "landing": p["landing"], "visited": paths,
                "submission": submission if isinstance(submission, str) and submission in allowed else "",
                "referrer": referrer if isinstance(referrer, str) and re.fullmatch(r"[a-zA-Z0-9.-]{1,253}", referrer) else ""}
        db.execute("UPDATE visits SET metadata=? WHERE token=?", (json.dumps(meta), token))
    if isinstance(p.get("landing"), str) and p["landing"] in PAGES and p.get("device") in ("mobile", "desktop"):
        record_event(db, {"page": "/book/", "landing": p["landing"], "device": p["device"],
            "event": "booking_confirmed", "detail": "dropoff" if kind == "dropoff" else "diy"},
            reservation=True)
    db.commit()
    return {'token':token,'end':end.isoformat()}

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def answer(self,data,code=200):
        b=json.dumps(data).encode()
        self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def do_GET(self):
        from legacy_urls import REDIRECTS
        u=urlsplit(self.path)
        if u.path in REDIRECTS:
            self.send_response(301);self.send_header("Location",REDIRECTS[u.path]);self.end_headers();return
        if u.path!='/api/booking/slots': return super().do_GET()
        try:
            p=parse_qs(u.query)
            with closing(sqlite3.connect(DB)) as db:
                self.answer(list(slots(db,date.fromisoformat(p['date'][0]),p['kind'][0],int(p['minutes'][0]))))
        except (ValueError,KeyError): self.answer({'error':'Invalid date or session.'},400)
    def do_POST(self):
        try:
            origin=self.headers.get('Origin')
            public_origin = os.environ.get('UBLAST_PUBLIC_ORIGIN', '').rstrip('/')
            if origin:
                matches_origin = (origin == public_origin if public_origin else
                                  urlsplit(origin).netloc == self.headers.get('Host'))
                if not matches_origin:
                    return self.answer({'error':'Same-origin request required.'},403)
            if self.headers.get_content_type()!='application/json':
                return self.answer({'error':'JSON request required.'},415)
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=8192: raise ValueError('Invalid request.')
            p=json.loads(self.rfile.read(size))
            if not isinstance(p,dict):raise ValueError('Invalid request body.')
            with closing(sqlite3.connect(DB,timeout=8)) as db:
                if self.path.startswith('/api/staff/'):
                    password=os.environ.get('UBLAST_STAFF_PASSWORD','')
                    authorized=(ip_address(self.client_address[0]).is_loopback and password and secrets.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+password).encode()))
                    if not authorized:return self.answer({'error':'Enter the configured local staff password.'},403)
                    if self.path=='/api/staff/leads':
                        db.row_factory=sqlite3.Row
                        rows=db.execute("""SELECT rowid AS id,resource,kind,start,end,name,contact,item,
                            requested,confirmed,status,lead_status,lead_note,metadata FROM visits ORDER BY start DESC,resource""")
                        result=[dict(row,metadata=json.loads(row["metadata"] or "{}")) for row in rows]
                    elif self.path=='/api/staff/lead-update':
                        if p.get("stage") not in ("new","contacted","closed") or not isinstance(p.get("note"),str) or len(p["note"])>4000:
                            raise ValueError("Choose a valid stage and a note under 4,001 characters.")
                        if not db.execute("UPDATE visits SET lead_status=?,lead_note=? WHERE rowid=? AND kind IS NOT NULL AND lead_status=? AND lead_note=?",
                                          (p["stage"],p["note"],p["id"],p["priorStage"],p["priorNote"])).rowcount:
                            return self.answer({"error":"This lead changed. Refresh before editing."},409)
                        db.commit();result={"saved":True}
                    elif self.path=='/api/staff/calendar':
                        day=date.fromisoformat(p['day'])
                        db.row_factory=sqlite3.Row
                        result=[dict(row) for row in db.execute("SELECT * FROM visits WHERE start<? AND end>? ORDER BY start,resource", (stamp(day+timedelta(days=1),0).isoformat(),stamp(day,0).isoformat()))]
                    elif self.path=='/api/staff/block':
                        block(db,p['resource'],p['start'],p['end'])
                        result={'blocked':True}
                    elif self.path=='/api/staff/pickup':
                        t=datetime.fromisoformat(p['time']).isoformat()
                        if not db.execute("UPDATE visits SET confirmed=? WHERE token=? AND kind='dropoff' AND status='booked' AND start<?",(t,p['token'],t)).rowcount:
                            raise ValueError("Choose an active drop-off and a later pickup.")
                        db.commit();result={'confirmed':True}
                    elif self.path=='/api/staff/release':
                        if not db.execute("UPDATE visits SET status='cancelled' WHERE token=? AND status='blocked'",(p['token'],)).rowcount:raise ValueError("Block unavailable.")
                        db.commit();result={'released':True}
                    else:return self.answer({},404)
                elif self.path=='/api/booking/create': result=reserve(db,p)
                elif self.path=='/api/events':
                    from metrics_store import record_event
                    result=record_event(db,p)
                elif self.path=='/api/booking/details':
                    db.row_factory=sqlite3.Row
                    row=db.execute("SELECT kind,start,end,status,requested,confirmed FROM visits WHERE token=? AND kind IS NOT NULL",(p['token'],)).fetchone()
                    if not row:raise ValueError("Reservation unavailable.")
                    result=dict(row)
                elif self.path=='/api/booking/move':
                    db.execute("BEGIN IMMEDIATE")
                    visit=db.execute("SELECT kind,start,end FROM visits WHERE token=? AND status='booked'",(p['token'],)).fetchone()
                    if not visit: raise ValueError("Reservation unavailable.")
                    kind,old_start,old_end=visit
                    minutes=int((datetime.fromisoformat(old_end)-datetime.fromisoformat(old_start)).total_seconds()/60)
                    new_start=datetime.fromisoformat(p['start'])
                    # Temporarily release this booking within the transaction so overlapping moves work.
                    db.execute("UPDATE visits SET status='cancelled' WHERE token=?",(p['token'],))
                    free=slots(db,new_start.date(),kind,minutes).get(new_start.isoformat())
                    if not free: raise ValueError("That opening is unavailable. Your original time is still booked.")
                    end=new_start+timedelta(minutes=minutes)
                    db.execute("UPDATE visits SET resource=?,start=?,end=?,status='booked',requested='',confirmed='' WHERE token=?",(free[0],new_start.isoformat(),end.isoformat(),p['token']))
                    db.commit()
                    result={'start':new_start.isoformat(),'end':end.isoformat()}
                elif self.path=='/api/booking/cancel':
                    row=db.execute("UPDATE visits SET status='cancelled' WHERE token=? AND status='booked'",(p['token'],))
                    if not row.rowcount: raise ValueError("Reservation is already closed or unavailable.")
                    db.commit();result={'cancelled':True}
                else: return self.answer({},404)
            self.answer(result)
        except (KeyError,TypeError,ValueError) as e:self.answer({'error':str(e)},400)
        except sqlite3.Error:self.answer({'error':'Calendar temporarily unavailable. Try again.'},503)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',type=int,default=8000);parser.add_argument('--site',default='dist')
    sub=parser.add_subparsers(dest='cmd')
    sub.add_parser('list');sub.add_parser('stats');sub.add_parser('events')
    p=sub.add_parser('block');p.add_argument('resource',choices=['C1','C2','C3','C4','C5','C6','intake']);p.add_argument('start');p.add_argument('end')
    p=sub.add_parser('pickup');p.add_argument('token');p.add_argument('time')
    p=sub.add_parser('cancel');p.add_argument('token')
    args=parser.parse_args();init()
    if args.cmd:
        with closing(sqlite3.connect(DB)) as db:
            db.row_factory=sqlite3.Row
            if args.cmd=='list':
                for row in db.execute('SELECT * FROM visits ORDER BY start'):print(json.dumps(dict(row)))
            elif args.cmd=='events':
                from metrics_store import write_report
                write_report(db,sys.stdout)
            elif args.cmd=='stats':
                for row in db.execute("SELECT CASE WHEN kind='dropoff' THEN 'dropoff' ELSE 'diy' END AS path, count(*) AS created, sum(status='cancelled') AS cancelled, sum(confirmed!='') AS pickup_confirmed FROM visits WHERE kind IS NOT NULL GROUP BY path"):print(json.dumps(dict(row)))
            elif args.cmd=='block':
                block(db,args.resource,args.start,args.end)
            elif args.cmd=='pickup':
                t=datetime.fromisoformat(args.time).isoformat()
                if not db.execute("UPDATE visits SET confirmed=? WHERE token=? AND kind='dropoff' AND status='booked' AND start<?",(t,args.token,t)).rowcount:parser.error('Invalid pickup or booking')
            else:db.execute("UPDATE visits SET status='cancelled' WHERE token=?",(args.token,))
            db.commit()
    else:
        print(f'Local staging site http://localhost:{args.port}',flush=True)
        ThreadingHTTPServer(('127.0.0.1',args.port),partial(Handler,directory=args.site)).serve_forever()
