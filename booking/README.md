# Local staging calendar

Run `python3 booking/server.py --site dist --port 8000` after running `npm ci` and `npm run build` at the project root. Open `http://localhost:8000/book/`. The widget also runs at `/booking-widget/`. Python 3.9+ with system timezone data is required. SQLite data defaults to ~/.ublast-stage.sqlite3. Set UBLAST_DB to a private file outside the served site for an isolated calendar.

The sample inventory contains five DIY cabinets, three with extended clearance. A separate staff intake opening is available every half hour. The Big Bay is held for staffed production. The pilot calendar opens Monday through Saturday from 8:30 am to 4:30 pm Pacific and offers 60 days of availability. Confirm fit categories, turnaround buffers, actual roster, holiday closures and staffing with Blake before public release. Use test details in staging.

## Operator commands

Run these locally with the same UBLAST_DB setting as the server. The list includes customer contact details and private cancellation tokens.

- `python3 booking/server.py list` lists bookings, requested pickups, confirmed pickups and blocks.
- `python3 booking/server.py block C4 2027-01-06T10:00 2027-01-06T11:00` reserves an available resource for walk-ins, maintenance or staffed work. Resource names are C1–C5 and intake.
- `python3 booking/server.py pickup TOKEN 2027-01-08T14:00` records an agreed pickup time for a drop-off. Staff contact the customer separately.
- `python3 booking/server.py cancel TOKEN` releases a visit or an operator block.
- `python3 booking/server.py stats` reports persisted reservation totals, cancellations and confirmed pickups by service path.
- `python3 booking/server.py events` exports anonymous website interaction counts.

Customers receive their confirmation and private cancellation link on screen. Outbound email and SMS require a configured delivery service. The private link can move a reservation atomically. If the chosen opening is unavailable, the original time stays booked. Staff can use the blocking command to reserve the appropriate production cabinet once a drop-off job is scheduled.

## Local staff calendar

Set UBLAST_STAFF_PASSWORD in the local server environment before starting the server, then visit /booking-staff/ on localhost. Log in to see one day of visits, allocate or release equipment blocks, move or cancel appointments, and record a pickup confirmation. The password is held in browser memory until reload or sign-out. Access to the staff API requires both a loopback client and the configured password. Keep the local staff instance private. For a shared HTTPS demo, run a separate loopback instance with its own demo database, set UBLAST_PUBLIC_ORIGIN to the exact external origin (scheme and host), and configure UBLAST_STAFF_PASSWORD to enable staff sign-in. Customer confirmations are available only by their private booking token.

## U-Blast CRM

The portable source in `Choquer-CRM/` is copied from Choquer-agency/hydrozyme at `0599e37` on qa/v4-final-review. The U-Blast entry in `Choquer-CRM/src/BookingWorkspace.jsx` uses the upstream CRM styles, lead portraits and search. The host serves /crm/ and /crm/calendar/ with the existing staff credential. Only authenticated staff API calls return lead data. The booking row is also its CRM record, so retries, moves and cancellations do not create duplicate leads. The calendar uses Pacific shop times and has separate lanes for C1–C5, C6 (staffed bay) and intake. On the staff management page, block C6 when a production time has been agreed. Intake and requested pickup do not reserve production time.

Lead metadata stores the first landing path, the latest 64 visited public paths in the tab, referring hostname when available, the page that opened booking and the form host path. Query strings and booking tokens are excluded. Records predating tracking show unavailable metadata.
