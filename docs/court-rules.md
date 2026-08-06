# §3 — Court Rules

## What

`/court-rules` is the firm's UAE procedural reference and its deadline calculator. It ships a verified
corpus of 46 rules across six court systems (Dubai onshore, Abu Dhabi, DIFC, ADGM, Sharjah, Federal),
searchable in English and Arabic, each with its citation and — where one could be verified — a link to the
official source. Selecting a rule with a time limit and entering the triggering event date computes the
deadline, records it in the firm's history, and can attach it to a real case as a `case_deadlines` row that
appears on a new **Deadlines** tab on `/cases/[id]`.

A firm can also add, edit and delete its own rules alongside the built-in corpus.

## Why

The page was a mock, and an unusually deceptive one: it looked finished. It had 51 rules, a working-looking
business-day loop, a calculation history and an "Add to Case" button. Underneath:

- **The "Add to Case" button had no `onClick` at all.** It rendered on all 51 rules and did nothing.
- **The stat cards were literals.** "Total Rules **42**" sat above an array of **51**.
- **The calculation history was five fabricated rows** that no calculation had produced — running the page's
  own function on its own stored inputs gives a different answer — and they vanished on reload.
- **Five of the six jurisdiction tabs rendered the wrong court's rules.** The panel map bound `court` but
  every panel derived its lists from `selectedCourt`. It was invisible only because Base UI unmounts hidden
  tab panels.
- **The rule data was fabricated**, and the deadline arithmetic was wrong four different ways.

The last two are the reason this feature mattered more than its effort estimate suggested. A legal
practice-management tool that shows a lawyer a **wrong filing deadline** is worse than one that shows no
deadline at all, because the wrong one gets diarised.

## How

### The corpus is code, not a seed

`court_rules.tenant_id` is `NOT NULL`. Seeding the official rules would have covered the firms that existed
the day the migration ran and silently missed every firm created afterwards — a new firm would open the
feature to an empty database. So the verified corpus lives in `src/lib/court-rules-catalogue.ts`, always
available with zero configuration, and the `court_rules` table holds only what a firm adds on top
(`is_official = false`). This is the pattern §5 settled on for onboarding templates, for the same reason.

The trade-off is explicit: correcting a citation or extending the public-holiday list is a **deploy**, not a
SQL edit. That is documented in the runbook.

### The legal verification pass

Every one of the 51 shipped rules was checked against primary sources (August 2026). The result:

| Jurisdiction | Shipped | Outcome |
|---|---|---|
| Dubai | 18 | **0 correct.** 1 article number right (`d12`). 4 dropped. |
| Abu Dhabi | 8 | **0 correct.** All 5 cited ADJD instruments do not exist. 1 dropped. |
| DIFC | 8 | 7 of 8 citations wrong; governing law repealed in 2025. |
| ADGM | 6 | Instrument name never existed; all 6 rule numbers wrong. |
| Sharjah | 5 | 2 instruments unfindable. 1 dropped. |
| Federal | 6 | 4 cite repealed or non-existent instruments. |

Five defects would have actively harmed a client, all in the same direction — **overstating** the time
available:

- **Cassation: 60 days → 30.** Article 178 of Federal Decree-Law No. 42 of 2022 halved it.
- **Defence memorandum: 30 days → 10 working days.** Article 48(2). The shipped figure was three times the
  real period; this is the single worst entry in the corpus.
- **ADGM appeal: 28 days → 21** (and 14 / 10 / 7 for other orders). Every real ADGM appeal period is shorter
  than the one shipped, so the figure missed the deadline in every scenario it could apply to.
- **Execution grievance: 15 days → 7 working days**, measured from notification rather than judgment.
- **Expert report challenge: 5 days → 3 working days**, and the 5 belonged to a different actor.

Two rules stated the law **backwards** and were dropped rather than corrected, because fixing them would
have meant writing a different rule:

- DIFC `f7` said permission is required to serve process outside the DIFC. RDC 9.53 says it is **not**.
- Sharjah `s3` said mediation is mandatory for family and labour disputes. Federal Decree-Law No. 40 of 2023
  expressly **excludes** both from court-annexed conciliation.

Three more were dropped as unsupportable: two fabricated injunction windows (48 hours and 72 hours — no UAE
provision imposes either; both cited articles sit in the international-**jurisdiction** chapter), and a
power-of-attorney attestation rule cited to a Civil Code article that merely defines agency.

**46 of 51 survive.** Each entry records how far it was verified — `primary` (read against the instrument's
own text), `secondary` (corroborated but not read), `unverified` (could not be confirmed) — and the UI
renders that distinction. A legal reference that presents its weakest entries exactly like its strongest is
the failure that matters here, because a lawyer would rely on both equally.

### The deadline engine

All date arithmetic is in `computeDeadline` (`src/lib/court-rules.ts`). The mock's version, inline in the
component, was wrong four ways at once:

