# Futur Labs CRM

A reusable React lead workspace based on the supplied Ollie Figma contact table and contact detail dialog, adapted to Futur Labs product branding. Everything specific to the CRM lives in this directory. The host website only connects its contact endpoint and submission ID.

## Local preview

Run `npm ci --prefix Choquer-CRM`, then `npm run dev --prefix Choquer-CRM`. Open `http://127.0.0.1:5182/admin/`. Development starts with 50 clearly labelled demo leads in disposable memory storage, with all 50 avatars and a mix of statuses, messages and notes. Local authentication loads `CRM_AUTH_USERS` and `CRM_SESSION_SECRET` from the ignored `.env.local` file when present. This allows the configured account passwords to work locally and keeps sessions valid across server restarts. Passwords are stored as scrypt hashes. Without local configuration, it falls back to the test-only accounts in `dev.mjs`.

Run `npm test --prefix Choquer-CRM` for authentication, access control, origin checks, persistent rate limits, concurrent lead writes and revision conflicts. The host contact endpoint has additional tests in `tests/contact.test.mjs`.

## Production configuration

Use environment variables described in `.env.example`. Set `CRM_AUTH_USERS` to a JSON object with `choquer` (Futur Labs owner) and `client` accounts, each containing a label, role and scrypt password hash. Generate hashes with `hashPassword` from `server/security.mjs`; never put plain passwords in source files. `CRM_SESSION_SECRET` must contain at least 32 random characters. Keep both values sensitive in the hosting environment.

Set `CRM_TENANT` to a unique lowercase slug for each client. Configure the client name, local logo URL, website and allowed origins. Use a private Vercel Blob store and its server-only token. The module stores records under `choquer-crm/<tenant>/`, with conditional writes and revision checks to avoid overwriting concurrent changes. A separate store per client is recommended when copying to a different project.

The sign-in screen accepts only a password and resolves the matching account on the server. Give every configured account a distinct password; ambiguous matches are rejected. All configured password hashes are checked and the existing login rate limit still applies.

Sessions are signed, expire after eight hours, and use Secure, HttpOnly, SameSite=Strict cookies. Rotating account hashes or the session secret invalidates existing sessions. Login attempts are limited persistently by an HMAC of the request IP. `/admin/crm/` and every lead API request require authentication. Responses are private/no-store and excluded from indexing. Both accounts share access to this client's leads; the role label is not a separate permission tier.

## Website integration

The existing `api/contact.mjs` calls `captureContact` when `CRM_ENABLED=true`, before sending the existing Resend notification to the website inbox. A saved lead remains available if the notification fails. If lead storage fails, the form returns an error and asks the visitor to retry. A browser-generated submission ID prevents duplicate leads during retries. Existing historical emails are not imported.

## Build and deployment

This host uses a preserved Vercel Build Output API artifact. Build that website artifact first, then run `node Choquer-CRM/build.mjs` to add the CRM assets, protected `/admin/` and `/admin/crm/` routes, `/api/crm`, and the contact bridge. Pass another artifact output path as the first argument when reusing it elsewhere. The builder does not rebuild the public website.

Copy the host's updated `site/final-review.js` into the artifact's `static/final-review.js` so contact retries include a submission ID. Deploy the completed artifact with Vercel's prebuilt workflow. The generated HTML shell is served by the protected function; only the JavaScript, CSS and brand mark are public assets. Do not deploy `dev.mjs`, sample data or local environment files.

For another website, copy this directory, install its dependencies, configure a new tenant/store and branding, then connect the host form to `server/capture.mjs`. Change `build.mjs`'s host contact entry point to the other website's adapter. No Hygrozyme domain or credentials are embedded in the production CRM module.

## Character avatars

Leads receive a decorative fictional 3D character automatically from a library of 50 (25 male and 25 female). The server saves each new person's avatar ID with their lead record. It uses common first-name associations only as a decorative illustration hint, choosing among the least-used portraits in the matching 25-character pool; ambiguous or unknown names use the mixed 50-character pool. These hints are not a stored gender attribute. Every choice remains editable, and manual choices take priority for repeat emails; existing people keep their character when they submit again. Earlier records retain their original five-avatar assignment. Illustration styling is a best-effort local name lookup, not a claim about the person's gender or appearance. No contact details go to an image provider, and no per-enquiry AI request is made. Failed image loads fall back to initials. Clicking the profile portrait opens a five-column chooser containing all 50 characters, grouped by male and female. Manual choices autosave with revision checks and remain in place for subsequent edits and repeat submissions. Profile email and phone details copy to the clipboard; the separate Call and Email buttons launch the corresponding apps.

The built-in image generation tool produced this set. The first five full-size originals are retained in `assets/avatars/source/`; full-size generated originals for the expanded set remain in the local image-generation archive. Lightweight 384px display copies for all 50 are in `assets/avatars/`. The generation prompt set is recorded in `assets/avatars/generation.json`. Only the display copies are included in the browser bundle.

## Demo lead data

The optional `scripts/seed-demo.mjs` adds 50 clearly labelled fictional leads through the authenticated admin API, without sending emails. Supply the target website URL explicitly and set the server-side `CRM_DEMO_PASSWORD` environment variable for the Futur Labs owner account, then run `node Choquer-CRM/scripts/seed-demo.mjs https://your-website.example`. Do not commit the password. Demo email addresses use `demo-lead-001@example.com` through `demo-lead-050@example.com`. Re-running reuses those records instead of adding duplicates; real records are preserved. The sample includes 20 New, 20 Contacted and 10 Closed leads with internal notes.

