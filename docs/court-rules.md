# §3 — Court Rules

## What

`/court-rules` is the firm's UAE procedural reference and its deadline calculator. It ships a verified
corpus of 150 rules across **seven** court systems (Dubai onshore, Abu Dhabi, DIFC, ADGM, Sharjah, Ras Al
Khaimah, Federal), searchable in English and Arabic, each with its citation and — where one could be
verified — a link to the official source. Selecting a rule with a time limit and entering the triggering event date computes the
deadline, records it in the firm's history, and can attach it to a real case as a `case_deadlines` row that
appears on a new **Deadlines** tab on `/cases/[id]`.

A firm can also add, edit and delete its own rules alongside the built-in corpus.

## Coverage — the ninth readiness dimension

> This section is the record of a pass run on 11 August 2026, **after** §3 had already shipped and passed
> everything else. It is the reason the corpus is 150 rules and not 46.

Every other review this feature had asks whether what was built is RIGHT. None of them asks whether it is
ALL OF IT. §3 shipped six `jurisdiction` values and cleared two code reviews, a whole-branch security
review, an eight-dimension readiness pass, a ten-agent audit of all 46 rules against primary sources, 79
engine assertions and a 24/24 bilingual click-through.

**Not one of those gates could have gone red**, because every one is written *against* the set: the check
script iterates `JURISDICTIONS`, the parity gate confirms both locales carry a label for each member,
`Record<Jurisdiction, CourtCalendar>` refuses to compile only for a value someone has already added, and the
`00031` CHECK enforced exactly the six it was given. **An audit that walks the list cannot find what is not
on the list.** Verify the members; then, separately, challenge the membership. Budget them as two jobs.

### What the pass found

| | Was | Is |
|---|---|---|
| Court systems | 6 | 7 — Ras Al Khaimah has run its own courts since 1971 and its own Court of Tamyeez since 2006 |
| ADGM response periods | 1 (28 days) | 6 — `r. 44(1)` disapplies rule 44 to three Divisions and `44(2)` excludes the Fast Track |
| DIFC acknowledgment periods | 1 (14 days) | 4 — probate is 28 (`RDC 55.4(2)`), and `55.4(3)` carries that to the defence |
| DIFC appeal deadline | none at all | 21 days (`RDC 44.10`), plus the SCT's 14 (`RDC 53.107`) |
| Abu Dhabi / Sharjah cassation | fell through to the Federal Supreme Court | their own Courts of Cassation |
| Dubai rental appeal | 30 days (the general CPL rule) | 15 days (`Decree 26/2013 Art. 18(a)`) |
| Subject matter | no axis at all | `civil_commercial` / `personal_status` / `rental` / `other` |

The four in the middle were **wrong answers being given confidently today**, and every one erred in the same
direction — overstating the time available, which is the direction that loses a client's right.

### The membership rule is external, and citable

The set is not a product decision. Article Two(2) of the decree issuing Federal Decree-Law No. 42 of 2022
turns on whether an emirate "has not transferred its local judiciary to the federal judiciary", and Article
Four addresses "the heads of the local judicial authorities". Abu Dhabi, Dubai and Ras Al Khaimah have local
judiciaries; Sharjah acquired one on 1 June 2025. **Ajman, Umm Al Quwain and Fujairah have none — the
federal courts ARE their courts**, which is why they need a label rather than a bucket, and why the
`federal` tab now names all three.

### Two axes below the forum

`Jurisdiction` answers *which court*. Nothing answered *which division of it* or *what kind of matter*, and
a single-axis model of a multi-axis domain does not fail loudly — it pins every other axis to one implicit
value. `RuleCategory` (`filing | procedural | service`) even reads like a subject tag while actually being a
lifecycle tag, so "this corpus is civil-only" was true, unstatable and untestable at once.

- **`track`** — the division. Also written into `titleEn`/`titleAr`, which is not redundant: a badge lives on
  a screen, and `case_deadlines.title` outlives every screen that made it.
- **`subject`** — the matter type. Ships **before** the rows that need it, per the canon; adding
  personal-status rules to a corpus with no subject field puts a custody deadline and a commercial one in
  one undifferentiated list.

### The cross-feature contradiction

§7 classifies a case into the seeded `case_type` codes, two of which are **`criminal` and `family`**. §3's
original corpus had zero rules for either and said nothing about it — so the product could confidently tell
a lawyer "this is a family matter" and then hand them a deadline calculator with nothing for family matters.
Neither feature is wrong alone, and no per-feature review of either could have surfaced it. **Diff every
enum against every other enum describing the same domain.** The mapping between the two is written into the
`Subject` type so the remaining gaps stay legible.

### Half of "personal status" is not a deadline

