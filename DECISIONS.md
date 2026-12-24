# Decisions

A running log of non-obvious choices. Newest phase at the bottom.

## Phase 0: Foundation (2026-11-29)

**D1. Email and password sign-in, no magic links.** On iPhone, a magic link
opens in Safari, not the installed home-screen app, and the two keep separate
storage, so the user would stay signed out of the app. Magic-link tokens also
arrive in the URL hash, which clashes with HashRouter. `detectSessionInUrl` is
off. Forgotten passwords are reset by the owner in the Supabase dashboard for
now (see RUNBOOK, Phase 4).

**D2. HashRouter.** GitHub Pages cannot rewrite deep links to `index.html`.
Hash routes (`/#/collection`) always work, including from a home-screen icon.

**D3. On-device mode.** With no Supabase variables, the app uses the IndexedDB
adapter with no sign-in. Screens can be built and tested without the backend,
and the same adapter becomes the offline cache later.

**D4. No hard deletes through the API.** There are no DELETE policies on app
tables. The adapter's `delete` sets `deleted_at`. Every insert, update, soft
delete, and restore is written to `audit_log` by a security-definer trigger.
This satisfies "never silently delete transactions" for every table and gives
offline sync the tombstones it needs.

**D5. Composite foreign keys.** Child rows reference `(household_id, id)` on
their parents, so a row can never link to another household's disc, bag, or
transaction, even if a policy were wrong. Tested.

**D6. `version` and `updated_at` triggers on every synced table.** Prepares for
offline write sync and conflict detection (Phase 4 or after). `household_id`
cannot change after insert.

**D7. Fees in basis points, snapshotted on the transaction.** Platform presets
store `fee_bps` (1325 = 13.25%) and `fee_fixed_cents`. They only prefill a
sale. The fee actually charged is saved on the transaction, so editing a
preset never rewrites history.

**D8. Purchase price lives on transactions, not on the disc.** One source of
truth for cost basis. A disc's provenance fields (date, source, new or used,
previous owner) live on the disc; the price comes from its linked buy
transaction. Discs with no linked purchase have an unknown cost, which reports
will flag rather than treat as free.

**D9. Only `allocated_cents` is stored per disc on a transaction.** Shipping
and tax shares are derived from it by the money engine (largest-remainder
rounding so cents always add up). To be confirmed or revised in Phase 3a.

**D10. No overhead expenses.** Dropped at the owner's request. The transaction
`type` check allows buy, sell, trade, refund. Per-sale shipping and fees are
still tracked on each sale.

**D11. Personal info stays out of the public repo.** Real names, the welcome
note, and the summary card name live in `household_settings` and
`household_members` (behind sign-in). `bootstrap.sql` uses placeholders that
are filled in only inside the Supabase SQL Editor. The `UI/` mockups folder and
`CLAUDE.local.md` are git-ignored.

**D12. Brand.** The gold-on-black "best" logo set is the brand. Layout cues
(sidebar, KPI tiles, cards, chips) come from the UI role-model mock, whose
green palette was not used. Dark theme is the default; a warm off-white light
theme matches the mock's feel. The Anton font is bundled (no runtime font
CDN) for the wordmark only. Body text uses the system font.

**D13. Test data from inside the app.** The 500-disc generator runs from
Settings > Testing tools while signed in, using the normal adapter. No service
role key is ever needed in this repo. Every fake disc is tagged `test-data`
and can be removed in one tap. On deployed builds the tools are hidden until
the version number is tapped five times.

**D14. Pinned TypeScript 5.9 and react-router 7.** TypeScript 7 (native
compiler) and react-router 8 are newer majors; the stable, well-known versions
lower risk for a fixed deadline.

**D15. Mold catalog has global and household rows.** `household_id` null means
a shared, read-only catalog row (seeded in Phase 1b). Custom molds belong to
the household.

**D16. Anon role gets nothing.** All policies target `authenticated`, and
`anon` has its table privileges revoked as defense in depth.

## Known issues (Phase 0)

- Photos are not included in the JSON export. Decide in Phase 1b (likely a
  separate photo backup).
- App icons are upscaled from a 240px crop of the logo sheet. The original
  800x800 icon file would give a sharper home-screen icon.
- Scroll smoothness was checked in a desktop browser with phone emulation
  (only about 21 rows exist in the page at any time). A real iPhone check is
  still needed.
- The Supabase adapter is type-checked but not yet exercised against a live
  project. RLS logic is tested on PGlite and the live check script.
- JS bundle is about 430 KB (135 KB gzipped), mostly supabase-js. Revisit in
  the Phase 4 performance pass.

## Phase 1a: Collection core (2026-11-29)

**D17. Photo storage layout.** `<household>/<disc>/<uuid>.<ext>` with a
`<uuid>.thumb.<ext>` sibling. The first entry in `photo_paths` is the cover.
Deleting a single photo removes its files (photos are not records, so there is
nothing to soft delete). Soft deleting a disc keeps its photos so undo works.

**D18. Compression ladder.** Long edge 1200px, WebP at quality 0.82 stepping
down to 0.58 until the file is under about 160 KB; thumbnail 320px under about
30 KB. If the browser cannot encode WebP (older Safari), it falls back to JPEG
automatically. Measured on a 12 MP, 4.9 MB test image: 49 KB main, 2 KB thumb.

**D19. Flight number inputs are `type=number`.** On iPhone this shows the
keyboard that has a minus sign (needed for turn). Commas are accepted as
decimal points and values round to one decimal, matching `numeric(3,1)`.

**D20. Status is editable directly for now.** The proper list and sell flows
(Phase 3b) will change status together with a transaction. Until then the
form lets him set it by hand.

**D21. Collection defaults to "in the hut".** Owned and listed discs show by
default; sold, traded, gifted, and lost discs appear through the Status filter.

**D22. Where view state lives.** Filters stay in memory while moving around
the app. Sort and grid or list are remembered per device. Saved views are
stored in the database, so both household members see them.

**D23. Learning from his own collection.** Typing a mold he already owns fills
in brand, type, and flight numbers from the most recently edited match. The
shared mold catalog adds to this in Phase 1b.

**D24. Locations are removed only when empty.** Bulk move arrives in Phase 1b.

**D25. Condition changes are logged.** Changing condition on the edit form
writes a condition log entry automatically, and the detail page has a quick
"Log condition" entry for wear and flight changes.

## Known issues (Phase 1a)

- Photo compression was tested with a generated image in desktop Chrome. Real
  iPhone photos and Safari's encoder are not yet tested.
- Photo display through Supabase signed URLs is not yet tested live.
- The bottom tab bar highlights nothing on Settings sub-pages.

## Phase 1b: Fast entry, import and export (2026-11-29)

