# Full app evaluation (2026-12-11)

Not committed. Delete it or fold the parts you want into `DECISIONS.md`.

## How this was checked

- Read every file in `src/`, `src-sw/` and `supabase/`.
- `npm test`: 238 tests in 20 files, all passing. `npm run typecheck`: clean.
  `npm run build`: clean (one warning, see I3).
- Ran the app at iPhone size (375x812) in on-device mode with the 500 test
  discs and the 15-transaction money example loaded, then walked every screen.
- Ran axe-core over 13 screens.
- Benchmarked the domain functions at 500 discs.
- Test data was removed afterwards. No source files were changed.

## The short version

The engineering is in good shape. Tests, types, accessibility, the money
engine, RLS, the offline work and the shared-Supabase discipline are all
solid, and `DECISIONS.md` is honest about what is not done. Nothing here is
an emergency.

The gap is between how the app is built and how it will actually be used.
Two things stand out:

1. **The Collection screen does not scale to the size of the collection it
   was built for.** Grid is the default view, which shows about 3 discs a
   screen on a phone, and nothing in the 560px header sticks when you scroll
   a 30,000px list. (U1, U2)
2. **The business dashboard looks dead most of the time**, because the
   default range is "This month" and because the profit numbers depend on a
   cost basis that will not exist for a hand-entered back catalogue.
   (U4, T3)

If only three things get fixed before the 20th: make the toolbar sticky,
make list the default view, and change the business default range.

---

## 1. Inefficiencies

**I1. Recording one sale costs about nine full table downloads.**
`saveMoney` calls `syncStatuses` (`src/data/money.ts:62`), which re-lists
`transactions`, `transaction_discs` and the whole `discs` table, rebuilds the
entire ledger, then writes. The flow then calls `useMoneyRefresh`, which
invalidates five more tables. For a one-disc sale on a phone on cell data
this is the difference between "Save sale" feeling instant and feeling slow.
`statusFixes` only needs the discs touched by the transaction, so this could
work from the data already in the React Query cache.

**I2. The inventory check writes once per tap and refetches everything.**
`setResult` (`src/pages/audit/Audit.tsx:179`) awaits an `adapter.update` and
then `useAuditRefresh`, which invalidates four tables including all 443
discs. Checking the 82-disc garage shelf means 82 round trips and 82 full
collection refetches. Measured at 47 ms locally against IndexedDB; over
Supabase on a phone it will be visible on every tap. This is the slowest
interaction in the app. Hold the results in local state and write once at
Finish, or at least stop invalidating `discs`.

**I3. A one-line fix clears a build warning and shrinks the first load.**
Every build prints:

```
[INEFFECTIVE_DYNAMIC_IMPORT] src/pages/business/Ledger.tsx is dynamically
imported by src/app/App.tsx but also statically imported by
src/pages/business/TxDetail.tsx, src/pages/disc/DiscMoney.tsx
```

The cause is `TYPE_LABEL`, a four-entry constant exported from `Ledger.tsx`.
Because two other files import it, the lazy route never splits and Papa Parse
(about 7 KB gzipped) rides into the entry chunk. Move `TYPE_LABEL` into its
own module and the split works.

Current build: entry 568 KB raw / 175 KB gzipped, Supabase correctly lazy at
216 KB / 54 KB, 43 precached files totalling 1.3 MB. That is fine for a
cached PWA.

**I4. `list()` always does `select('*')`.** The discs row has around 50
columns. Every invalidation pulls all of them for all 500 rows. Not a problem
at this size, but it is why I1 and I2 cost what they do.

**I5. Photo backup and restore are serial.** `exportPhotos` fetches one photo
at a time and holds the whole zip in memory (memory is already logged as a
known issue; the serial fetch is extra). `restorePhotos` uploads one at a
time. Both could run four at a time like `keepForOffline` already does.

**I6. One toast at a time.** A second toast replaces the first, taking its
Undo with it (`src/ui/Toast.tsx`). Six seconds is also tight for undoing a
bulk delete of a few hundred discs.

**I7. Repo cleanup.** `.gc.tmp.mjs` is a tracked scratch file in the root.
`axe-core` is in `devDependencies` but is never imported (it was useful here,
so wiring it into a test would be better than dropping it).

**What is not slow.** Measured at 500 discs, per call: `searchText` over all
of them 0.12 ms, filter 0.08 ms, sort 0.10 ms, facets 0.10 ms, `buildLedger`
0.02 ms. The pure domain layer is not a bottleneck anywhere. (Frame timings
in the preview pane were not trustworthy because the pane renders in the
background, so the real-iPhone scroll check still listed in Phase 0 known
issues is still worth doing.)

---

## 2. Places the UI could be better

**U1. Nothing sticks when you scroll the collection.** In list view with 443
discs the page is 30,500px tall. Search, the filter button, the type chips,
the saved views, Select and the sort control all sit in a 560px header that
scrolls away and never comes back. There is no back-to-top. To search after
scrolling you flick to the top of a 30,000px page. This is the single
biggest ergonomic problem in the app.