Arts. 72, 76(1), 77, 79(1), 151(2), 187(2) and 69(3) of FDL 41/2024 read *"لا تزيد على"* — **not exceeding**.
They cap a period the **court** sets; they do not start one. There is no triggering event to count from, so
"30 days from X" is not a shorter way of saying it, it is a different and false claim — and it would render
with a countdown badge and an Add-to-case button. A numbers-only build ships every one of these wrong.

Hence `notComputable`, a field rather than a note, because a field is something the next person adding a
rule has to answer. Seven provisions ship computable; the ceilings, the lunar composite (Art. 86(1), *four
months and ten days in lunar months*), the annual quota (Art. 116) and the backward-counting look-backs ship
as cited, searchable cards that say why they are not computed.

### The defect was silence, not narrowness

Covering civil procedure only is a legitimate scope. Covering it without saying so is a trap, because a
closed picker makes *"we don't cover this"* indistinguishable from *"this doesn't apply to you"*. The scope
line renders under the tab strip — against the control that asks the question, not beside the provenance
note in the header, which is about where the *words* came from rather than which *questions* have answers.

### What is still not covered, and why

- **Criminal, military, State Security, juvenile** — instrument numbers circulate in search results; not one
  was fetchable from an official source. Writing them down is precisely what produced the mock's five
  fictitious ADJD instruments.
- **Family guidance / mandatory pre-litigation clock** — no duration exists anywhere in FDL 41/2024's 95
  pages. `u.ae` calls the stage mandatory while Art. 8 reads discretionary. Highest fabrication risk on the
  axis; ship no number.
- **Tax (FTA → TDRC → court)** — a whole statute counted in *business days*, a unit no federal rule here
  uses, plus two jurisdictional preconditions a numbers-only build would state backwards.
- **Non-Muslim civil personal status (FDL 41/2022)** — Article Four of 41/2024 expressly replaces **only**
  Federal Law 28/2005, and 41/2022 was still listed Active in a February 2026 capture, so they appear to
  coexist. Its status *today* is unconfirmed.
- **An RDSC reconsideration deadline** — the decree creates none (zero hits for النقض, التماس, إعادة النظر in
  the full Arabic text), but the Centre's own live FAQ advertises a 30-day route. FAQ-sourced, so it awaits
  its own pass. *Deleting a real deadline because a decree is silent is the same class of error as inventing
  one.*

### Sourcing discipline, and three official sources that failed it

A claim without a fetchable official source does not ship. **Official domain is necessary, not sufficient** —
proven three times in this pass:

- **`u.ae`**, an official federal portal last updated 30 December 2024 and the `sourceUrl` of five entries in
  this corpus, still publishes the **repealed 60-day** cassation period. Art. 178 halved it to 30 in 2023.
- **`courts.rak.ae`** serves a PDF of the *repealed* Federal Law 11/1992, showing sixty days at Art. 176.
- **ADJD's own English PDF** header reads "Amended by Law No. 15 of **2012**" where its body says 2021.

FDL 41/2024 is marked `secondary` throughout, and not because the reading is shaky: `uaelegislation.gov.ae`
returns 403 domain-wide, so it was read through `web.archive.org` captures **of the official URLs**. The
words are the instrument's own; the chain of custody is not.

### Where the follow-up brief was itself wrong

The brief that commissioned this work was confident and wrong in five places, each caught only because it
flagged the item as single-source and demanded a re-read:

1. **`r. 35(3)` was correct all along.** Rule 35 is headed "Answering a claim", the 28-day text sits at
   paragraph (3), and limb (c) names the defence. `r. 37(2)` was the wrong cite — but as a *category error*
   (it is the acknowledgment-of-service period), not a numbering slip.
2. **`r. 205(6)`'s 14 days goes to the Commercial and Civil Division**, not the Court of Appeal, and
   `r. 205(3)` bars any onward appeal. Right number, wrong forum.
3. **Sharjah's decree numbers exist** — Emiri Decrees 70, 71 and 72 of 2024, dated **23** October, not 31.
4. **RAK's premise** — courts founded 1971 and Cassation 2006, not "independent since 2002"; and the
   instrument numbers *are* on an official page.
5. **The Abu Dhabi family rule is not in Law 14/2021**, which contains no litigation deadline at all. It is
   in Chairman's Decision 8/2022, Art. 14(4).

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
of the event rather than midnight and so had to be rounded to a day, that a short period in a free zone was
counted in working days rather than calendar days, that the period crossed a year with no published holiday
list, that the date was rolled forward, that the deadline lands on a court half-day. Those are rendered, and
the holiday one is persisted with the calculation, because a stored result that forgot it was uncertain
would present as more certain than it was.