**D26. The mold catalog is bundled, not seeded into the database.** About 120
common molds live in `src/domain/catalog/molds.ts`, so autocomplete works
offline and in on-device mode with no migration. Numbers were hand-curated
from memory of manufacturer-published values and are a starting point, not an
official database. The `mold_catalog` table now holds only his custom molds,
which win over the bundled list.

**D27. Custom molds are learned automatically.** When a disc with a mold the
catalog doesn't know is saved through quick add or import (with a type and
speed), it is stored as a custom mold. Settings > Molds lets him fix numbers.

**D28. Price paid creates a real purchase.** Quick add and import record a
buy transaction plus a disc link for each disc with a price, dated the
acquired date (or today). This keeps transactions the single source of cost
basis (D8). Import marks these "Imported from spreadsheet".

**D29. Undo for adding is different from removing.** "Undo" right after
quick add, or "Undo this import", soft-deletes the discs and the purchases
recorded with them. Normal removal keeps money history. Locations created by
an import stay after an undo.

**D30. Import tags every disc** `import-YYYY-MM-DD` so a batch can be found,
filtered, or undone together. When a mold is known but its numbers are
missing, they come from the catalog; when nothing is known but a speed, the
type is guessed from speed (with a note in the preview).

**D31. Remembered quick-add fields are per device** (brand, plastic, keeper or
flip, condition, location) in localStorage.

**D32. Batch photos: one photo, one draft.** Extra photos for a disc can be
added on its page afterward.

**D33. Bulk edits use one upsert of full rows** (chunked by the adapter), not
one request per disc, and offer Undo by writing the previous rows back.

**D34. Backups are two files.** The JSON backup holds every row (including
soft-deleted ones and history) and settings. Photos go in a separate .zip
(stored without recompression). Restoring into a different household rewrites
household ids and photo paths. "Last backup" shows on Home when older than
14 days and always on Settings. Restoring counts as a backup.

**D35. Downloads on iPhone home-screen app use the share sheet** ("Save to
Files"), because a plain download link can do nothing there.

## Known issues (Phase 1b)

- Catalog flight numbers are from memory of published values; some may be off
  by a half step. Personal and custom numbers override them.
- Photo zip export loads every photo into memory; fine for hundreds of photos
  on a computer, may be slow on a phone.
- The iPhone share-sheet download path is untested on a real device.
- Header row text on very narrow phones wraps ("3 discs / Clear filters").

## Phase 2: Bags, flight chart, inventory (2026-11-29)

**D36. Chart axes: stability (turn + fade) across, speed up.** His own flight
numbers are used whenever he has entered them. Bands: putter up to speed 3,
midrange to 6, fairway to 9, distance above; understable at -1 or less,
overstable at 2.5 or more, straight between. Dots are drawn inside the band
the analysis assigns (a speed 4 putter stays in the putter row), and labels
that would overlap are skipped. Tapping any dot names it.

**D37. Gaps and overlaps are suggestions.** Gaps are the empty cells of the
4 by 3 grid, each with a plain reason and the discs he already owns that would
fill it (keepers first). Off-center putter gaps are only mentioned when the bag
has room. Overlaps group discs within 1 speed, 1 glide, and 0.5 turn and fade;
same-mold groups are called out as likely backups.

**D38. Tap to add, no drag and drop.** Faster one-handed and no extra
library. The picker lists every disc in the hut (drafts excluded), shows
which other bag a disc is in, and stops at the bag's slot count.

**D39. A disc can be in several bags.** Bags are plans (tournament,
practice); the disc's location is where it physically is. Only one bag can be
active; switching turns the old one off first.

**D40. Inventory checks.** A check snapshots the discs expected at a location
or in a bag. Each is tapped Here or Missing; discs found that weren't expected
can be added. Finishing stamps `last_verified_at` on confirmed discs, can mark
missing discs lost or clear their location, and moves found discs there (or
adds them to the bag). Unchecked discs are left alone. "What's in the car"
appears on Home for every location of kind car, along with the active bag.

**D41. Collection gains a chart view** that plots whatever the current
filters show, so the same map works for the whole collection or a slice.

**D42. Import guesses a location's kind from its name** (car, bag, shelf,
storage, shipped) when it creates one.

## Known issues (Phase 2)

- Overlap groups can chain (A near B, B near C) into one larger group, which
  may list more discs than truly fly alike.
- The chart is a flat map, not flight-path curves. Curves can come later.

## Phase 3a: Money engine (2026-11-29)

All money math is in `src/domain/money/` as pure functions on integer cents.
The engine (`ledger.ts`) replays transactions in date order and produces
realized entries; the dashboard (`kpis.ts`) only adds entries up.

**D43. Allocation is largest remainder.** Every split (lot prices, shipping,
tax, fees) floors each exact share and hands leftover cents to the biggest
fractions, ties to the earlier disc. Shares always add up to the total
(tested on 5,000 random splits). All-zero weights split equally.

**D44. Cost basis per disc** = its price share + its share of the purchase's
shipping, tax, fees and other costs (split by price share). The basis is set
each time the disc is acquired, so a disc sold and bought back gets its new
cost. Re-acquiring also closes the door on returning an older sale.

**D45. Net proceeds** = price + shipping collected - fees - shipping paid -
other costs, each split across the discs in the sale by price share. Sales tax
on a sale is ignored: marketplaces collect and pay it.

**D46. Unknown cost is never free.** A sale of a disc with no recorded
purchase gets profit "unknown". It counts toward revenue and discs sold but is
left out of profit, cost of goods, margin and ROI, and is reported as its own
number ("N sales with unknown cost").

**D47. Trades** are a sale of each outgoing disc at its fair value and a
purchase of each incoming disc at its fair value. Shipping, fees and other
costs on a trade count against the outgoing side. Cash in a trade is recorded
as a separate sale or purchase (validation rejects an amount on a trade).

**D48. Refunds are dated when they happen.** The original month keeps its
sale; the refund month shows the reversal. A return reverses revenue and cost
for the returned discs (they go back in stock at their old cost) and records
what was really lost or kept: refund beyond the sale price, fees credited back
(new column `fees_refunded_cents`, migration 0005), return shipping, other
costs. A refund with no discs attached is a partial refund (buyer keeps the
disc) and is a cost against that sale. A refund of a purchase sends the disc
back to the seller.

**D49. Keepers** count only when sold: realized, flagged "from personal
collection", and left out of average days to sell. Inventory at cost covers
unsold flips only. Estimated value is a separate, labeled number.

**D50. Margin = profit / revenue, ROI = profit / cost of goods**, both over
known-cost entries only. Sell-through = flips sold in the period / (sold +
flips still in stock).