**U2. Grid is the default view and is the wrong default here.** At 375px a
card is about 350px tall, so roughly 3.5 discs fit a screen against about 12
in list view. The card is dominated by a large coloured circle that is a
placeholder, and it repeats exactly what the 20px swatch beside it already
says. The owner is hand-entering 300 to 500 discs, so most will never have a
photo. Make list the default and keep grid as the view you switch to when
photos exist.

**U3. The count is on screen three times.** "443 discs in the hut" in the
subtitle, "All 443" on the chip, "443 discs" in the meta row. The "Stats"
link also wraps onto its own line, and at 37x19 it is the smallest tap
target on the page.

**U4. Business defaults to a range that is usually empty.** `presetRange`
with "This month" on 11 December shows 1 to 11 December. With a full year of
transactions loaded, the dashboard read "This month: nothing sold yet",
Profit $0.00, Discs sold 0, Revenue $0, Fees $0. For most of any month the
page looks broken. Default to "Last 30 days", or to the most recent range
that has anything in it.

**U5. Placeholder dots leak into the copy.** The Profit tile reads
"Margin · · ROI ·" when there are no sales. "Days to sell" shows a bare "·".
Say "No sales yet" instead.

**U6. Zero profit is green.** `tone={k.realizedProfit >= 0 ? 'pos' : 'neg'}`
(`Business.tsx:136`) paints $0.00 in the positive colour, which reads as "we
made money".

**U7. Money formatting is mixed inside one grid.** The KPI tiles show
"$0.00" (formatCents) next to "$0" and "$2,273" (formatCentsShort), side by
side.

**U8. Third-person copy written about the user instead of to them is
visible in the app.**

- `Business.tsx:137`: "1 from his collection"
- `DiscMoney.tsx:63`: "Profit (from his collection)"

The owner is the one reading these. They should say "your collection". (The
third person in code comments is fine, that is for you.)

**U9. Stale copy on the full disc form.** `DiscFormPage.tsx:366` says "What
you paid gets recorded as a purchase once the Business section is built."
It is built. Related: Quick add has a "Paid ($)" field and the full form
does not, so the long form is missing something the short form has.

**U10. Sticky action bars sit on top of content.** `.form-actions` is
`position: sticky` with no background and the list below it has no extra
bottom padding, so on the inventory check screen the "Finish check" button
visibly covers the last row.

**U11. Tap targets are smaller than the project's own rule.** CLAUDE.md says
48px. Measured on the collection screen: filter chips, Select, and the sort
select are 40px tall; the view-mode buttons are 38x42; the sort-direction
button is 35x40; the "Stats" link is 37x19. Apple's floor is 44. Usable, but
not what the rule says.