Regression checks: `npx tsx src/lib/court-rules.check.mts` (79 assertions, no test framework required).
The count grew from 59 during the product-readiness pass: the script now also asserts that a calculation read
back out of history carries the same qualifications the calculator gave it, and that the corpus verification
date is a working mechanism rather than a decoration.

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

## The instrument currency audit

A second research pass (6 Aug 2026, ten agents) asked a different question of the corpus: not "is this
citation right?" but **"is this instrument still in force, and can an official source for it actually be
fetched?"** — under a hard rule that anything unsourceable is removed from the product.

**Nothing had to be removed.** Every one of the 46 rules now carries a source that was genuinely fetched:

| | before the audit | after |
|---|---|---|
| `primary` | 35 | 35 |
| `secondary` | 7 | 11 |
| `unverified` | 4 | **0** |
| no source URL at all | 1 | **0** |

43 of 46 point at an official government or court domain (`moj.gov.ae`, `u.ae`, `difccourts.ae`,
`assets.adgm.com`, `dlp.dubai.gov.ae`, `moet.gov.ae`). The remaining three rest on a major law firm or an
academic constitutional archive and are labelled `secondary` accordingly.

### The text-vintage question is closed

**Federal Decree-Law No. 22 of 2025** replaces the texts of **Arts. 32, 164, 175 and 176** of the Civil
Procedure Law. **None** of the fifteen articles this corpus relies on is among them, and **Art. 12** — the
one every computed date derives from — was separately confirmed intact against its current official text.

One residual, stated rather than buried: the amended-article list came from a commercial legal database and
the official announcement, not from the gazette text itself, because no official source for 22/2025 was
fetchable. The announcement also mentions a change about courts engaging experts to prepare or review expert
reports, which does not obviously map to those four articles — so `dubai/d4`, the expert-report rule, is the
first thing to re-check if anyone gets paid database access.

Separately, **Federal Decree-Law No. 32 of 2021** (Commercial Companies) turns out to have been amended by
**Decree-Law No. 20 of 2025** — which the corpus did not know about. It replaces fifteen articles and inserts
Art. 15 bis. Art. 13, the one `dubai/d18` cites, is untouched; the citation now says "as amended" regardless.

### What the audit changed

- **`federal/fe4` (foreign documents)** — the biggest rewrite. It previously asserted a four-step consular
  legalisation chain with **no statutory citation at all**. There *is* a real hook — **Art. 52 of the
  Evidence Law** — but it says something narrower: the court **may admit** a foreign document in evidence if
  certified by the competent authorities in the issuing country *and* in the UAE, and it never uses the words
  legalisation, attestation, consular, diplomatic or embassy (a grep over the full gazette text returned zero
  hits for any of them). The rule now states the admissibility condition it can support and drops the chain
  it could not. Its Hague Apostille claim is the **best-sourced fact in the corpus**: verified against the
  depositary's own status table, current to 30 June 2026, with the UAE absent from the table entirely — not
  present with a future-dated entry, which is how a pending accession would appear. That page is live, so it
  needs a quarterly recheck; an accession would invert the advice overnight.
- **`federal/fe2`** — the article that was "not independently verified" is **Art. 31** of Decree-Law 33/2022,
  and referral is free of charge. Marked `secondary` because the article text was only reachable through a
  text-extraction relay.
- **`dubai/d9` (notary)** — gained a real Ministry of Justice source. Two claims were *removed* for lack of
  one: the reference to Cabinet Decision No. 16 of 2024 (its only reachable source was a commercial database
  whose own effective-date field is an unfilled placeholder) and the assertion that it replaced Federal Law
  No. 4 of 2013 (the repeal article sits in an image-only scan and was never read).
- **`abudhabi/a5`** — both instruments confirmed in force from official sources; upgraded from `unverified`.
- **`federal/fe5`** — *downgraded* from `primary` to `secondary`. Art. 99's nine clauses check out across
  four independent renderings, but the only text fetchable **directly** is an academic archive; the official
  Cabinet text 403s. The clause numbering mattered: some translations split clause 2, which would shift every
  later number by one.

### A structural finding worth recording

**There is no official English text of the federal instruments.** The Ministry of Justice publishes Arabic
only, and its gazette PDFs are image-only scans — one was downloaded and confirmed to contain 88 JPEG streams,
zero embedded fonts, and a text layer that extracts nothing but page numbers. So every English rule statement
in this product is an unofficial rendering, and the Arabic beside it was written for this codebase rather than
lifted from the gazette. That is now stated at the top of the catalogue. It also means **no automated
citation-checking can be built against the official sources** — a human or a paid database is required.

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

`00033_court_rules_review_fixes.sql` — the database half of the code review: `court_rule_calcs` made
append-only for a user session, the history cap turned from a rejection into a self-trimming ring buffer, the
missing per-case cap on `case_deadlines`, and an index rebuilt for the predicate the feature actually sends.