**Proof.** A hand-calculated 15-transaction fixture (lot, multi-disc sale,
trade, return with fee credit, keeper sale, unknown-cost sale, partial refund)
matches every total, month and platform to the cent. A property test runs 300
random histories and checks the accounting identity: cash = realized profit +
unknown-cost proceeds - cost of stock still held. That test found one bug
(returning an old sale after the disc was re-acquired), now fixed and covered.

## Phase 3b: Business screens and wishlist (2026-11-30)

**D51. Disc status follows the ledger.** After every money write (sale,
trade, refund, delete, restore, edit), discs touched by it get their status
set from the ledger: sold or traded when the ledger says it left, back to
"In the hut" when a return or deleted sale brings it back. Statuses set by
hand for other reasons (lost, gifted, listed while owned) are left alone.

**D52. Fee presets prefill only.** Platforms start as eBay, Facebook
Marketplace and Local cash with no fee set (fees change, so nothing is
hard-coded). A preset suggests the fee on price plus shipping collected,
rounded half up; the fee typed on the sale is what is saved.

**D53. The sale screen previews with the real engine.** "You keep" and
"Profit" run the hypothetical sale through `buildLedger`, so the preview
can never disagree with the dashboard.

**D54. Editing transactions is limited on purpose.** Date, platform, person
and notes are always editable; money fields only on single-disc buys and
sales. Multi-disc transactions are deleted and re-entered (the old one stays
in history). Delete is a soft delete with undo and a "Show deleted" ledger.

**D55. Writes are ordered, not atomic.** The REST API can't wrap a
transaction and its disc lines in one database transaction, so writes go new
discs, transaction, lines, disc changes, status sync. An interruption could
leave a transaction without lines; the dashboard flags it under "Needs a
look". A Postgres function could make this atomic later.

**D56. Charts.** Single-series bars, no legend (the title names it). Gains
are gold `#b8860b`, losses blue (`#4f74b8` light, `#4f86e8` dark); both pass
the dataviz palette checks in both themes, and direction from the zero line
carries the same meaning. Tap or hover for values; every chart has a table
view.

**D57. Wishlist "Found it"** creates the disc as a draft (flight numbers from
the catalog when the mold is known), records the purchase when a price is
given, and marks the wish acquired with links to both. Dropped wishes can be
wanted again.

**D58. The summary card's name lives in household settings** (Settings,
Business). It defaults to "The Rundown"; bootstrap.sql names it after the
partner.

**Acceptance.** Settings > Testing tools > Load money example loads the
15-transaction fixture. The dashboard (All time) showed profit $19.81,
revenue $217.99, cost of discs $139.94, fees $13.39, shipping net -$16.85,
margin 10%, ROI 14%, November -$8.65, and eBay -$11.69 / Facebook $22.50 /
Local $8 / Trades $1, matching the hand math to the cent. A live buy ($10 +
$2), sale ($25, $3 fee) and return ($2 fee credited) produced cost $12, then
profit $10, then -$1, as calculated.

## Known issues (Phase 3b)

- See D55: money writes are not atomic.
- Fee presets start empty; the owner needs to set the real fees once.
- Purchase returns (sending a bought disc back) are supported by the engine
  but have no screen yet.

## Phase 3c: Collection analytics (2026-11-30)

**D59. Stats count what is in the hut.** Owned and listed discs only; drafts
are counted separately ("not counted yet"), sold and deleted discs are left
out. Brand, mold and plastic tallies ignore case and stray spaces.

**D60. Growth uses the date acquired.** Discs with no date count toward the
starting total and are called out under the chart. The chart shows the last
24 months.

**D61. Average cost by mold comes from the ledger.** The engine now also
reports every acquisition (buy or trade-in) with its cost basis, so the
average uses exactly the same tested math as the dashboard. Most-sold molds
subtract returns.

**D62. Value over time is not built** (agreed v2): it needs a history of
estimates that does not exist yet.

**D63. Count charts reuse the money charts** with a count format and a single
gold hue. Keepers vs flips is a two-part bar with a legend (gold and blue,
the validated pair).

## Phase 4: Resilience and handoff (2026-11-30)

**D64. Keep-alive is the nightly backup.** Supabase documents pausing after
a week of "low activity" without a precise rule; community reports say real
queries count. The backup reads every table and writes `last_backup_at`
nightly, and commits daily so GitHub keeps the schedule alive. Not officially
guaranteed; Supabase emails a warning first and RUNBOOK covers restoring.

**D65. Backups live in a private repo** built from `ops/backup/`: every table
as JSON, a bundle the app restores directly, a photo mirror (new files only),
and `last-run.txt`. The script has no dependencies and was tested against a
mock Supabase (paging over 1,500 rows, nested photo folders, re-run skips
existing photos, auth headers, the settings update). The service key exists
only in that repo's secrets.

**D66. Offline is read only.** The query cache (tables, settings, members) is
persisted to IndexedDB for 30 days; household membership is remembered so the
app starts with no signal. Writes are disabled offline with a banner. Queued
offline editing is post-Christmas. Sign out clears the saved copy.

**D67. Our own service worker.** `vite-plugin-pwa` in injectManifest mode with
a 15-line worker (`src-sw/sw.ts`), because the generated worker embeds the
project path in a string and breaks on the apostrophe in this folder's name.
Updates wait for a "Reload" tap instead of swapping the app mid-edit.

**D68. Welcome note in the database.** Shown once per person per device,
editable by the owner in Settings, settable in `bootstrap.sql`. Never in the
repo.

**D69. Speed.** Supabase's library loads only when configured, and 21
screens load on demand. First load went from 704 KB (214 KB gzipped) to
568 KB (176 KB). React and the router make up most of what remains; the
service worker caches it after the first visit.

**D70. Accessibility.** axe-core run on twelve screens in both themes: fixed
low-contrast faint text (now 4.7:1 or better), light-theme gold and green
text, missing main landmarks and an h1 on Home, and a chart marked as an
image while containing buttons. Zero violations remaining on the screens
checked.

## Known issues (Phase 4)

- Install, offline startup, the update prompt and the backup workflow can only
  be fully proven on the live site and a real iPhone. Not done yet: waiting on
  the Supabase and GitHub setup.
- `npm audit` reports 4 moderate issues in a build-time dependency of the PWA
  plugin (minimatch via workbox-build). Nothing from it ships to the phone.
- Offline editing (queued writes with conflict handling) is not built.

## Shared Supabase project (2026-12-01)

**D71. The app shares a Supabase project with other apps, using prefixes.**
Every table, index, policy and trigger is `pphh_`; helper functions are in a
`pphh_private` schema; the bucket is `pphh-disc-photos`. In code, tables keep
short names and the Supabase adapter (`dbTable()`) and backup script add the
prefix, so on-device mode and the backup bundle format are unchanged.