1. **It depended on the reader's timezone.** It parsed `new Date("2026-08-05")` as UTC midnight, then asked
   `getDay()` for the weekday (**local**) and `toISOString()` for the holiday lookup (**UTC**). In any
   negative-offset timezone those read different calendar days:

   ```
   TZ=Asia/Dubai        "2026-08-05" + 5  ->  August 12, 2026
   TZ=America/New_York  "2026-08-05" + 5  ->  August 11, 2026
   ```

   Everything is now computed in UTC, so there is only ever one calendar day in play. Verified identical
   under UTC+4, UTC−4, UTC+14 and UTC.

2. **It counted every period in business days.** Only one of the 51 rules said "working days". Article 12 of
   Federal Decree-Law No. 42 of 2022 makes calendar counting the onshore default, and the drafter is
   disciplined about it: `أيام عمل` where working days are meant (Arts. 46, 48, 209), `يومًا` where they are
   not (Arts. 161, 172, 178). A 30-day appeal window was being computed as roughly six weeks. The unit is
   now a per-rule field, not a global assumption.

3. **The weekend was Friday–Saturday** — the pre-2022 UAE weekend, applied to all six jurisdictions
   including the free zones. Sunday was counted as a working day.

4. **`daysRemaining` crossed zero at 04:00 Gulf time on the due date**, so the page printed "OVERDUE" for the
   whole working day the filing was actually due. It now compares two calendar days.

Three jurisdictional refinements are modelled because they change the answer:

- **Short periods in the free zones.** RDC 2.13/2.14 (and the ADGM equivalent): a period of 5 days or less
  excludes non-business days; 6 days or more counts every day. `shortPeriodWorkingDaysMax`.
- **Fixed-length months onshore.** Art. 12(5) makes a month 30 days and a year 365, not the equivalent day of
  the later calendar month. The two diverge by up to three days. `fixedLengthMonths`.
- **Roll-forward.** A deadline landing on a non-working day moves to the next working day, and the raw date
  is kept so the UI can show what moved and why.

The engine never returns a bare date. It returns **caveats**: that an hours-based limit runs from the moment
of the event rather than midnight, that the period crossed a year with no published holiday list, that the
date was rolled forward. Those are rendered, and the holiday one is persisted with the calculation, because
a stored result that forgot it was uncertain would present as more certain than it was.

Regression checks: `npx tsx src/lib/court-rules.check.mts` (20 assertions, no test framework required).

### Add to Case

A `case_deadlines` row is only real if something renders it. Nothing did — the table had zero readers in the
whole app, which is precisely why §9 wrote its deadlines to `tasks` instead. So this feature adds the
**Deadlines tab** on `/cases/[id]`, and `00031` makes `case_id` and `due_date` required, so a caseless
(invisible) deadline is not storable.

Double-submission is handled in the database, not by an in-flight flag: a partial unique index on
`(tenant_id, case_id, source_feature, source_key)` where `source_key` is `<ruleKey>@<eventDate>`. The same
rule computed from the same event date onto the same case is the same obligation however many times it is
submitted; a different event date is a different obligation. A `23505` is reported to the user as success,
because from their point of view the deadline they asked for is on the case.

The key is deliberately **not** built from the rule's title — the title is bilingual, so keying on it would
make the same obligation added from `/en` and from `/ar` two different rows. That is the §9 cross-language
identity trap, in a feature with no model call anywhere near it.

## AI tools used

Claude Code (Opus 5) for the implementation, and a nine-agent research workflow for the legal verification
pass — six agents (one per jurisdiction) reading primary sources, plus three on the working week, the public
holiday calendar and the statutory computation-of-time rules. The Ministry of Justice legislation portal
refused connections, so the official Arabic PDFs were pulled from the MOJ asset store directly; they are page
scans with no text layer, so the articles were read off the decoded page images. Every `primary` verdict in
the catalogue rests on the statutory text read directly.

**The Arabic rule text in the catalogue was written for this codebase**, not lifted from an official Arabic
gazette, and needs a native review before the feature is demoed to a firm.

### ⚠️ Open item: the text vintage

Most onshore entries cite Federal Decree-Law No. 42 of 2022, and those articles were read from the **2023
edition**. That law has since been amended by **Federal Decree-Law No. 22 of 2025, in force 1 January 2026**,
and nobody has read the amending text — the official portals were unreachable throughout
(`uaelegislation.gov.ae` 403s behind Cloudflare, `elaws.moj.gov.ae` refuses connections).

Three independent law-firm commentaries agree 22/2025 amended Arts. 32, 164, 175 and 176, none of which this
corpus cites, so the expected impact is nil. But "no commentary mentions it" is weaker evidence than reading
the amending text, and the articles at stake are the load-bearing ones — **5, 8, 9, 10, 12, 46, 48, 101, 102,
153, 161, 172, 178, 209, 233** — with Art. 12 the most important of all, since every date this product
computes derives from it.