`00036` / `00037` / `00038` — the database half of the product-readiness review, and all three are
**additive**: provenance columns on `case_deadlines`, the `court_rule_suppressions` table, and the
`audit_log` lockdown plus `case_deadlines.updated_by`. Every read against them tolerates their absence
(`42703` / `42P01` / `PGRST205`), so a database that has not caught up degrades rather than breaking — which
is what answers the objection, recorded under "Deliberately not fixed" below, that a column-adding migration
on `case_deadlines` would break the Deadlines tab outright. Apply order and per-file verification are in
`supabase/RUNBOOK.md`.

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
- **A pre-`00044` deadline row is REPAIRABLE but not repaired, and no backfill will be written.** Before
  `00044` a `case_deadlines` row carried one language — whichever locale pressed "Add to case". The attach
  handler now repairs such a row when somebody re-attaches that rule at that event date, and only where the
  Arabic it composes byte-equals what is stored. A row nobody touches again keeps its original language
  indefinitely, and a copy edit to any caveat string since it was written takes it out of repair range.
  *Under-repair, never a rewrite on a guess:* a blind backfill would have to decide what an existing string
  means, and the one thing worse than a row in the wrong language is a row confidently rewritten into the
  wrong words. `deadlineTitleIsFallback` makes the residue visible on `/ar` instead (see below).
- **`criminal` is a declared subject that no built-in carries** (`00045`). §7 sorts a case into eight
  practice areas including `criminal` while this corpus has no criminal rules — so the product could say
  "this is a criminal matter" and hand over a calculator with nothing in it. The value exists so the filter
  can be *asked* the question and a firm can file its own criminal rule under a name that means something.
  Selecting it and reading "No rules in this court system are filed under Criminal" is the disclosure
  working. **Labour, tax, administrative, juvenile and military stay under `other`**: all are named as
  excluded in `scopeNote`, and five permanently-empty filter options would cost the control its legibility.
  Revisit if a firm asks for one.

**The cross-feature disclosure (`courtRuleCoverageForCaseType`).** `scopeNote` sits on `/court-rules`, which
is not where a lawyer reads a criminal classification. §7's result now carries the same statement for its own
practice area, driven by a **count over the catalogue** rather than a list of empty areas kept in the UI — so
the day criminal rules are added, the warning stops rendering on its own. `CASE_TYPE_SUBJECT` is exhaustive
over `CaseTypeCode` by `satisfies`, so a ninth practice area fails the build rather than defaulting to
"covered". `real_estate` reports **partial**, not full: `rental` is Dubai landlord-and-tenant procedure,
which is a slice of real-estate practice rather than the whole of it.

**A one-language rule now says so.** `00031`'s CHECK requires text in one language only, and that is right —
baking the fallback into storage is what let a superseded English string be rewritten from the Arabic box.
But the *render*-time fallback was silent, so an `/ar` reader met an English procedural statement with
nothing to say whether the firm never wrote Arabic or something had failed. `ruleTitleIsFallback` captions
it on the rule card and `deadlineTitleIsFallback` on the case Deadlines tab. **The caption is possible in one
direction only**: on `/ar` the row either has `title_ar` or it does not, whereas on `/en` a pre-`00044` row
holds whatever language its attacher used with no column recording which — and detecting *that* would mean
guessing a stored string's language, which is what `BidiText`'s script-majority heuristic is for and exactly
what must not drive a factual caption.

**Known limitations, stated on screen:**

- Public holidays are configured for a fixed set of years. A computation crossing an uncontained year raises
  a caveat rather than silently skipping no holidays — which is exactly what the mock did for every date
  after 2026.
- Lunar holidays are confirmed by moon sighting, so a future year's Islamic dates are an estimate.
- An hours-based limit runs from the moment of the event; the form collects only a date, so for any limit
  that is not a whole multiple of 24 the true expiry falls on one of two days. The result is rounded **down**
  to the earlier of them and says so. That is the safe direction: the date shown is the earliest the limit
  can expire, so filing by it is always in time, whereas rounding up would show a date the limit may already
  have passed.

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
what was computed rather than live state, it carries no PII beyond a rule title and two dates, and it is
bounded whether or not anyone ever operates it — see below for what that bound actually is.

---

## Code review

A multi-agent review of the branch produced **39 distinct findings** after deduplication (4 high, 11 medium,
14 low, 10 cleanup). All of Bucket A and most of Bucket B are fixed on this branch; the two deliberate
deferrals are recorded at the bottom of this section.

The review's own summary named the pattern behind three of the four high findings, and it is the thing worth
remembering from this feature:

> **A rule's identity survives an edit of its content.**

`rule.key` is the row UUID for a firm rule and a stable catalogue literal for a built-in one, so nothing
about the key changes when a period, a jurisdiction or the rule's text is corrected. Three separate surfaces
were built on the assumption that it would:

- the calculator readout kept a date computed from the OLD period, under a badge showing the new one;
- the deadline `source_key` collided on re-attach, so the corrected date never reached the case — and the
  duplicate branch **announced success** while it happened;
- the history snapshot recorded the title as of the moment it ran, which is correct, but the page treated
  that as though it were still the rule.

Any fix that only patched the calculator would have left the stored deadline wrong. The rule to carry
forward is the §5 canon in a new costume: **one identity, derived from the content that makes the answer.**

### The four highest

1. **`court-rules.ts` — an hours-based period rounded UP.** `Math.ceil(value / 24)` returns a date LATER
   than the true limit for any value that is not a whole multiple of 24: a 6-hour limit on the 5th was shown
   as due the 6th, when it expired on the 5th for any event before 18:00. The comment above it claimed the
   rounding "never shows a later date than the true limit", which is the opposite of what it did. Now rounds
   **down** — showing a date before the real limit costs an early filing, showing one after costs the
   filing. The only test used 48 hours, a multiple of 24, which is exactly where the two directions agree.
2. **Re-applying `00031` resurrected the bug `00032` exists to kill.** Its `IF NOT EXISTS` guard tests for
   ABSENCE, and 00032 makes the constraint absent — so a re-run put it straight back, while the same file's
   `CREATE OR REPLACE court_rules_migrations_ok()` simultaneously replaced the probe that would have
   reported it. `/api/health` stayed green while firm-rule deletion was broken. The constraint block is gone
   from 00031, and the probe now has exactly one owner: `00033`, the last file in the chain.
3. **An Arabic-only rule corrupted its English column.** `title: titleEn || titleAr` stored the Arabic text
   in both columns; the read-back mapped `titleEn: r.title`, so Edit pre-filled the English box with Arabic
   and correcting only the Arabic left the superseded text in `title` — which is what `/en` renders and what
   history snapshots. `title` now holds English or nothing, and the fallback happens at render time.
4. **The calculator kept a stale result under a new period badge.** `onSaved` now discards the result when
   the edited rule is the selected one, rather than recomputing it: the lawyer asked for a date from the old
   rule, and silently swapping in a different one under the same readout is the same failure again.

### Deliberately not fixed

