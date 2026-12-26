# Langley U-Blast website and booking proposal

**Give a customer with a rusty part three answers before they drive to Langley. Will it fit? What will I pay? When can I come in?** Offer two booking choices: “U-BLAST · Reserve a cabinet” and “WE-BLAST · Book a drop-off.” A trailer owner should reach a person who can assess the project before a trip.

## Where the opportunity lies

The acquisition includes an established search presence. These selected observations come from SE Ranking’s Canadian and US organic databases. The volume column is the vendor's estimated monthly searches in the country database. Multiple rows can report the same query against different URL variants. Positions below are individual observations, and actual local results vary. [Search baseline and methods](search-baseline.md) · [SE Ranking export](se-ranking.csv)

| Query | Market | Reported position | Monthly volume | Landing page and decision |
|---|---|---:|---:|---|
| langley u blast | CA | 1 | 320 | U-Blast home. Keep the established business name prominent after the acquisition. |
| sandblasting langley | CA | 1 | 50 | U-Blast home. Retain Langley and sandblasting in its title and main copy. |
| sandblasting langley | CA | 5 | 50 | Hi-Pro’s metal-stripping page. Give staffed work its own page and estimate path. |
| sandblasting langley | CA | 10 | 50 | AW Industrial’s sandblasting service page. Industrial competition makes U-Blast’s small-job offer worth stating up front. |
| sandblasting surrey | CA | 3 | 40 | U-Blast home. Help Surrey visitors find the actual Langley entrance. |
| diy sandblasting calgary | CA | 1 | 30 | Consolidated Compressor home. Its dedicated DIY page explains what to expect after discovery. |
| diy media blasting | US | 4 | 40 | Crystal Soda Blast’s Seattle-area DIY referral article. An educational page can attract a customer before they know which shop to visit. |
| sandblasting milwaukee | US | 1 | 70 | U-Spray home. A visitor can move from a broad city search to a specific cabinet and real project galleries. |

Local competitors capture different purchases. A&B sells access to portable equipment, Superior sells a finished wheel, and QuickBlast directs commercial buyers toward estimates. U-Blast can own the visit between those offers: bring a single part, use industrial equipment in the shop, and get help assessing it. Seattle’s Crystal Soda Blast even directs small-project readers to other shops. Give regional coaters, mobile contractors, restoration clubs and fabricators one accurate cabinet-fit page they can share. The city-by-city reports document search wording, observed URLs, blog examples and plausible reasons each page answers the query. [Local search analysis](local.md) · [Seven-market comparison](national.md) · [Services and customer research](industry.md)

## Launch sitemap and design direction

Use the [canonical launch sitemap and keyword briefs](launch-sitemap.md), [keyword CSV](launch-keywords.csv) and [design brief](design-brief.md) for implementation and approval.

## What to publish first

1. **“How much time should I allow?”** Add the answer to Rates and booking. Distinguish elapsed visit time, occupied cabinet time and billable time. Use one measured job with its quantity and coating. End with availability.
2. **“Will my part fit through the door?”** On Shop Tour, photograph an actual opening with a tape measure. Explain where to measure an awkward part and link to staff review. Include this link in local partner outreach.
3. **“Getting these brackets ready for paint.”** On Projects, show the actual batch, finish before and after, and active minutes. Explain what the customer did next. Obtain photo permission and identify who operated the cabinet.
4. **Expand from questions at the counter.** Collect questions on wheels, bicycle parts, furniture fittings and etching. Publish a dedicated guide once Blake confirms the material and there is a photographed example. Link each guide to pricing, eligibility and one relevant action. Review Search Console queries and conversion data monthly before adding more subjects or area pages.

## Booking policy for a six-machine shop

**U-BLAST · Reserve a cabinet.** Choose a 30-minute or 1-hour DIY session and a start time. Show the end time, price basis and a short “Unsure? Allow an hour for a first visit” hint. Ask what the customer is bringing and its size when needed for fit. Display only cabinets available for the entire session. Send uncertain fits to staff for review.

**WE-BLAST · Book a drop-off.** Describe the parts, pick an available drop-off appointment and optionally enter a preferred pickup date and time or choose “I'm flexible.” The customer books a handoff and leaves the work duration to the shop. Confirm the drop-off immediately. Label pickup “Requested” until staff review the parts and workload and confirm that time or offer another. Staff can send a ready-for-pickup message when the work is complete. Use staff intake availability for drop-offs and reserve production equipment separately when the job is scheduled. Large or uncertain-fit projects go to staff for assessment before a trip.

Both paths use guest booking with a name and one contact method. No payment at booking.