**D72. Nothing project-wide.** The anon revoke now loops over `pphh_` tables
only (the original `revoke ... on all tables in schema public` would have
broken the other apps). The `pgcrypto` line was removed: it is not needed
(`gen_random_uuid()` is built in) and could have installed functions into the
shared public schema. A test creates a stand-in for another app's table and
function, runs every migration, and checks they are untouched, that anon
lost access only to `pphh_` tables, and that nothing unprefixed was created.

**D73. Sign-up and redirect settings belong to all apps.** The brief's
"signups off" is no longer this app's call. Safety does not depend on it:
anyone who signs up elsewhere is not a household member and sees nothing
(tested). This app uses email and password, so it needs no redirect URLs.

**D74. Shared limits and keys.** Storage (1 GB) and database (500 MB) are
shared with the other apps; the owner expects them to fit. The backup repo's
service key can read the whole project, though the script only reads this
app's tables and bucket.

## Table grants (2026-12-02)

**D75. Explicit table grants (migration 0006).** The first live security
check failed with "permission denied for table pphh_discs": this Supabase
project does not grant new tables to the API roles automatically (newer
projects changed this default). Row Level Security only chooses rows; the
role needs the table privilege first. Migration 0006 grants the signed-in
role exactly what each table's policies allow (no DELETE except household
members, audit log read only, nothing for signed-out visitors) and grants the
backup key's role access to this app's tables. It is safe to run twice and
only touches `pphh_` tables.

**D76. The test database no longer grants automatically.** The embedded test
setup used to copy the old automatic-grant behavior, which hid this bug. It
now starts with no grants, 13 tests failed until 0006 existed, and a new test
asserts the exact privileges per table. Tests that expected "0 rows affected"
for a hard delete now expect "permission denied", which is a stronger
guarantee.

## Short address (2026-12-02)

**D77. The repo is named `pphh`.** GitHub builds the Pages address from the
repo name, the path is case-sensitive, and the original name needed capital
letters to open. The app is now at https://jbandre0.github.io/pphh/. The
deploy workflow sets the base path from the repo name, so it adapted without
code changes; Actions variables and the Pages setting carried over. The old
address stopped working (GitHub Pages does not redirect). The backup repo
template still suggests `pphh-backups`.

## Typing negative flight numbers on an iPhone (2026-12-02)

**D78. Turn and fade get a sign button.** D19 claimed the iPhone number
keyboard has a minus sign. It does not: neither the number nor the decimal
pad has one, so turn (nearly always negative) could not be typed. Turn and
fade (and "how it flies for you") now have a minus/plus button beside a
digits-only box. Turn starts as minus, so typing 1.5 gives -1.5, and one tap
flips it for the rare positive turn; fade starts as plus. Zero never shows a
minus. A minus or plus typed on a computer keyboard also works. The button
returns to its default when the box is emptied or a new disc starts. Range
checks still apply (fade -1 to 6, turn -6 to 2). Used in the disc form, Quick
add, and custom molds; speed and glide are never negative so they are
unchanged. Flight fields are two across on phones to leave room.

## Offline copy fixes (2026-12-02)

**D79. Cache lifetime was silently 1 millisecond.** `gcTime` was set to 30
days (2.59 billion ms), above the longest delay a browser timer accepts
(2.147 billion ms, about 24.8 days). Timers over that limit fire immediately,
so data was removed from the cache as soon as no screen was showing it, and
the offline copy (saved from that cache) only held what the last screen
used. Found when a disc added earlier was missing when opening offline.
`gcTime` is now Infinity (`src/data/queryClient.ts`); the offline copy still
expires after 30 days. Tests assert the setting is usable, that the saved
copy keeps data after leaving a screen, and that the old setting loses it.

**D80. Opening offline an hour or more after last use showed the sign-in
screen.** The sign-in library refreshes an expired session, and when that
fails for lack of a connection it reports "nobody signed in". The app now
falls back to the user saved by the library (when the phone is offline or the
refresh failed with a network error), so the saved data and household load.
It only identifies the person: requests need a valid session again once
online, and the library refreshes it then. Sessions older than the 30 day
offline window are ignored. Not testable against real Supabase from here, so
the parsing is unit tested and the phone test is the proof.

**D81. Photos viewed on a phone are kept for offline.** Photos load through
private links that expire after an hour, which cannot be saved, so offline the
disc showed but its photo said "unavailable". The Supabase photo store now
downloads the picture the first time it is shown and keeps it in IndexedDB
(`src/data/photoCache.ts`, own database `pphh-photos`); later views, including
offline, use the saved copy with no network. Photo paths are unique and never
change, so a saved copy is always right. A just-uploaded photo is saved at
upload, deleting a photo deletes its copy, and signing out clears them. If the
download is refused (for example a browser restriction), it falls back to the
plain link as before. Only photos actually viewed are saved, not the whole
library. Needs the live phone to prove the download works against Supabase
storage's cross-origin rules; the fallback keeps online behavior unchanged
either way.

**D82. Photo lookups must run offline.** After D81 the photo showed a blank
box offline: the lookup waits for a connection by default, so it never reached
the saved copy. The lookup now runs regardless (`src/data/photoQuery.ts`,
`networkMode: 'always'`); with a saved copy it shows, without one it says
"unavailable". Reproduced and verified in the browser by switching the app
offline; tested, including a case that shows the old waiting behavior.

## Brand and plastic lists (2026-12-03)

**D83. Brand and plastic are type-ahead boxes fed by the supplied lists.** The
project owner sent 18 brands with their plastics
(`src/domain/catalog/brands.ts`, spellings kept as given). The boxes
(`src/ui/SuggestInput.tsx`) merge those with whatever is already on his discs,
most used first, and still accept anything typed. A phone's built-in
suggestion list was not enough: it is easy to miss on iPhone and cannot narrow
plastics to the chosen brand. Rules:

- Enter picks the highlighted line. If the box already holds a listed value
  exactly, Enter submits the form, so Quick add's "Enter saves" still works.
- Leaving a box after typing "esp" or "westside" tidies it to the listed
  spelling, so one maker does not become two in filters and stats.
- Changing brand clears the plastic only when it is clearly another maker's
  (listed or used elsewhere). Unknown plastics are left alone.
- Brand names compare loosely ("Westside" equals "Westside Discs"). The mold
  list now uses the supplied spelling. Gateway is in the mold list but not in
  the supplied brands; it is still suggested.
- Buying and trading gained a Brand box next to Plastic, filled in from the
  picked mold, so a mold the list does not know can still get its maker.

The Prodiscus list has both "Platinium" and "Platinum FLX". Kept as given
until the owner says otherwise.