- **`case_deadlines` has no `title_ar`.** The stored deadline title is a single-language snapshot, so a
  deadline attached from `/ar` shows Arabic on `/en` and vice versa (the *direction* is now correct either
  way — see `BidiText` — but the language is the adder's). Fixing it properly means a column-adding
  migration, and the reason given here at the time was that an un-applied column-adding migration breaks the
  tab outright rather than degrading it. **`00036` has since disproved that half of the argument**: it adds
  three columns to this very table and the tab falls back to the legacy column list on `42703`, so a lagging
  database renders exactly as it did before. What remains is the smaller reason — the sibling
  `court_rule_calcs` already carries both `rule_title` and `rule_title_ar`, so the pattern is there, and this
  is now a straightforward piece of work waiting for someone to judge it worth a migration rather than a
  decision resting on a risk that turned out not to exist.
- **A calculation-history entry still cannot be deleted from the page.** Unchanged from the original
  decision recorded above: history is a record of what was computed rather than live state, and it carries no
  PII beyond a rule title and two dates. The one thing that argues the other way is that each row renders an
  urgency badge, which makes a log line read a little like a live obligation.

  **The bound in force is `00033`'s ring buffer, not the cron.** An earlier revision of this paragraph
  justified the missing delete by saying `prune_court_rule_calcs` "trims it on a schedule", which was a
  claim about an operator step nobody has performed: the job exists in `supabase/scheduled/crons.sql`, that
  file is run by hand after a deploy, and this feature has never been deployed. Citing it was the same class
  of mistake as a stat card reading `0` for a value that could not be read — an assurance sourced from
  something that is not actually running. What genuinely bounds the table is `00033 B`, which turned the
  5000-row per-tenant cap from a rejection into a **self-trimming ring buffer**: the oldest rows past 5000
  are deleted by the trigger on the write that would have exceeded the cap, inside the database, with no
  schedule and no operator involved. `prune_court_rule_calcs(INTERVAL)` is a **post-deploy addition** on top
  of that — it trims by AGE rather than by count, which is a retention policy, not a size guarantee. The
  right dependency direction, and it is why the cron's absence costs nothing today.

  The honest cost of the ring buffer is recorded rather than hidden: it destroys the oldest rows silently.
  Nothing in the panel says a row was trimmed, and nothing records a high-water mark, so a firm past 5000
  calculations cannot tell a history that was never written from one that was rotated out. Surfacing that is
  in the backlog; it is not a correctness problem for any deadline of record, because the deadline of record
  lives on the case, not in this log.

---

## The product-readiness review

(Distinct from "Product-readiness decisions" above, which records what §3 chose not to build in the first
place. This section records what a review of the finished feature found, and what was done about it.)

A product-readiness review ran the branch across **eight dimensions** — correctness, trust and disclosure,
lifecycle, permissions, degraded states, operability, accessibility and bilingual behaviour. It raised **54
candidates** and carried **16** through verification, merged into ranked clusters plus a table of smaller
items. This section records what that produced, because the expensive part of a review is not finding the
problems, it is the arguing about which ones are worth fixing — and that argument should be had once.

Its verdict is the frame worth keeping:

> No finding shows the built-in corpus producing a wrong date. Every high-impact item is about the
> *firm-authored* surface, the *durable* record, or *disclosure*.

The single sentence that organises most of them: **everything the product knows about how trustworthy a date
is stopped at `/court-rules` and did not reach the case record where the date actually lives.** The Deadlines
tab rendered a partner's `primary`-verified federal article and a trainee's typed note as the same grey line.

### What shipped

- **Concurrency on the shared firm-rule table.** The firm's rules are the one surface a firm edits, and the
  reason it edits them is that a rule was wrong — so a correction was the flow the product handled worst.
  Two failure modes, one root: a tab that never re-read could attach a superseded period to a live matter,
  and an Edit that touched only the citation wrote back every field from a mount-time snapshot, silently
  reverting a colleague's correction to the *period*. `court_rules.updated_at` has existed since `00002` and
  was simply never selected; it now is, the update carries it as a precondition, and a `PGRST116` is
  **re-read by id** rather than guessed at, because "a colleague changed this" and "a colleague deleted this"
  need different sentences and only the re-read can tell them apart. Before the durable write the rule is
  revalidated, and the two paths are deliberately asymmetric: `Add to case` **refuses** on a rule it cannot
  confirm, the calculator computes anyway and says it could not confirm. Hard-failing a calculation on a
  flaky network trades a rare race for routine blocked work; a `case_deadlines` row is exactly where an
  unverified assumption must not be made.
- **Provenance reaches the durable row.** `RuleProvenance` — the citation, the source link and the
  verification note — was extracted from `RuleCard` and rendered at the surfaces that commit: the attach
  dialog first, then the calculator readout. `00036` puts `source_origin`, `source_url` and
  `source_verification` on `case_deadlines`, written at **both** call sites (the insert *and* the `23505`
  repair `update`), and the Deadlines tab carries the disclaimer it never had.
- **A corrected rule no longer leaves silent stale dates.** A back-reference count tells the editor and the
  delete dialog how many live deadlines were computed from the rule about to change, and each affected row
  deep-links back to the calculator with the rule and event date preselected so the existing `23505` repair
  branch performs the write. There is deliberately no second `UPDATE` path to `case_deadlines`.
- **A firm can suppress a built-in rule it knows to be wrong** (`00037`). The corpus is code, so a correction
  is a deploy; until one ships, the wrong rule rendered *above* the firm's correction and carried no "Firm
  rule" badge, which made it read as the authoritative of the two. A suppression **requires a reason**,
  because the reason *is* the bug report — one mechanism rather than a suppression plus a "report a problem"
  nobody wires up.
- **A suppression retires a CARD; `expandOnshore` renders one provision as FIVE cards. So the firm declares
  which it means.** The suppress dialog carries an opt-in checkbox, off by default. Unticked writes the
  per-card row (`dubai/ps2`) exactly as before. Ticked writes ONE row keyed on the `provisionId` itself
  (`provision/ps2`), which retires every card stating that provision and which one `DELETE` lifts. No
  migration was needed: the provision key already satisfies `00037`'s `builtin_rule_key` shape CHECK and
  cannot collide with a catalogue key, because `provision` is not a member of `JURISDICTIONS`.
  - **Why one row and not five.** A five-row fan-out is ONE statement: a sibling a colleague had already
    retired aborts it on the unique constraint and the admin loses even the card they opened — and the
    likeliest route to the checkbox is the notice reading "this copy is still active", i.e. exactly that
    state. It would also stamp five immutable copies of one reason on a table whose `UPDATE` is revoked, so
    a sentence written about Dubai would stand permanently as the firm's ground for retiring the provision
    in four other forums. One row means one reason, and symmetric undo for free.
  - **Both keys can be live at once, and that is a real state.** A firm retires `dubai/ps2` for a
    Dubai-specific reason and later concludes the provision is wrong everywhere. The narrower row is the one
    RENDERED — its reason is the one a colleague reading that card needs — but Restore lifts every row
    holding the card down, in one statement, because lifting only the narrower one would leave the card
    muted by the wider one having just announced it was restored. What survives a provision restore is the
    independent retirement of OTHER cards, never this one's.
  - **What a restore actually brings back is counted, not assumed.** The confirm states the number of cards
    the `DELETE` will free — `provisionForumCount + 1` minus the siblings holding their own row — and names
    the copies that stay retired under their own reasons. The `DELETE` carries `.select()`, because PostgREST
    reports identical success for five rows and for none.
  - **A retired rule stays VISIBLE and searchable.** Hiding it would send the next colleague looking for a
    rule they know exists and finding nothing, which is how a firm re-adds the very rule it retired. It
    renders muted, with the reason beside it, and without Calculate or "Add to case".
  - **Deadlines already attached are not touched**, and the dialog says so. A committed deadline is an
    obligation of record, not a live projection of the rule. But a built-in retired while the attach dialog
    was open is refused at the write: that dialog's revalidation was gated on `rowId`, which only a FIRM rule
    carries, so every built-in fell straight through it.

- **Who set this date.** `created_by` was populated on `case_deadlines` from the day it existed and never
  selected. It now renders, on rules and on history rows too, and a toggle or delete against a row a
  colleague already removed reports that rather than announcing a change that was never written. `00038` adds
  `updated_by` with an unconditional `BEFORE UPDATE` stamp and an `AFTER DELETE` trigger writing the removed
  row into `audit_log` — after locking `audit_log` down first, since it had never received a `GRANT` or
  `REVOKE` in `00001`–`00035` and was therefore still on Supabase's bootstrap `GRANT ALL TO authenticated`.
  That ordering is the point: a self-erasable audit trail reads as a trail and is worse than none.
- **The corpus can say when it was last checked.** `CORPUS_VERIFIED_AS_OF` is exported beside the comment
  that states it so the two cannot drift, and `corpusIsStale()` makes it self-escalating — a static date
  nobody re-reads changes nothing, a line that turns amber on its own is what makes an un-redeployed build
  visible. The catalogue's own header claimed the unofficial-English and authored-Arabic facts were
  "surfaced in the UI". They were not. A false comment asserting a disclosure exists is precisely what lets
  the next maintainer believe the problem is solved, so it was corrected in the same pass that made it true.
- **Stored calculations carry all their caveats**, not one of five. See the note below on why four are
  derived and one is stored.
- **An `Add to case` outcome is visible.** Four materially different successful outcomes previously shared
  one visible effect — the dialog disappeared — and the repair that reopens a deadline a colleague had ticked
  off told only their screen reader. Both channels are now fed from the same call site so the sighted and
  screen-reader messages cannot diverge, and the notice does not auto-dismiss: a statement that a filing date
  moved must persist until it is cleared.

### What did not, and why

Three of these are new. They are recorded here at length so nobody re-opens them without new information.

**1. `rolled_forward` stays unsurfaced in the calculation history.** The engine raises five caveats and the
history panel now derives four of them. The fifth is not derivable and is deliberately not shown.
`rolled_forward` compares the raw arithmetic result with the final date, and only the final date is stored —
there is no `raw_due_date` column. Nor can it be guessed backwards: a date landing on a working day tells you
nothing about whether it was rolled there. Omitting a qualification is a real loss, but this is the mildest
of the five, because it describes **how a date was reached, not how certain it is** — the date is correct
either way, and the roll only explains the arithmetic. Inventing it from a heuristic would be worse than
missing it, since a heuristic that is right most of the time still prints a confident claim on a legal
deadline. If it is ever wanted it wants a column, not a guess.

**2. The in-app correction banner does not cover built-in corpus corrections. That is an operator procedure,
not a product feature.** The banner exists because a firm editing its own rule generates a UI event to hang
it on: there is a save, a session, a tenant and a moment. A built-in correction has none of those. The corpus
is application code, so correcting a citation or a period is a **deploy** — it changes every tenant at once,
under no user's session, with no page open. There is nowhere in the product for the banner to fire from, and
the honest options are a migration-time sweep across every tenant (writing rows on everyone's behalf from a
deploy) or a background job diffing the shipped corpus against every stored `source_key` (a scheduled job for
an event that happens a few times a year). Neither is worth building before a firm has reported a corpus
error. So the coverage gap is closed with a written procedure instead — see below — and stated rather than
left for someone to discover the banner is silent exactly when the vendor is the one who was wrong.

**3. Per-row ownership of firm rules is deliberately not added.** The obvious response to "a lawyer cannot
tell a partner's considered entry from a guess" is to record an owner per rule and gate editing on it. It is
the wrong shape here for two reasons. First, it would make `court_rules` **the only entity in the product
with per-row ownership** while a case delete — which cascades those very deadlines — stays wide open to any
member. A single table enforcing a rule the rest of the product does not is not a security improvement, it is
an inconsistency that teaches users the wrong model of what is protected. Second, rules authored by a
departed employee would become **uneditable by their own team**, which converts a correctness feature into an
operational dead end: the firm's own reference table would slowly fill with rows nobody can fix, and the only
escape would be a database edit. The author is now *displayed*, which answers the question that was actually
asked, without gating anything on it.

The real item behind this is **firm-wide authorization**, and it belongs at the stack level rather than in
§3. Worth knowing before anyone starts it: the `DEFAULT_ROLES` / `PERMISSIONS` model in
`src/lib/constants/permissions.ts` is **dead code** — `grep -rn 'constants/permissions' src/` returns nothing
outside the file itself. So the product has a designed permission model with zero enforcement points, and the
authorization actually in force is `profiles.role = 'admin'` tested at a handful of call sites. Giving that
model a real enforcement point is the item; adding an owner column to one table is not a down payment on it.

Carried forward unchanged from the code review, and still deferred: `case_deadlines` has no `title_ar`, and a
calculation-history entry cannot be deleted from the page. Also in the backlog, none of them affecting a
date: the history ring buffer trims silently, there is no export of firm rules or history (a product-wide gap
— 45 of 50 modules have no export — rather than a §3 inconsistency), and the ~500 rule cards are unmemoized
at the documented cap.

### The corrections procedure

When a built-in rule is corrected — a period changed, a jurisdiction reclassified, an instrument superseded —
the deadlines already computed from the old version keep the old date on every matter, with a live urgency
badge and nothing to say they are stale. The product cannot raise that itself (deferral 2 above), so it is
done by hand, and it is two steps.

**Find the live deadlines computed from the rule.** `source_key` is `<ruleKey>@<eventDate>`, so a prefix match
on the key enumerates them:

```sql
SELECT case_id, due_date, source_key, status
  FROM public.case_deadlines
 WHERE source_feature = 'court_rules'
   AND source_key LIKE '<ruleKey>@%'
   AND status = 'pending';
```

`<ruleKey>` is the catalogue literal for a built-in rule (`dubai/d12`) or the row UUID for a firm rule. The
`status = 'pending'` filter is what makes this a list of obligations rather than a list of history: a `done`
deadline was already filed and a `cancelled` one was already withdrawn, and re-opening either on the strength
of a corrected rule would be a claim about work that has happened. Run it as `service_role`, or as a member of
the firm — RLS scopes it either way, and per-tenant is the useful granularity since a correction lands on
every tenant at once.

**Re-attach each one through the product.** Open the rule in the calculator, enter the same event date, and
use `Add to case`. The row is already there under `case_deadlines_source_unique`, so the write raises `23505`
and lands in the existing repair branch, which reads the stored row back, compares the recomputed due date,
and — where it has moved — updates it, resets a settled status, and announces that the deadline is
outstanding again. That path is already the best-tested write in the feature, and using it is what keeps the
repair from becoming a second `UPDATE` path against `case_deadlines` with its own bugs. Do not write the
correction with SQL: the repair carries `deadline_type`, the caveat text and the provenance columns with it,
and a hand-written `UPDATE` of `due_date` alone would leave a row whose date is right and whose stated
reasoning describes the superseded rule.

### The caveats are derived, and one is stored

Worth stating plainly because the obvious implementation is the wrong one: a stored calculation does **not**
carry a `caveats` column. Four of the five qualifications are re-derived at render time from columns
`00031` already holds, and exactly one is persisted.

- `hours_from_event_time`, `short_period_working_days` and `half_day` are pure functions of `period_unit`,
  `(period_value, period_unit, jurisdiction)` and `due_date` respectively. Persisting them would create a
  second source of truth for a fact the first source already carries, and worse, it would **freeze** it. Two
  of the three depend on court practice rather than on the instrument — the RDC/ADGM short-period threshold,
  and whether the Friday counter really shuts at 11:30 — so when one of those is corrected in
  `COURT_CALENDARS`, every stored row should start telling the truth immediately. A written column would go
  on repeating the old claim with no way to tell which rows predate the correction.
- `holidays_unknown` is the exception and must stay persisted, for the mirror-image reason.
  `HOLIDAY_YEARS_COVERED` only ever **grows**. Re-deriving this one would mean that the moment 2027 is added
  to the table, every 2027 calculation ever given retroactively becomes certain — including the ones printed,
  attached to a matter and relied on while the answer genuinely was not. The `holidays_complete` column
  exists precisely so this claim does not move: the row records what we knew when we said it.

The rule generalises past this feature. **Derive a qualification that should track the current state of the
world; store one that records what was known at the time.** Getting it backwards produces either a stale
caveat nobody can date or a retroactive upgrade of an answer that was uncertain when it was given.
