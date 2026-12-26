# Langley U-Blast

Astro website and reservation calendar for the Langley shop. The frontend requires Node.js 22.23.4+ and npm. The booking and analytics APIs use Python 3.9+ with the Vancouver time zone available.

## Run locally

From this directory:

```sh
npm ci
npm run build
python3 booking/server.py --site dist --port 8000
```

Open [the website](http://127.0.0.1:8000/) or [book a visit](http://127.0.0.1:8000/book/). The Python server provides the appointment calendar and records aggregate website events. For live editing, leave the Python server on port 8000 and run `npm run dev` in another terminal. Open the URL Astro prints. Its development proxy forwards API calls to the Python server. Rebuild with `npm run build` to update the staging site. Set `UBLAST_DB` to choose a persistent SQLite database. The default database lives in the local user's home directory. Use a separate database for tests or demonstrations.

## Current review instance

The running review uses port 8017 and stores its calendar in `~/.ublast-staging/calendar.sqlite3`. Its local staff password is in `~/.ublast-staging/staff-password.txt`. Restart that same instance from the project directory with:

```sh
UBLAST_DB="$HOME/.ublast-staging/calendar.sqlite3" \
UBLAST_STAFF_PASSWORD="$(cat "$HOME/.ublast-staging/staff-password.txt")" \
python3 booking/server.py --site dist --port 8017
```

See the [calendar and staff guide](booking/README.md) for rescheduling, staff blocks, confirmed pickup and reporting.

## Review the build

- Compare each page with the [22-page launch map](launch-sitemap.md) and the [design direction](design-brief.md).
- Try both guest flows, an overlapping 30/60-minute session, a cancellation and a drop-off with a requested pickup.
- Review the shop's real archive photography in Projects. Generated illustrations show representative materials and processes.
- Confirm the bookable cabinet roster, dimensions, orientation and cleanup time, walk-in capacity, contact information, rates and staffed intake hours with Blake before opening reservations to customers.
- Reconcile existing Trafft bookings and select one live calendar before cutover. Staff must arrange pickup confirmations with customers. The staging calendar does not send email or SMS.

## Search and measurement

The [keyword export](launch-keywords.csv) identifies the intended page for each term. Public interactions are aggregated in SQLite by local day, landing page, current page, event, detail and device class. The browser uses session storage for the landing URL path and respects Do Not Track and Global Privacy Control. Booking records contain the separate name and contact details used by staff to manage appointments.

## Hero production

The homepage plays the muted, looping [hero video](assets/hero/ublast-hero-10s-4shot-h264.mp4). Visitors who prefer reduced motion see the poster and can start playback manually.

## Shared React navigation

The Astro header loads `src/components/ui/navigation-menu-06.tsx` as a React island. Edit its service and visit arrays to update the dropdown across all public pages. The cards use Lucide icons and standard links to Astro routes. The booking CTA and wordmark are shared Astro header elements.

The shadcn CLI configuration in `components.json` maps `@/components/ui` to `src/components/ui` and `@/lib/utils` to `src/lib/utils.ts`. This keeps generated primitives in the folder referenced by their imports. Tailwind's entry point and dropdown styles are in `src/styles/global.css`. The existing site styles remain in `assets/site/site.css`.

Run `npm ci` to install the configured React, TypeScript and Tailwind dependencies. For another registry component, run `npx shadcn@latest add <component-name>` from the project root. Run `npx tsc --noEmit` and `npm run build` after edits.