## Known issues (offline)

- Data and small photos are loaded ahead of time (D84, D85). Full-size
  photos are offline only once viewed. Deleted transactions and edit history
  need a connection. The iPhone airplane mode test on the live site passed
  (reported 2026-12-08).

## Loading everything for offline (2026-12-04)

**D84. The whole collection is saved ahead of time.** Before this, only
screens opened while online had data offline. After sign-in, when the
connection returns, and when the app comes back to the front, every table,
settings and members are loaded into the offline copy
(`src/data/prefetch.ts`), skipping anything under 10 minutes old. One failed
table does not stop the rest.

**D85. Small photos are downloaded too.** The thumbnail of every disc photo
not already on the phone is fetched, with links signed in batches of 100 and
four downloads at a time. At about 30 KB at most each, 500 photos are under
15 MB, paid once per phone. Full photos are still saved only when viewed;
offline, a full photo that was never opened shows its thumbnail instead.

**D86. A failed refresh no longer removes saved data.** The saved copy
included only queries whose status was success, so a refresh that failed on a
weak signal dropped that table from the phone. It now keeps anything that has
data. Reproduced in a failing test first.

**D87. Sign out stops the loading and empties memory** before clearing the
saved copy, so nothing is written back afterward.

**Checked** against a local stand-in backend with made-up data: after one
online open, with the backend then unreachable and the app reloaded, Bags,
Business, the Ledger, a transaction, Wishlist, Collection and a disc page
showed their data and small photos without having been opened.

## Collection and Business defaults (2026-12-11)

From the walkthrough of the whole app at iPhone size with 455 discs loaded
(`EVALUATION.md`, not committed). Three changes, no data or schema changes.

**D88. The Collection search, filters, view switch and type chips stay put.**
They were in a 560px page header on a page 30,500px tall, so after a few
swipes there was no way to search or filter without flinging back to the top.
They now sit in a `.collection-bar` wrapper that is `position: sticky`
(`src/styles/global.css`, `src/pages/collection/Collection.tsx`). It is 117px
tall, about 14% of an iPhone screen, which costs roughly two list rows and
buys back the controls. Saved views, the disc count, Select and the sort
control were left out of the bar: they are set once, not used mid-scroll.
`top` is `var(--safe-top)` rather than 0, so on a notched iPhone the bar
parks below the status bar instead of under it. The window virtualizer is
unaffected: a sticky element keeps its space in the flow, so the list's
`offsetTop` and `scrollMargin` do not change.

**D89. List is the default Collection view, not grid.** Grid fits about 3.5
discs on an iPhone screen against about 9 for list, and at 400 discs the
grid is a long scroll through pictures of discs that mostly look alike. A
device that has already chosen a view keeps it; this only changes the first
run (`src/pages/collection/collectionState.ts`).

**D90. Business opens on the last 30 days, not this month.** On 11 December,
with a year of transactions loaded, the dashboard read $0.00 profit, 0 discs
sold, $0 revenue: everything had sold earlier in the year. "This month" is
empty on the 1st of every month and after any quiet stretch, which makes a
working business look dead. A rolling 30 days almost always has something in
it. The profit by month chart below still shows all time, so the longer trend
is not lost (`src/pages/business/Business.tsx`).

**Checked** at 375x812 in both themes with 455 discs and the money example:
the bar pins at the top in list, grid and chart views, the list still keeps
only about 33 rows in the DOM, and Business opens on 4 discs sold and a
$4.80 loss where it used to open on zeros. Tests (238), typecheck and build
all pass. axe found no violations on Collection.

### Known issue (not from these changes)

- The blue "Listed" chip on a disc row reaches 4.49:1 contrast against the
  hover background, just under the 4.5:1 bar. It only happens with a mouse
  pointer resting on the row, so it does not affect the phone.

## Copy and polish pass (2026-12-11)

Small visible things from the same walkthrough. No data or schema changes.

**D91. The UI stopped talking about Brian in the third person.** The Business
dashboard read "1 from his collection" and a disc page read "Profit (from his
collection)". Both now say "the collection". The word "his" is still all over
the comments and docs, where it is us talking about him, not the app talking
to him.

**D92. $0.00 profit is no longer green.** `profitTone()` in
`src/domain/money/format.ts` returns no colour for zero and for unknown, and
the six places that coloured profit now call it instead of each repeating
`profit >= 0 ? 'pos' : 'neg'`. Painting a flat zero green reads as a win when
nothing happened. Unit tested.

**D93. Placeholder dots stopped leaking into sentences.** With no sale that
had a known cost, the Profit tile's second line read "Margin · · ROI ·". It
now says "No sale with a known cost yet", and the Days to sell line says
"Sell-through needs stock to compare against" when there is nothing to
compare. The two big empty values that were a lone "·" now read "None" and
"Not yet": at tile size the dot looked like a rendering fault.

**D94. The full disc form tells the truth about purchases.** It still said
what you paid gets recorded "once the Business section is built". It now
points at the real path: save the disc, open it, tap "Record what you paid"
under Money. The form still has no price box of its own, unlike Quick add.
Left as is for now; it is a field, not a copy fix.

**D95. The sticky action bar has a backing.** `.form-actions` was
`position: sticky` with nothing behind it, so "Finish check" floated over
whatever audit row happened to be under it, and an 8px strip of rows showed
between the button and the bottom nav. It now carries the page background,
runs flush to the nav, and fades the row above it out with a gradient. This
touches all eight screens that use it: Audit, Buy, Sell, Trade, Return, List,
Import and the full disc form.

**D96. "Remove money example" works in either order.** It found the example's
transactions by looking up the discs tagged `money-fixture`. Those discs also
carry the `test-data` tag, so pressing "Remove test data" first took them
away, and the money example could then never be removed: 45 stranded
transactions stayed in the ledger and the Business dashboard kept showing
their numbers, with nothing in the app able to clear them. The transactions
now carry their own note marker and are found by that. Found by hitting it,
then written as a failing test first (`src/data/money.test.ts`).

**Checked** at 375x812: the Profit tile shows a plain $0.00 with "No sale
with a known cost yet" on an empty month and a green $59.43 on a range with
sales, the disc page reads "Profit (from the collection)", the audit bar sits
on its own band flush to the nav with no rows peeking through, and "Remove
money example" cleared 45 stranded transactions in one press. 243 tests,
typecheck and build pass. axe found no violations on Business, Collection,
the full disc form or Inventory.

## Cutting the refetch storm (2026-12-11)

Every write invalidated whole tables and let React Query read them back.
A write knows what it changed, and often already holds the new rows, so most
of those reads bought nothing.