1. Preserve actual-use billing if Blake confirms the legacy policy. At the published DIY rate of $78/hour, 25 billed minutes is $32.50 before tax or extras. Staff cabinet work is published at $104/hour and Big Bay at $205/hour. Confirm rates, minimums and increments before launch.
2. Keep one calendar for bookings, walk-ins, staff jobs, changeovers and downtime. Record the six machines individually. The published tour describes five cabinets, and Big Bay uses staff. A machine can accept only jobs that fit its equipment and staffing requirements.
3. A 10–11 booking blocks both half hours on the same cabinet. At 10:30, offer only machines free for the entire proposed visit and turnaround. An early finish returns capacity after staff marks the cabinet ready. Extend only if the next reservation and staffing allow it. Offer another visit if the customer needs more time.
4. Start with a staff-controlled walk-in allowance if Blake wants to retain walk-ins. Release unused capacity as the day progresses. Honour existing Trafft reservations throughout cutover. A sold-out visitor should see the next compatible time and a call option.

**Implementation choice.** Preserve WordPress compatibility with a dedicated booking page that can host an embed. Trafft documents shared equipment quantities by service on eligible plans. Verify Blake’s plan and whether equipment matching works for his actual jobs. [Trafft resource documentation](https://trafft.com/docs/custom-features/resources/)

After approval, have the custom booking agent test the current Trafft configuration with Blake’s roster. Pass criteria are a guest booking without payment, machine compatibility, overlapping 30/60-minute inventory, independent drop-off availability, requested and confirmed pickup times, staff blocks, cancellations and simultaneous attempts for the last opening. Choose a Trafft-backed implementation if it meets these tests and allows the short customer flow. Otherwise build a custom scheduler with atomic reservations, expiring holds, duplicate-submit protection, an operator calendar and a confirmation retry path. Use one authoritative inventory during cutover. Test a full day including downtime, early finish, an overrun, a walk-in, a cancellation and a last-slot collision.

**Pilot review.** During the first four weeks record actual machine-ready to machine-ready occupancy, active work, first/repeat visit, waits, unused capacity, turnaways and late starts. Review weekly with Blake. Where repeat jobs regularly finish within 30 minutes including turnover, recommend the short option for those jobs. Where late starts cluster, examine orientation staffing and changeovers before shortening more visits. Use the pilot to choose a walk-in allocation and session lengths by job type.

## Migration, measurement and rollout

**Before changing the site**, export current indexed URLs, traffic landing pages, search queries, WordPress redirects and booking records. Record Search Console clicks and impressions by page/query, with branded terms separated. Crawl http/https and www/apex variants. Choose one HTTPS host, keep useful paths, and map each retired URL to its closest equivalent with a single permanent redirect. Verify incoming links to Rates, Location, Media Types and Big Bay. Inventory /faq/, /health-and-safety/ and legacy gallery entries such as /portfolio_item/number-one/. Retain useful answers and verified instructions, and redirect moved examples to the matching project. Save a restorable copy of the site and booking configuration.

**At launch**, test navigation, keyboard booking, mobile confirmation, staff inquiries and booking changes. Verify response codes, canonical tags, titles, sitemap and crawl settings. Align the Google Business Profile address, opening hours, booking link and phone with the Visit page. Add accurate LocalBusiness structured data. Stage changes privately until the booking calendar is ready. Verify redirects, booking notifications and one real end-to-end reservation after cutover.

**Scorecard.** Count confirmed reservations per booking start, visits completed per confirmed reservation, staffed drop-offs booked per service-page visit, pickup requests fulfilled on time, and assisted quotes accepted. Track by device and landing page. Record organic clicks, calls and directions separately from confirmed visits. At weeks one and four, inspect index coverage, lost high-value URLs, availability failures and queue times. Compare to the prelaunch baseline and account for holidays before attributing changes to the redesign.

**Approval and production sequence**

1. Approve the sitemap, booking pilot and DIY and staffed customer paths. Blake confirms machine roster, door openings, media, assisted-job restrictions, walk-in rules, hours, prices, contacts and the existing Trafft setup. Supply design references when ready.
2. Website agent builds the approved pages on staging. Image agent uses ChatGPT Image Generator for the approved site-wide image list. Use original shop photography for entrance identification, equipment accuracy and documented customer results.
3. Video agent checks the models currently available in Higgsfield, including the current Google video option, and produces the **homepage hero only**. Include a static poster and reduced-motion treatment. Review the homepage hero before commissioning individual service heroes one at a time.
4. Booking agent implements and verifies the chosen integration in parallel against the approved rules. Review a customer booking and a staff overrun scenario on staging. Publish after owner sign-off, then begin the four-week pilot.