This is the same failure the corpus was rebuilt to fix, one generation later. The mock cited Law 11/1992,
repealed by 42/2022. If 42/2022 has itself moved and we are reading the prior edition, a rule ships a stale
number **while carrying a "read against the instrument's own text" badge** — confidently wrong, which is
worse than visibly uncertain, and the reason the verification field exists at all.

**To close it:** read Decree-Law 22/2025's list of amended articles (LexisMiddleEast, the Official Gazette,
or a UAE-qualified lawyer) and confirm none of the fifteen above appears. One lookup, not a research task.

## Data flow / privacy

No AI call, no external processing, no PII leaves the browser. The rule corpus is static application code;
the only data written is the firm's own rules, its calculation history, and the deadlines it attaches to its
own cases — all tenant-scoped by RLS.

The one user-supplied value that becomes active content is `court_rules.source_url`, which renders as a
clickable link. It is constrained to `^https?://` by a CHECK constraint **and** validated in the page:
`javascript:` in an `href` executes in the reader's session, and this is a page that lists rows one colleague
wrote for another to read.

## Migrations

`00031_court_rules.sql` — apply after `00030`.

- Explicit grants on `court_rules` and `case_deadlines` (both still ran on Supabase's bootstrap privileges).
- `court_rules`: `period_days` **renamed** to `period_value`, plus `period_unit`, `title_ar`,
  `description_ar`, `category`, `jurisdiction`, and CHECKs closing each to its valid set.
- `case_deadlines`: `case_id` and `due_date` required, `status` closed to a valid set, length limits, and
  `source_feature`/`source_key` with the partial unique index behind Add-to-case.
- `court_rule_calcs`: the calculation history, with RLS, the tenant-stamp trigger, and a snapshot of the rule
  so a deleted rule does not erase the record that it was used.
- Two statement-level caps (`AFTER INSERT … REFERENCING NEW TABLE`, so a bulk insert cannot slip past them).
- `prune_court_rule_calcs()` — service-role only, scheduled daily in `scheduled/crons.sql`.
- `court_rules_migrations_ok()` for `/api/health`.

Until it is applied the feature still works: the corpus, the search and the calculator are all in code. The
firm's own rules read as empty behind an amber banner, history is not saved, and Add-to-case fails on the
missing columns.

`00032_calc_identity_is_insert_only.sql` — **must be applied with `00031`.** It replaces `00031`'s
`court_rule_calcs_rule_identified` CHECK with a `BEFORE INSERT` trigger. Without it, deleting a firm rule
that has ever been used in a calculation is refused by the database (`23514`), because the FK's
`ON DELETE SET NULL` trips a constraint meant only for inserts.

## Product-readiness decisions

**Decisions, not omissions:**

- **The rules are read-only for everyone; only firm-added rules are editable.** A firm cannot "correct" a
  built-in rule in the UI. Letting it do so would fork the verified corpus per tenant with no provenance, and
  the honest path — adding the firm's own rule alongside — already exists.
- **`is_official` is never settable from the UI.** A firm marking its own note as official would launder an
  unverified rule into one the product vouches for.
- **The search is scoped to the selected jurisdiction**, because the tabs are the primary navigation. To stop
  that becoming the §5 "no match, no caveat" defect, a search with no hits in the current tab reports how
  many it found in the others.
- **No court-vacation calendar.** UAE onshore courts have a judicial recess; whether and how it tolls
  procedural periods is a question for a lawyer, not an inference. The methodology panel states what the
  engine does account for, so the omission is visible rather than implied.

**Known limitations, stated on screen:**

- Public holidays are configured for a fixed set of years. A computation crossing an uncontained year raises
  a caveat rather than silently skipping no holidays — which is exactly what the mock did for every date
  after 2026.
- Lunar holidays are confirmed by moon sighting, so a future year's Islamic dates are an estimate.
- An hours-based limit runs from the moment of the event; the form collects a date, so the result is rounded
  up to whole days and says so.

### The public-holiday list was wrong too

Separately from the rules, the mock's 13-date holiday list was checked against what the UAE actually
announced. **Six of the thirteen dates are not holidays, and six real holiday days are missing** — and the
errors run in both directions, so deadlines came out wrong either way:

- Treated as holidays but ordinary working days: 30 May, 26–27 Jun, 7 Jul, 17 Sep, 1 Dec.
- Real holidays counted as working days: 19 Mar (30 Ramadan), 25–28 May (Arafah + Eid Al Adha), 15 Jun
  (Hijri New Year).

A working-day deadline computed across late May 2026 was wrong by up to three days. `1 December` appears to
come from confusing **Commemoration Day** — a day of remembrance, not a public holiday — with Eid Al Etihad.

The list now holds the **public/federal sector** calendar, because that is the one the courts keep: in 2026
the public sector's Eid Al Adha began a day earlier than the private sector's. Two honesty mechanisms sit on
top of it: `HOLIDAY_YEARS_COVERED` (a period touching an unlisted year raises a caveat instead of silently
skipping nothing) and `HOLIDAY_PENDING_WINDOWS` (a covered year can still contain an unannounced holiday —
the Prophet's Birthday 1448 was still unannounced when this was compiled, so a period crossing late August
2026 carries the same caveat).

**This table needs a human once a year.** Islamic holidays are fixed by moon sighting weeks ahead, and
Cabinet Resolution No. 27 of 2024 lets the Cabinet *move* a public holiday to the start or end of the working
week — only the Eid holidays are non-transferable, so even the fixed-date entries can shift.

## What the live click-through found

Run against the live database on `/en` and `/ar`, with `00031` **not yet applied** — which is the state a
reviewer sees first, and worth testing in its own right.

Confirmed working:

- Stat cards derived, tab counts correct per jurisdiction (15 / 7 / 8 / 6 / 4 / 6 = 46). The mock rendered
  Dubai's rules under all six tabs.
- The corrected values render: cassation "30 days" with no stale "60" anywhere, the defence memorandum at
  "10 working days", and no surviving reference to the repealed Law 11/1992.
- Calculator: `2026-08-05` + 30 calendar days → **Sep 4, 2026**, "29 days remaining" — positive, with the
  holiday caveat, the disclaimer, and an honest "could not be saved to your history" notice because
  `court_rule_calcs` does not exist yet. The result is still shown; a failed save does not swallow it.
- `/ar`: `html[dir=rtl]`, fully translated, no raw i18n keys, and the same date (`4 سبتمبر 2026`) — the
  cross-locale check that matters. `contentDir` lays the English secondary line out LTR inside the RTL page.
- The migration banner appears and the feature keeps working, which is the designed degradation.

**One defect found and fixed:** the "Your firm's rules" card rendered **`0`** when the read had *degraded*
(migration absent). That asserts the firm has no rules when the truth is that we could not see them — the
same class as §5's fabricated zero. It now renders `—`, and the combined "Total rules" card was replaced by
"Official rules" (a count that is knowable from code and can never be missing an addend).

### After `00031` was applied

Re-run over the paths that had been degraded. `/api/health` reported `migrationsComplete: true` with both
`court_rules_00031` and `court_rules_behaviour_00031` green — the behavioural probe confirming the caps, the
CHECKs, the duplicate index, the rename and the grant lockdown all actually took.

Confirmed: the migration banner is gone; a `javascript:` source URL is refused; firm rule create survives
reload; the calculation persists (`1 Sep 2026` + 12 working days → **17 Sep 2026**, correctly skipping two
weekends) and survives reload; Add-to-case wrote the row; and the deadline renders on the case's Deadlines
tab in **both** locales with its citation and urgency badge.

The duplicate guard was checked at the database, not just the UI: submitting the same rule, event date and
case twice left **exactly one** `case_deadlines` row, with `source_key = <ruleId>@2026-09-01`. `is_official`
came back `false` on the firm-created rule, as it must.

**Two defects the click-through found, both fixed:**

1. **No way to remove a deadline from a case.** "Add to case" had no counterpart — the Deadlines tab was
   read-only, so a deadline attached with the wrong event date could never be taken off a live matter
   through the product. A create with no delete is a dead end. The tab now has a delete affordance behind a
   confirm, verified by using it to clean up the test rows.

2. **A firm rule that had ever been used in a calculation could not be deleted** — `23514`, refused by the
   database. `court_rule_calcs.rule_id` is `ON DELETE SET NULL` by design (the snapshot is what preserves
   history), but `00031`'s CHECK required `rule_id OR builtin_rule_key`, and a firm rule has no builtin key.
   So the FK nulling out violated the CHECK and Postgres refused the parent delete.

   This is the §5 canon from the other direction. That lesson was *enumerate every path that can reach the
   state and enforce where they cross*; the symmetric failure is enforcing at a point that catches a path you
   did not intend — here, the referential action the schema performs on your behalf. **Ask of any CHECK: is
   this true of every ROW, or only of every INSERT?** Only the first belongs in a CHECK. Fixed in `00032` by
   dropping the constraint and enforcing the same rule with a `BEFORE INSERT` trigger.

   Neither was visible to review, the type-checker, or the DB verification scripts — all of which passed
   first. Both needed someone to click Delete.

**Deliberately not added:** there is no delete for a single calculation-history entry. History is a record of
what was computed rather than live state, it carries no PII beyond a rule title and two dates, and
`prune_court_rule_calcs` trims it on a schedule. That is a decision, not an omission.