**D97. An inventory tap writes one row and caches it.** Tapping "Here" saved
one audit item and then invalidated four tables: the audits, the items, all
the discs and the bag slots. An 82 disc shelf meant 82 writes and 328 full
table reads, 82 of them the entire collection. The tap now puts the row the
adapter returned straight into the cached table with `useCacheRows`
(`src/data/hooks.ts`) and reads nothing. Same for noting a disc found that
was not expected. Finishing a check still invalidates everything: it moves
discs between locations and bags, so the whole picture changes.

**D98. Money writes hand back the rows they already read.** `syncStatuses`
reads transactions, lines and discs to work out which statuses need fixing.
Afterwards the caller invalidated five tables, so three of them were read a
second time and two (platforms, wishlist items) had not changed at all. One
sale cost eight full table reads. `syncStatuses` now returns those three
tables with its own status fixes folded in, `saveMoney`, `deleteTransaction`
and `restoreTransaction` pass them up, and the screens put them in the cache
with `useCacheMoney`. One sale now costs three reads, and they are the same
authoritative reads as before: nothing is guessed from what the client
thought it knew, so a second device's changes still land.

**D99. The two refresh helpers take a table list.** `useMoneyRefresh` and
`useAuditRefresh` still default to every table, so nothing changed by
accident, but the callers that touch one table now say so. Wishlist edits
invalidate wishlist items alone instead of five tables.

**Measured** in the browser at 375x812 with 500 test discs, same machine and
session, two fresh checks of near identical size (69 and 73 discs), 30 taps
each, timed from the tap to the row showing it:

| | median | mean | 90th | worst |
| --- | --- | --- | --- | --- |
| Before | 12.1 ms | 15.4 ms | 34.6 ms | 44.1 ms |
| After | 4.9 ms | 7.0 ms | 12.1 ms | 25.1 ms |

That is on-device IndexedDB on a fast machine, where a table read is cheap.
On Supabase over a phone connection each of those four invalidations is a
round trip, so the real saving is 4 requests per tap gone, about 328 across
a shelf, and 5 of 8 gone per sale.

**Checked** that the cache tells the truth: 9 here and 3 missing survived a
hard reload, finishing marked the 3 lost and dropped the location from 70 to
67 discs, a $30 sale moved the dashboard from 8 sold and $217.99 to 9 and
$247.99 with profit correctly unchanged (that disc had no cost recorded),
and a hard reload of the dashboard gave the same figures. Deleting the sale
through the ledger worked on the same cached path. The money example on its
own reads $19.81 all time, matching the fixture. 256 tests, typecheck and
build pass.

### New tests

- `src/data/hooks.test.ts`: `mergeRows` keeps order, replaces by id, appends
  what it has not seen and drops soft-deleted rows; and folding a saved row
  into a cached list gives exactly what reading the table again gives, for
  an update and for a delete.
- `src/data/money.test.ts`: `saveMoney` reads the three tables once each and
  no more, hands back rows a fresh read agrees with, and includes the status
  its own sync just set. Same for delete and restore.

## Marking the rest of a check here (2026-12-11)

**D100. A check can be finished in a few taps instead of one per disc.** The
inventory check wanted one tap for every disc, so a 70 disc shelf was 70 taps
even when 68 of them were sitting right there. The real job is the opposite:
spot the few that are wrong. The sticky bar on a check now carries a sweep
button above Finish check, which sets every still-pending item to here.
Anything already tapped, either way, is left exactly as it was set
(`src/pages/audit/Audit.tsx`, `src/data/auditOps.ts`).

The label says what will happen: "All 66 are here" when nothing has been
tapped yet, "The other 59 are here" partway through, "The last one is here"
at the end. The header hint used to say to tap Here or Missing for each disc,
which is no longer the advice: it now says to tap the ones that are not where
they should be, then mark the rest.

**D101. The sweep is one write, and undoable.** `setAuditResults` upserts
every row in a single call rather than one update per disc, so sweeping 71
discs took 26 ms against IndexedDB and would be one request to Supabase
rather than 71. It hands back the saved rows, which go into the cache the
same way a single tap does (D97), so the sweep costs no reads either. There
is no confirmation step: the button states the count, and the toast offers
Undo, which puts exactly those rows back to pending and leaves the tapped
ones alone. That matches how dropping a wish and deleting a transaction
already work.

**Checked** at 375x812 with a 75 disc bag and a 60 disc shelf: 3 tapped
missing and 1 here, then sweep, gave 72 here and 3 missing with the taps
intact; Undo put it back to 4 of 75 with the 3 missing still set; a hard
reload after a sweep kept 59 here and 1 missing; finishing wrote
`last_verified_at` on exactly the 59 swept discs and left the missing one
alone. Both buttons measure 48px, the bar still sits flush to the nav, and
axe found no violations. 262 tests, typecheck and build pass.

### New tests

`src/data/auditOps.test.ts`: a 70 disc sweep is exactly one write, the result
and version land on every row, discs tapped earlier keep what they were given,
undo returns them all to pending, the saved rows fold into a cached list to
give what a fresh read gives, and an empty sweep writes nothing.

## Discs with no spot (2026-12-12)

**D102. Inventory shows the discs that are nowhere.** The screen was built
entirely from the locations, so a disc with no `location_id` was counted
nowhere and could not be reached from the one screen you would go to looking
for it: with 443 discs it listed 441 across six spots and never mentioned the
other 2. That matters most right now, while the collection is being typed in
by hand and a disc can easily be saved before anyone decides where it lives.
A "No spot yet" row now sits at the end of the Locations card with the count,
and only when the count is above zero, so it is not noise once everything has
a home (`withoutLocation` in `src/domain/audit.ts`,
`src/pages/audit/Audit.tsx`).

**D103. The row goes to the collection, not to a location view.** No spot is
not a place: there is nothing to walk up to and check, and a read-only list
would be a dead end. The row sets the collection filter to "no location" and
opens it, which is already a real screen with Select and Move on it, so the
discs can be given a spot in the same breath. It is the one row in that card
that does not lead to `/locations/:id`, which is the honest shape of the
thing. The filter and the count agree by construction: both mean in the hut
(owned or listed) with no location.

If there are no locations at all the card is replaced by its empty state,
which already says to add the shelf, the bin and the car first. That is still
the right advice, so the row does not appear there.

**Checked** at 375x812 with 500 test discs, where the seed gives every disc a
spot and the row correctly stayed hidden. Clearing the location on 4 discs
through Select and Move made the row read "4 discs"; Garage shelf B dropped
from 80 to 76 and the six locations plus the new row added back up to 453.
Tapping it opened the collection on exactly those 4 with the filter badge
showing. Selecting all 4 and moving them to Storage bin 2 took it from 59 to
63 and the row disappeared. Singular reads "1 disc · tap to put it
somewhere", plural "3 discs · tap to put them somewhere". The row is 90px
tall and axe found no violations. 266 tests, typecheck and build pass.