**U12. One accessibility violation in the whole app.** axe-core over 13
screens found exactly one: the flight chart's `<svg role="img">` wraps `<g
role="button">` elements (nested-interactive, serious). Everything else came
back clean, which is an unusually good result and worth keeping.

**U13. The bottom sheet has no focus trap.** Escape and the backdrop close
it and focus is restored on close, but Tab walks out of the dialog into the
page behind it (`src/ui/Sheet.tsx`).

**U14. Inventory hides the discs with no location.** The seed had 443 discs
and the six locations totalled 441. The two with no location appear nowhere
on that screen. A "No location (2)" row would close the loop and is exactly
the kind of thing an inventory screen exists to surface.

**U15. Two behaviours in one list.** On Inventory, tapping a bag immediately
starts a check; tapping a location opens a view with a "Check this spot"
button. Same list, same visual treatment, different outcomes.

**U16. Collection filters reset on reload.** Sort and view persist to
localStorage, filters live in a module variable. On a home-screen PWA that
iOS has evicted, your filters are gone. Defensible, just asymmetric.

---

## 3. Good in theory, probably would not get used

**T3a. The flight chart over the whole collection.** With 443 discs the chart
is confetti: dots are about 26px, they overlap in rings, and no label fits.
It only becomes readable filtered down to one brand or mold, and nothing on
screen says so. The same chart on a 20-disc bag is genuinely good, which is
the giveaway: the feature is right, the scale is wrong.

**T3b. The inventory check, as built.** Checking one shelf means tapping
"Here" 82 times, with a write and a refetch behind each tap. There is no
"mark the rest here", no "all present", no sweep. Realistically this gets
done once, if ever. The valuable half of this feature, the "what's in the
car" view, is already good and costs nothing to use.

**T3c. The business tiles that depend on cost basis.** With the seed loaded,
"In stock at cost" read $25 with the subtitle "169 flips, 168 cost unknown",
and "Est. value (guess)" covered 72 of 443 discs. That is not a seed-data
artefact: The owner is typing in a legacy collection by hand and will not enter a
purchase price for each of 400 discs. The money engine is the best-built part
of the app and most of its inputs will be missing for everything bought
before the app existed. See O5 for the fix.

**T3d. Platform fee presets ship at 0%, including eBay.** So the fee prefill
does nothing out of the box, and the sale screen instead shows "Set eBay's
fee in Settings to fill this in", which is a setup chore nobody does. This is
already in Known issues (Phase 3b) as a deliberate choice, but the reasoning
("fees change") is already handled: the preset only prefills and the actual
fee is saved per sale. Shipping eBay at 13.25% costs nothing and makes the
feature work on day one.

**T3e. Depth that is built and correct but narrow.** Saved views, personal
flight numbers, the condition log, the full provenance block, bag duplicate.
All well made. A near-pro who buys and sells heavily will probably use the
condition log and personal numbers and ignore the rest. Not a defect, just
worth knowing where the effort landed.

**T3f. The "More" tab.** It holds three links that are one tap away in the
sidebar on desktop and nowhere on mobile. Inventory and Wishlist are both
real destinations behind an extra tap.

---

## 4. Opportunities

Roughly in order of value per hour of work.

**O1. Sticky toolbar on Collection.** Search, filter button and type chips
pinned under the header, with the count collapsing into the search row.
Fixes U1 and U3 together. Add a back-to-top button and, if there is time, a
jump-to-letter rail down the right edge for the mold sort.

**O2. List as the default view.** One line in `collectionState.ts`. Biggest
improvement for the smallest change.

**O3. A home screen that does something.** Right now it is four counters, of
which two are derivable from the first and one was zero. Replace with: a
large Quick add button (adding a disc is currently three taps from home),
this month's profit, drafts waiting for details, listed and stale counts, and
what is in the car. Keep the badge and the wordmark, shrink them.

**O4. "Mark the rest here" on the inventory check**, plus local state and one
write at Finish. Turns T3b from a chore into a two-minute sweep and fixes I2.

**O5. Bulk cost entry.** Select N discs, say "about $12 each", and the
business numbers start meaning something for the back catalogue. Or infer a
default per mold from purchases that do have a price, clearly labelled as an
estimate the way `estimated_value_cents` already is. This is what unlocks
T3c.

**O6. Density mode for the collection chart.** Above roughly 60 discs, draw
a count per cell instead of dots and let a tap drill into that cell's list.
Keeps the chart useful at every size.

**O7. Surface the sell queue.** 75 listed and 69 of them stale is the most
actionable fact in the app, and it is at the bottom of the Business page
behind eight tiles. A "Listed" screen, sorted by days listed, with price and
a one-tap "mark sold", is the thing he would open most often.

**O8. Share a disc.** Build a text or image summary to paste into a Facebook
Marketplace or group post: mold, plastic, weight, condition, flight numbers,
asking price, cover photo. He sells heavily and this is the one part of the
selling workflow the app does not touch. No third-party API needed, so it
does not break the "nothing that can vanish" rule.

**O9. Duplicate warning on Quick add.** Entering 500 discs by hand across
several sittings, "you already have 3 Destroyers in Star, one at 173g" would
stop double entry. The mold index for this already exists.

**O10. Optimistic writes.** Every mutation currently awaits the server and
then invalidates whole tables. React Query's optimistic updates would make
the whole app feel instant on a phone, and would subsume I1 and I2.

---

## 5. Polish list

Small, mechanical, safe:

- Remove `.gc.tmp.mjs` from the repo.
- Move `TYPE_LABEL` out of `Ledger.tsx` to clear the build warning (I3).
- Fix "his collection" in `Business.tsx:137` and `DiscMoney.tsx:63` (U8).
- Delete the stale "once the Business section is built" hint (U9).
- Replace the bare "·" placeholders with words (U5).
- One money format per grid (U7).
- Zero profit should not be green (U6).
- Give sticky action bars a background and the content under them some
  padding (U10).
- Bump control heights to 44 or 48 to match the project's own rule (U11).
- Drop `role="img"` from the flight chart SVG, or stop nesting buttons in it
  (U12).
- Add `axe-core` to a smoke test, or remove the dependency (I7).
- Bottom nav highlighting on Settings sub-pages (already in Known issues,
  Phase 1a).

## What is already good and should not be touched

Worth recording, since most of this document is criticism.

- 238 tests passing, typecheck and build clean, no test was skipped or
  marked todo.
- One accessibility violation across thirteen screens.
- The money engine: pure, integer cents, largest-remainder allocation tested
  on 5,000 random splits, a hand-checked 15-transaction fixture that comes
  out at exactly $19.81, warnings surfaced in the UI rather than swallowed.
- Soft deletes with an audit log everywhere, and a restore path that works.
- RLS tested on PGlite plus a live check script, and the prefix discipline on
  the shared Supabase project including a test that proves another app's
  objects are untouched.
- The offline work (D84 to D87), especially fixing the `gcTime` 30-day bug
  and writing the failing test for D86 first.
- The adapter boundary held across the whole app. Not one component calls
  Supabase directly.
- The copy voice. "The hut is empty. Suspiciously empty.", "Out of bounds",
  "Wanting nothing? Impossible." It is funny without getting in the way, and
  the Rundown card genuinely reads like a person wrote it.