## Local branding and live updates

The client logo, search, privacy indicator and account menu share a full-width white header. The grey navigation rail is 80px wide. A separate full-width white footer holds the Futur Labs wordmark, CRM label, follow-up tagline and attribution. The header and footer stay visible while the central workspace scrolls. Leads and Settings expose accessible hover/focus labels. The local memory store pushes authenticated Server-Sent Events immediately after lead writes. The UI falls back to one-second polling if the event connection is unavailable; stores without a subscription transport use the same polling path. Hidden tabs pause fallback polling and sync when visible again. Open detail forms retain their unsaved draft while the list updates; revision checks still prevent stale saves. These changes are currently local preview work.

## Layered filters and sales assignments

The TypeScript filter component in `src/components/ui/filters.tsx` adapts the supplied segmented chip/popover interaction to the CRM's existing CSS. Its reusable location keeps UI controls separate from the lead data model. Radix handles popover positioning, dismissal and focus; filters support searchable multi-selection, editable operators, independent removal and clearing all. Status, Received date and Sales Person layers combine with AND; multiple values within one layer match any selected value. Sorting remains independent. Run `npm run typecheck --prefix Choquer-CRM` to check the TypeScript UI.

Configure the per-client team with `CRM_SALES_PEOPLE` (comma-separated names). The local Hygrozyme preview uses Website, Amir, Ellen and Anthony. Add further team members to this configuration rather than hardcoding filter options. Website form enquiries are assigned to Website automatically; new manual leads can be unassigned or assigned explicitly. Assignments are saved with the lead and can be edited in its detail view. The backend validates choices against the configured team and preserves assignments during unrelated bulk status updates. Older website records display Website automatically; older manual entries display Unassigned. Status badges use solid blue, orange and green rather than pastel fills.

## Search suggestions

The header uses `src/components/ui/action-search-bar.tsx` and its reusable Input primitive. It adapts the supplied animated search component to actual CRM leads and existing CSS. An empty field never opens suggestions, including on focus or Cmd/Ctrl+K. Typing shows at most three ranked matches with the saved avatar, name and email. Arrow keys choose a result, Enter opens it, Escape dismisses, clicking outside closes, and Cmd/Ctrl+K focuses or reopens search. Clear restores the complete list subject to active filters.

`shared/search.mjs` indexes name, email, phone, message, internal notes, status, source, received date and Sales Person. Names, exact email and phone matches rank ahead of other text matches; phone punctuation is ignored and names tolerate a single typo for longer terms. Matching is case- and accent-insensitive. Suggestions search the entire workspace, while the underlying table continues to respect active filters and sorting. Search runs locally over the authenticated lead data, without per-keystroke server requests. The dropdown respects reduced-motion preferences and scales to mobile width.

## Compact controls and footer

Status tabs and the Filter trigger share one row. Active filter chips occupy a wrapped row beneath them only when present. The Filter menu also contains Sort by name and Sort by newest first; changing sort returns to page one. The separate Table/description/sort row has been removed. The white footer is 52px on desktop and 64px on mobile, with CRM beside the Futur Labs wordmark. Its tagline is centered on the full viewport. Both the logo and attribution link to https://buildfutur.com/.

## MJBizCon contact page

The public event form lives at `/mjbizcon/`. `?rep=amir`, `?rep=ellen` and `?rep=anthony` all show the same mobile contact form. The server resolves representatives against `CRM_SALES_PEOPLE`; a forged/unrecognized representative is rejected. A link without a representative is assigned to Website. Additional configured salespeople work using the lowercase, hyphen-separated version of their name.

`api/event.mjs` validates submissions, saves them to the same tenant store as the CRM, and then notifies `info@hygrozyme.com` using the existing `RESEND_API_KEY` and `CONTACT_FROM`. `CRM_ENABLED=true` is required. Saved enquiries remain successful even if email fails, with a notification status stored for diagnosis. Request IDs and Resend idempotency keys protect retries. The public endpoint has origin checks, a honeypot and a limit of 60 requests per IP per 15 minutes.

Event leads store country, state/province, business type, Other details, Inquiry and the assigned salesperson, plus `eventName: MJBizCon` and one timestamped internal note reading MJBizCon. These fields appear in the profile, search and CSV export; use Filter → Event → MJBizCon to isolate the event.

The local server serves the public form and CRM together on port 5182 and writes to disposable memory only. Local event submissions never send emails. The CRM build now emits the public page, form assets, public API function and routes into the preserved website output. Validate a separate temporary build with `node Choquer-CRM/build.mjs /absolute/path/to/output` after creating an output `config.json`; use the established preserved-output deployment workflow, not a rebuild of the older public-site checkout.

Run `python3 Choquer-CRM/scripts/event-qr.py --preview-origin http://YOUR-LAN-IP:5182` to regenerate the three production and three local-preview PNG/SVG codes. Files are in `deliverables/mjbizcon`. The production ZIP points at `https://hygrozyme.com/mjbizcon/?rep=...` and must only be distributed after the new page/API are deployed and checked. No domain/DNS change is needed.