### New tests

`src/domain/audit.test.ts`: `withoutLocation` picks discs in the hut with no
location, leaves out sold, lost and gifted ones, and is empty both when every
disc has a spot and when there are no discs at all.

## What you paid, on the full form (2026-12-13)

**D104. The full disc form takes a price.** Quick add has had a "Paid ($)"
box since Phase 1b, but the full form, the one you reach from the + button
and from "Add the first disc", only carried a note telling you to save the
disc, open it, and record the purchase from the Money section. Three screens
for a number you had in your hand. The box now sits in "Where it came from",
next to the date and the source, which is where a price belongs: it is part
of how the disc arrived. It is optional, and typing something that is not a
dollar amount keeps you on the form with the same message quick add gives.

The section starts collapsed, so its one-line summary now says "Date,
source, price, new or used" while the box is there. A field nobody can see
is no field.

**D105. Only when adding, not when editing.** An existing disc may already
have a purchase recorded, and a second empty box would either duplicate it
or quietly do nothing. On edit the hint stays, reworded to point at the
Money section, and the summary drops "price". Changing a recorded purchase
stays a Money job, where the ledger can show what is already there.

**D106. Adding a disc goes through one door now.** The full form called
`useUpsert('discs')` directly while quick add and the import called
`saveNewDiscs`. For a new disc the full form now calls `saveNewDiscs` too,
which is what makes the price become a real buy transaction. It also means
the full form finally remembers molds the catalog does not know, which
Settings already claimed it did: "New molds you add to the collection are
remembered here automatically". Editing still goes through the plain upsert,
since none of that applies. A new disc with a condition now also gets
`condition_acquired` set, which quick add already did.

**Checked** at 375x812. Adding "Hut Hut Special" with 14.99 landed on the
disc page reading Cost $14.99 and "Bought 2026-12-12 $14.99", and the buy
showed in the ledger and on the Business dashboard. Typing "ten bucks" held
the form, marked the box `aria-invalid` with "Enter a dollar amount like 15
or 14.99", and saved nothing. Editing that disc showed no box, the reworded
hint, and a summary without "price". A disc saved with flight numbers and a
type turned up in Settings, Molds. The input is 16px and 48px tall, and axe
found no violations. 273 tests, typecheck and build pass.

### New tests

`src/data/discOps.test.ts`, the first direct tests of the add path every
screen shares: a price becomes a buy transaction of the right amount and
date and gives the disc a cost basis, no price leaves the ledger with
nothing on the disc at all, zero is a real purchase of nothing rather than
unknown, several discs each get their own amount, an unknown mold with
flight numbers is remembered, a mold the catalog has is not copied, and a
mold with no numbers is not remembered.

## A fee of nothing is not the same as no fee (2026-12-13)

**D107. `fee_bps` can be null, and null means nobody has set it.** A zero
meant two different things. Local cash really does take nothing. eBay shipped
at zero because no one had typed a rate yet, and that zero went quietly into
every eBay profit figure as though the sale were free. One number cannot
carry both answers, so there is now a third state: null for not set, zero for
takes no cut, anything else for a real rate. `fee_fixed_cents` stays not null
and is only read when `fee_bps` is set. Migration `0007_platform_fee_unset.sql`
drops the not null and the default; the check constraint is unchanged, since
in Postgres a check passes on null.

**D108. The defaults say what is known and nothing else.** eBay and Facebook
Marketplace now seed with no fee set, because their cut depends on the
category and how the disc shipped, and a guess would bend every profit
figure in a way nobody would see. Local cash seeds at zero, which is not a
guess. The fee percent box is blank by default with the placeholder "Not
set", and its hint says to leave it blank if you do not know it yet and type
0 if the platform takes nothing.

**D109. The sale form says which of the three it is.** Picking a platform
with no fee set leaves the Fees box empty and says so: "No fee set for eBay,
so this is not filled in. Type what it cost, or set it in Settings." A
platform set to zero says "Local cash takes no cut", which is an answer, not
a nag: the old copy told you to go and set a fee for local cash, which was
wrong. A platform with a rate suggests the figure as before. Nothing is
blocked either way, since the fee actually paid is typed on the sale and
saved there.

**D110. The old zeros are cleared on the way through.** A migration cannot
help a device holding its platforms in IndexedDB, and any install that had
opened Business already had three rows sitting at zero, which would now read
as "takes no cut": the fix would have missed exactly the people who needed
it. `ensurePlatforms` now also clears a placeholder, but only on a row that
is still version 1, so a fee someone has actually set is never touched. Only
eBay and Facebook are candidates by name. Local cash keeps its zero.

**Checked** at 375x812 against a database whose platforms were seeded the old
way, at zero. After the change they read "Fee not set" (faint) for eBay and
Facebook and "No fee" for Local cash. On the sale form each of the three
hints read correctly and distinctly, and the Fees box stayed empty for the
unset ones. Setting eBay to 13.25% plus $0.30 made the row read "13.25% +
$0.30" and a $40 sale prefill $5.60, which is the arithmetic. Blanking it put
it back to "Fee not set"; typing 0 gave "No fee", and that deliberate zero
survived a reload, so the repair does not undo a real answer. Postgres was
checked directly: with the migration applied the column takes null, keeps 0
and 1325, and still rejects 20000. axe found no violations. 279 tests,
typecheck and build pass.

### Known issue

An install that opened Business before this change and then edited a
platform's fee to 0 by hand will keep reading "No fee" rather than "Fee not
set". That is the right answer for a deliberate zero and the wrong one only
if the edit was something else entirely. Nobody has used the app yet, so this
is theory, not a bug anyone will meet.

### New tests

`src/domain/money/business.test.ts`: `suggestedFee` returns null when the fee
is unset and 0 for a platform that takes nothing, `feeIsSet` counts zero as
set and null as not, `feeLabel` gives the three readings, `bpsToPercent`
gives a blank for null, `parseFeePercent` reads blank as unset and a typed 0
as no fee, and `stalePlaceholderFees` picks only untouched eBay and Facebook
rows, leaving an edited one, a real rate, a fixed-only fee and other
platforms alone.

## The flight chart at 450 discs (2026-12-13)

**D111. Past 80 discs the collection chart draws spots, not discs.** One dot
per disc is the right picture for a bag of 20. For a collection of 450 it is
confetti: 462 dots of radius 5 on a chart 309 by 378, piled into rings
wherever a mold repeats, which is most places. You could not see the shape of
the collection, which is the only thing that chart is for. Above 80 plotted
discs it now draws one circle per spot with the count inside
(`clusterPoints` in `src/domain/bags/analysis.ts`,
`src/ui/FlightChart.tsx`). 462 discs came out as 62 circles, and every disc
is in one. Bags are untouched: they are never dense, and a bag of 14 still
shows coloured dots, names and gap shading.

Filtering is the way in. Narrow by type or brand or search and the count
drops below the threshold, and the discs come back as themselves, colours and
all, tappable. The caption says so.

**D112. Circles snap to whole numbers inside their band.** A circle big
enough to hold a count is about as wide as one step of the chart, so two
spots half a step apart overlapped far enough that the numbers ran together
and read as one wrong number. Stability of 2 and 2.5 is below the resolution
of an overview anyway, so a spot snaps to the nearest whole number that is
still inside its own band. That guarantees a clear step between any two
circles: measured in the browser, the closest pair had 1.3px between their
edges and nothing overlapped at all. A test walks every half step of every
band and checks the same thing.

**D113. Grouping happens after the band pull, not before.** A disc typed as a
putter sits in the putter row whatever its speed says. Grouping on the raw
numbers first meant a speed 9 putter and a speed 11 putter stayed separate
and then drew in exactly the same place, one hidden under the other: 18
overlapping pairs, some of them perfectly concentric. Grouping on where the
circle actually lands fixed it.

**D114. The unplotted caption stops at eight names.** It listed every disc
with no flight numbers by name. During the hand entry that is about to
happen that is a wall of 300 names under a chart. Past eight it says how
many instead.

**Checked** at 375x812 with 462 discs in the hut. 62 circles, counts adding
to exactly 462, biggest spot 28, no overlapping pairs, largest circle radius
12. Filtering to putters gave 12 circles; searching one mold dropped to a
single coloured dot. Light and dark both read. A bag of 14 was unchanged:
dots, names, gap shading, "Tap a dot to see the disc". axe found no
violations. 289 tests, typecheck and build pass.

### Known issue

One full run failed while the dev server and a browser were loading the
machine: the PGlite RLS file and one prefetch test. Four runs since, three of
them full, have all passed, and nothing in this change touches either. It
looks like a timeout under load rather than a real fault, but it is written
down in case it comes back.

### New tests

`src/domain/bags/analysis.test.ts`: discs on one spot become one circle,
whole numbers stay apart, a half step snaps onto its neighbour, points the
chart would stack are merged, a point is pulled into its own band rather
than its raw numbers, every disc is counted exactly once, the heaviest spot
sorts first so it draws underneath, an empty collection has nothing to
group, and across every half step of every band no two circles ever land
less than a whole step apart.

## App tour (2026-12-17)

**D115. A built-in tour, shown from the welcome screen.** The welcome note stays
first (it is personal), followed by a large "Show me around" button that opens
an eight slide tour: adding discs, a disc's story, finding things, bags and
the flight chart, locations and the audit, the business side, the wishlist,
and backup and offline. Each slide has a small picture, a few plain lines, and
an "Open it" link to the real screen. It can be replayed any time from More or
Settings. Choices:

- Skipping the tour returns to the welcome screen rather than ending it, so
  nobody lands in the app by accident without having seen the note.
- The pictures are small inline drawings in theme colors, not screenshots and
  not live screens. They work offline, follow light and dark, and cannot show
  anyone's real data.
- Swipe, Back and Next, arrow keys and Escape all work. Nothing in the tour
  names a person, so it is safe in the public repo.
- The tour text is its own list (`src/pages/Tour.tsx`) and is copied from the
  user guide by hand, so change both when a feature changes.

**D116. Real screenshots for Add to Home Screen (2026-12-24).** The last tour
slide now has a "Show me how to add it" button that opens four real iPhone
screenshots, one per step, with a gold ring or bar over the thing to tap:
the three lines next to the address, Share, Add to Home Screen, and the
finished icon. Choices:

- These are the only photographs in the app. Everything else is a drawing,
  but this step happens in Safari, not in our UI, so a drawing of it would be
  a guess. The owner's own phone was the source.
- They are cropped so the repo stays clean: the share sheet crop starts below
  the contact row, and the home screen crop is the icon alone, so no names,
  faces, wallpaper or dock are in the files.
- JPEG at quality 72, 680px on the long edge, about 140 KB for all four. There
  is no WebP encoder on the build machine, and `sips` cannot write WebP, so
  JPEG it is. `jpg` was added to the service worker's precache patterns, so
  the steps still show with no signal.
- The markers are CSS over the picture, placed in percent, not drawn into the
  pixels. They follow the theme, stay sharp at any size, and a new screenshot
  only needs its numbers changed. `Tour.test.ts` checks every marker sits
  inside its picture and that every file is really there.
- It opens over the tour instead of as a slide of its own, so the tour stays
  eight slides and nobody has to sit through four phone screenshots to finish
  it.

## The Simple view (2026-12-24)

**D117. The Business tab can speak to someone who does not flip discs.** The
dashboard answers "how is the flipping going": profit, margin, return, stale
listings, sell-through. The other half of the household asks a different
question: what money came in, what went out, what is left. A switch at the
top of the Business tab, Simple and Everything, answers both from the same
numbers. Choices:

- Simple is three figures with a sentence under each, then at most four plain
  lines and a link to the ledger. No ratios, no abbreviations, no charts.
- The switch defaults by role: the owner gets Everything, everyone else gets
  Simple. Once a person picks, their pick is kept per person per device in
  `localStorage`, so the two accounts do not fight over one setting. The
  stretch of time is now kept per person too, for the same reason. No
  database change and no migration, which matters this close to the handover.
- Simple opens on This year, where the full dashboard opens on Last 30 days.
  A rolling month is the right default for "how is the flipping going"; a
  year is the right default for "what did this bring in", which is the
  question Simple exists to answer. Either view can change it, and the
  change sticks for that person.
- Money in and money out count cash, not value. A trade is two discs changing
  hands, so the discs are not in either figure and only the postage really
  paid on the trade is. The one thing left out is tax paid inside a trade,
  which the ledger folds into the new disc's cost and cannot be pulled back
  out; that understates money out rather than overstating what is left.
- Profit is the engine's existing realized profit, not money in minus money
  out. They are different questions and the sentences say which is which:
  money still sitting in unsold discs is the gap between them.
- A refund shows as its own line. Without it a quiet month with one refund in
  it reads as money in below zero with nothing to explain it.
- The new math is `plainMoney` and `plainLines` in `src/domain/money/plain.ts`,
  with 16 tests checked against the 15 transaction fixture whose every figure
  is worked out by hand. The component does no arithmetic.
- It does not say what to pay tithing on. It shows money in and profit, says
  plainly what each one counts, and leaves the decision where it belongs.
