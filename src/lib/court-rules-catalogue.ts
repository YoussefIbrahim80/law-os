/**
 * §3 — the built-in UAE court-rules corpus.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * WHY THIS IS CODE AND NOT A SEED
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * `court_rules.tenant_id` is NOT NULL, so seeding the official rules would cover the firms that existed the
 * day the migration ran and silently miss every firm created afterwards — a new firm would open the feature
 * to an empty database. Defined here the corpus is always available with zero configuration, and the
 * `court_rules` table is purely additive on top of it (a firm adds its own rules; it does not have to
 * receive a copy of these). Same reasoning, and the same shape, as §5's built-in onboarding checklist.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * PROVENANCE — READ THIS BEFORE EDITING A CITATION
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * The 51 rules the mock page shipped were fabricated demo data. That count is a fact about another artefact,
 * so it carries its source: they are the 51 entries of the `courtRulesData` literal in
 * `src/app/[locale]/(dashboard)/court-rules/page.tsx` as of c714575 on `main`, 18 of them under Dubai. A
 * full verification pass against primary sources (6 August 2026) found that the great majority carried a
 * citation that was wrong, repealed, or to an instrument that does not exist at all — and that several would
 * have actively misled a lawyer:
 *
 *   · The cassation period to the Federal Supreme Court was shown as 60 days. Article 178 of Federal
 *     Decree-Law No. 42 of 2022 HALVED it to 30. The product was telling a user they had twice the time.
 *   · The ADGM appeal period was shown as 28 days. Every real ADGM appeal period is shorter (21 / 14 / 10 /
 *     7), so the shipped figure missed the deadline in every scenario it could be applied to.
 *   · Every one of the five Abu Dhabi "ADJD Decision / Rules / Circular" instruments is unfindable in any
 *     official source. Abu Dhabi onshore courts apply the FEDERAL Civil Procedure Law.
 *   · DIFC rule f7 stated the law backwards: it said permission is required to serve process outside the
 *     DIFC. RDC 9.53 says permission is NOT required.
 *
 * Each entry therefore records how far it was verified, and the UI renders that:
 *   "primary"     — checked against the instrument's own text on an official source.
 *   "secondary"   — corroborated by a reputable secondary source, not the instrument itself.
 *   "unverified"  — could not be confirmed; shown with a warning and never presented as authority.
 *
 * ⚠️ This corpus is a drafting aid, not legal advice, and the Arabic text was written for this codebase
 *    rather than taken from an official Arabic gazette. NEITHER FACT REACHES THE USER YET. This paragraph
 *    used to end "Both facts are surfaced in the UI", and that was never true at any point: a grep of
 *    src/i18n/messages for gazette, unofficial, rendering or authored returns nothing in either locale, and
 *    the only caveat the rules page renders — `courtRules.disclaimer` — speaks about the calculator's
 *    ARITHMETIC ("confirm every deadline against the instrument and the court's own calendar"). That is a
 *    different claim on a different surface: it is rendered on the calculation result, and a lawyer reading a
 *    rule off the list is told nothing whatever about where its words came from.
 *
 *    The distinction is easy to lose, so state it plainly. `verification` above grades how well the CITATION
 *    was checked, and it IS rendered, by VerificationNote. Provenance grades where the TEXT came from, and it
 *    is not rendered at all. They are independent: an entry can be `primary` — its citation read against the
 *    instrument's own official text — while its English statement is still an unofficial rendering and the
 *    Arabic beside it a sentence this repository composed. Shipping the first badge does not discharge the
 *    second disclosure, and a comment asserting the disclosure exists is worse than no comment at all,
 *    because it retires the problem in the mind of the next maintainer without retiring it in the product.
 *    That is exactly what happened here, which is why the correction is recorded rather than quietly swapped.
 *
 *    WHERE IT GOES: on the rule list beside the corpus, not on the calculator, because the list is where the
 *    words are read. It is rendered from `courtRules.textProvenance` in src/i18n/messages/{en,ar}.json —
 *    this paragraph named `corpusProvenance`, a key that was never written, so the very grep it prescribes
 *    below came back empty. The instruction was right and the pointer was wrong, which is the same failure
 *    one level down: a comment that sends you to check is worth nothing if it sends you to the wrong place.
 *    Do NOT take this paragraph's word that it landed — grep the message files for that key, and grep
 *    court-rules/page.tsx for where it is read. If either grep comes back empty then the disclosure does not
 *    exist, whatever this comment says, and you are back to the state described above.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * TEXT VINTAGE — THE COVERAGE PASS, 11 Aug 2026. Read this first; the 6 Aug entry below is still true of
 * the rules it covered and is kept because it records what was checked against what.
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * The 6 Aug pass verified every rule in the corpus AS THE CORPUS THEN STOOD and closed clean at 35 primary /
 * 11 secondary / 0 unverified — a tally of the 46 entries it covered, which is why it does not add up to the
 * number of rules below. For the split today, count `BUILT_IN_RULES` by `verification` rather than trusting
 * a sentence; the `JURISDICTIONS` docblock records what that count returned when it was last taken.
 * It asked of each entry: is this instrument still in force, and does it say what we claim?
 * It never asked WHAT SHOULD BE HERE AND IS NOT — a question no per-entry audit can reach, however
 * thorough, because it walks the list it is given. That question was asked on 11 Aug and the answer was
 * three separate omissions, four confidently wrong answers, and a whole missing court system.
 *
 * WHAT WAS FETCHED AND READ ON 11 AUG, so a later reader knows the depth rather than taking "checked" on
 * trust:
 *   · ADGM Court Procedure Rules 2016, 17 October 2025 re-issue — downloaded (841,413 bytes, 125 pages,
 *     text layer intact) and read rule by rule for rr. 3, 6, 35, 37, 44, 205, 206, 311, 317, 328, 338. The
 *     live ADGM legislation page was checked for a later amendment: the list tops out at Amendment No. 1 of
 *     2025.
 *   · Rules of the DIFC Courts — Parts 8, 11, 16, 44 (BOTH the amended and former appeals parts), 53 and
 *     55, fetched from difccourts.ae.
 *   · Dubai Decree No. 26 of 2013, from the Dubai Legislation portal in English and Arabic.
 *   · Sharjah Official Gazette — Emiri Decrees 70, 71 and 72 of 2024 and Law No. 7 of 2025 (all 89
 *     articles), each fetched individually from og.shj.ae.
 *   · Ras Al Khaimah — rak.ae and courts.rak.ae for the forum facts and the instrument numbers.
 *   · Federal Decree-Law No. 41 of 2024 — via web.archive.org captures of the official uaelegislation.gov.ae
 *     URLs, which 403 domain-wide. Hence `secondary` on every personal-status entry.
 *
 * ⚠️ AND THREE OFFICIAL SOURCES PROVEN STALE OR WRONG IN THE PROCESS, which is the argument for reading
 * instruments rather than the portals describing them:
 *   · u.ae — an official federal portal, last updated 30 December 2024 — still publishes the REPEALED 60-day
 *     cassation period. Art. 178 halved it to 30 with effect from 2 January 2023.
 *     ✅ AND IT USED TO BE THE `sourceUrl` OF FIVE ENTRIES HERE, WHICH IS NOW FIXED. Those five cited the
 *     CPL in their citation text while sending the reader to a portal PAGE about litigation procedure — and
 *     it is the very portal proven, three lines up, to be wrong about this same statute. A lawyer following
 *     the link to check an article would land somewhere that has published a repealed period since 2023.
 *     They now point at CPL_2022, the instrument itself. Their `verification` tier is DELIBERATELY LEFT AT
 *     `secondary`: repointing a URL does not read an article, and the tier is a claim about the latter. It
 *     may be raised per rule, one at a time, by whoever reads Arts. 5, 9, 46, 48 and 161 in the instrument.
 *     One u.ae entry remains and is correct — abudhabi/a5, where the pre-filing requirement IS described by
 *     u.ae rather than read from a statute, and the entry says so.
 *   · courts.rak.ae serves a PDF of "قانون الإجراءات المدنية" that is the repealed Federal Law No. 11 of
 *     1992, showing sixty days at Art. 176.
 *   · ADJD's own English PDF header reads "Amended by Law No. 15 of 2012" where its body says 2021.
 *
 * ⚠️ CORRECTION TO THE 6 AUG ENTRY BELOW, made here rather than by editing it, because the entry is a dated
 * record of what was believed then. It states that Federal Decree-Law No. 22 of 2025 "replaces the texts of
 * Arts. 32, 164, 175 and 176". That list came from a commercial database and an official announcement, and
 * a targeted re-check on 11 Aug could not stand it up: two of the four specifics were contradicted and two
 * could not be confirmed from any fetchable source. The CONCLUSION it supports — that none of the fifteen
 * articles this corpus relies on was touched — still holds, and Art. 12 in particular was separately
 * confirmed intact. But the paragraph asserts more precision than is sourced, and precision nobody can check
 * is exactly the kind of claim this corpus exists to keep out. Treat the article list as unverified.
 *
 * ⚠️ AND ITS OTHER LIST IS AN UNDER-COUNT, WHICH IS THE SAME FAULT ON THE HALF THAT COULD HAVE BEEN CHECKED.
 * "The fifteen articles this corpus relies on" is not a fact about an instrument nobody could fetch; it is a
 * fact about THIS FILE, and it was never measured. Extracting every article number from the citation of
 * every entry citing Federal Decree-Law No. 42 of 2022 returns TWENTY-TWO distinct articles today — 5, 6, 7,
 * 8, 9, 10, 11, 12, 46, 48, 52, 53, 101, 102, 153, 161, 171, 172, 178, 179, 209 and 233 — and TWENTY-ONE on
 * 6 Aug, when Arts. 6, 7, 11, 52, 53 and 171 were already cited and only 179 was still to arrive with the
 * RAK and Abu Dhabi cassation entries. The enumeration below is therefore short by six articles at the
 * moment it was written, not merely overtaken by the coverage pass. Re-derive it rather than reading it: the
 * citations are the source of truth and a list beside them is a copy that ages. The CONCLUSION is unaffected
 * either way, and that is a measurement and not a hope — none of Arts. 32, 164, 175 or 176 appears in any
 * citation in this file, at either count.
 *
 * TEXT VINTAGE — checked 6 Aug 2026, and CLEAR, with one residual noted.
 *    Most onshore entries cite Federal Decree-Law No. 42 of 2022, which has been amended by Federal
 *    Decree-Law No. 22 of 2025 (in force 1 January 2026). That amendment replaces the texts of
 *    **Arts. 32, 164, 175 and 176** — and NONE of the fifteen articles this corpus relies on:
 *
 *      5, 8, 9, 10, 12, 46, 48, 101, 102, 153, 161, 172, 178, 209, 233
 *
 *    Art. 12 matters most of all, because every date this product computes derives from it, and it was
 *    separately confirmed intact against its current official text — its four rules (trigger day excluded,
 *    calendar days by default, roll forward off a holiday, months = 30 days and years = 365) all still read
 *    as this engine implements them.
 *
 *    ⚠️ RESIDUAL, stated rather than buried: the amended-article list came from a commercial legal database
 *    and the official announcement, NOT from the gazette text itself — no official source for 22/2025 was
 *    fetchable (the MOJ index does not list it; uaelegislation.gov.ae is Cloudflare-403). The official
 *    announcement also describes a change about courts engaging experts to prepare or review expert reports,
 *    which is not obviously one of those four articles. That is worth a look by anyone with paid database
 *    access, and it is the reason `dubai/d4` (the expert-report rule) is the one to re-check first.
 *
 *    Also amended, and likewise clear: Federal Decree-Law No. 32 of 2021 (Commercial Companies) was amended
 *    by Federal Decree-Law No. 20 of 2025, which replaces Arts. 3, 5, 8, 9, 14, 17, 32, 76, 78, 85, 105,
 *    118, 208, 266 and 275 and inserts Art. 15 bis. Art. 13 — the one `dubai/d18` cites — is untouched.
 *
 * ⚠️ NO OFFICIAL ENGLISH TEXT EXISTS for the federal instruments. The Ministry of Justice publishes Arabic
 *    only, and its gazette PDFs are image-only scans with no text layer. Every English rule statement below
 *    is therefore an unofficial rendering, and the Arabic beside it was written for this codebase rather
 *    than lifted from the gazette. Neither is a substitute for reading the article.
 */

/**
 * The date of the most recent TEXT VINTAGE pass directly above — 11 August 2026, the coverage pass — as a
 * value and not only as prose, so the product can tell a lawyer how old this corpus is instead of leaving
 * them to assume it is current. It sits here, against that paragraph, for one reason: the two are the same
 * fact stated twice, and a date kept anywhere else drifts from the prose that justifies it inside a single
 * editing session. Whoever changes one has the other on screen. (This sentence said "6 August 2026" while
 * the value beneath it already read 2026-08-11 — the prose and the value drifted apart in the one place
 * built to keep them together, and the reader who trusts the sentence is the one this constant exists for.)
 *
 * ⚠️ MOVING THIS DATE IS PART OF EVERY CITATION EDIT, NOT A SEPARATE CHORE. Adding a rule below, retiring
 * one, re-citing one, or re-verifying one against a newer text all change what this date asserts, because
 * what it asserts is that the corpus AS IT NOW STANDS was checked that day. Change it in the same commit and
 * amend the TEXT VINTAGE paragraph to say what you actually checked and against which source. A stale date
 * here is worse than no date at all: a value left at 2026-08-11 tells the reader the corpus was confirmed
 * current on a day when the entry they are looking at did not yet exist, and it does so in the confident
 * register of a verified fact.
 */
export const CORPUS_VERIFIED_AS_OF = "2026-08-11";

/**
 * The court systems the corpus covers.
 *
 * ⚠️ THIS IS A CLAIM ABOUT THE WORLD, AND IT WAS A WRONG ONE FOR ELEVEN WEEKS. Six buckets shipped with the
 * mock page on 27 May 2026 (c714575, whose 51 fabricated rules sat under exactly these six), were carried
 * into this corpus unquestioned when it replaced them on 6 August (27442a0), and were not corrected until
 * 11 August (6032d46).
 *
 * THE GATES IT PASSED IN THE MEANTIME, AND THE STATE EACH ONE DESCRIBES. Every figure in the next sentence
 * is dated on purpose: each is a measurement of the SIX-VALUE, 46-RULE CORPUS AS IT STOOD BEFORE THE
 * COVERAGE PASS, and none of them is a measurement of the corpus you are reading. Read as present tense they
 * say that all of today's rules were audited against primary sources by that ten-agent pass, and 104 of them
 * did not exist when it ran. AS AT 6 AUGUST 2026 the set had passed two code reviews, a whole-branch
 * security review, an eight-dimension readiness pass, a ten-agent audit that checked all 46 rules OF THAT
 * CORPUS against primary sources, 79 engine assertions and a 24/24 bilingual click-through.
 *
 * WHAT THE FIGURES ARE NOW, each with the command that re-derives it, so nobody has to trust this comment
 * for a number. `npx tsx src/lib/court-rules.check.mts` prints one `ok` line per assertion and closes by
 * naming the number of rules it iterated: 127 and 150 when this was written on 12 August 2026. The
 * verification split is `BUILT_IN_RULES` grouped by `verification`, which on the same day returned 63
 * primary, 87 secondary and 0 unverified. The browser click-through is the one figure nothing here can
 * re-derive, because it is a dated event and not a measurement: 35 assertions over the coverage pass on 11
 * August 2026 and 18 more over the fix rounds that followed it on 12 August, each run in both locales.
 *
 * None of those gates could have failed on the missing seventh value, because every one of them is written
 * AGAINST this list: the check script iterates it, the 00031 CHECK mirrors it, the parity gate confirms both
 * locales carry a label for each member, and `Record<Jurisdiction, CourtCalendar>` only refuses to compile
 * for a value somebody has already added. An audit that walks the list cannot find what is not on the list.
 *
 * Ras Al Khaimah was missing. It has run its own Courts Department since 1971 and its own Court of Tamyeez
 * since 2006, so a RAK lawyer had no tab and the closest-looking one sent them to the wrong final court.
 *
 * THE EXTERNAL AUTHORITY THAT DEFINES THIS SET, so it is not a product invention: Article Two(2) of the
 * decree issuing Federal Decree-Law No. 42 of 2022 turns on whether an emirate "has not transferred its
 * local judiciary to the federal judiciary", and Article Four addresses "the heads of the local judicial
 * authorities". Abu Dhabi, Dubai and Ras Al Khaimah have local judiciaries; Sharjah acquired one in June
 * 2025; Ajman, Umm Al Quwain and Fujairah have not, which is why they need no bucket — the FEDERAL courts
 * ARE their courts, a fact the `federal` label now states rather than leaves to be guessed. DIFC and ADGM
 * are the only two free-zone court systems.
 */
export type Jurisdiction =
  | "dubai"
  | "abudhabi"
  | "difc"
  | "adgm"
  | "sharjah"
  | "rak"
  | "federal";
export type RuleCategory = "filing" | "procedural" | "service";

/**
 * What KIND OF MATTER a rule governs.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * THE AXIS THAT DID NOT EXIST, AND WHY ITS ABSENCE WAS INVISIBLE
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * `Jurisdiction` answers WHICH FORUM and `RuleTrack` answers WHICH DIVISION OF IT. Nothing answered WHAT
 * KIND OF MATTER, and on 6 Aug 2026 all 46 rules the corpus then held were civil or commercial — zero on
 * personal status, zero on criminal — in a product whose users practise both. Personal status has since been
 * added and criminal has not, so the second half of that sentence is still true of the corpus today; count
 * `BUILT_IN_RULES` by `subjectOf` for the current shape rather than reading a number out of this paragraph.
 *
 * A single-axis model of a multi-axis domain does not fail loudly. It silently pins every other axis to one
 * implicit value. `RuleCategory` even reads as though it might be this axis — `filing | procedural |
 * service` looks like a subject tag — while actually being a LIFECYCLE tag, so "civil only" was true,
 * unstatable, and untestable all at once. Ask of any taxonomy: what OTHER question would a user reasonably
 * assume this answers?
 *
 * 🔴 THE CONTRADICTION THAT ONLY SHOWS UP ACROSS FEATURES. §7 classifies a case into `CASE_TYPE_CODES` —
 * the seeded `case_type` lookup codes — and two of the eight are `criminal` and `family`. So the product
 * could confidently tell a lawyer "this is a family matter" and then hand them a deadline calculator with
 * nothing whatever for family matters, and say nothing about it. Neither feature is wrong alone; the
 * contradiction is visible only across them, and no per-feature review of either could have surfaced it.
 * Diff every enum against every other enum describing the same domain.
 *
 * THE MAPPING TO §7's CODES, stated so the two can be joined later and so the gap stays legible:
 *
 *     §3 subject          §7 CASE_TYPE_CODES        covered?
 *     civil_commercial    civil, commercial         yes
 *     personal_status     family                    yes, federal statute only
 *     rental              real_estate (in part)     Dubai only
 *     —                   criminal                  NO
 *     —                   labor                     NO
 *     —                   administrative            NO
 *     —                   execution                 folded into civil_commercial: the execution
 *                                                   periods here are CPL articles, not a separate code
 *
 * ⚠️ `civil_commercial` IS ONE VALUE ON PURPOSE AND MUST NOT BE SPLIT. The onshore Civil Procedure Law
 * governs civil and commercial procedure with one set of periods and does not distinguish them, so
 * splitting would mean re-deciding every civil-and-commercial entry — 46 when this axis was added, and 71 of
 * the 150 as measured on 11 Aug 2026, which is `BUILT_IN_RULES.filter((r) => subjectOf(r) ===
 * "civil_commercial").length` and should be re-run rather than believed — on a distinction the instrument
 * does not draw: false precision bought with a re-verification pass. §7 splits them because a CASE has a
 * practice area; a PROCEDURAL RULE mostly does not.
 */
export type Subject =
  /** Onshore civil and commercial procedure, and the free-zone equivalents. The default. */
  | "civil_commercial"
  /** Personal status — governed by its own federal statute, which displaces the CPL where it speaks. */
  | "personal_status"
  /** Landlord and tenant, which in Dubai has its own decree, its own centre and its own appeal period. */
  | "rental"
  /**
   * Criminal procedure. **Carried by ZERO built-ins, deliberately, and that is the point of it existing.**
   *
   * §7 classifies a case into eight practice areas, one of which is `criminal`, so the product can tell a
   * lawyer "this is a criminal matter" and then hand them a deadline calculator with nothing in it. Before
   * this value the only home for a firm's own criminal rule was `other` — the bucket meaning "something
   * this corpus does not cover" — which put a custody-hearing deadline and a tax rule in one
   * undifferentiated list and made "criminal" unaskable of the filter.
   *
   * SHIP THE DISCRIMINATOR BEFORE THE ROWS THAT NEED IT (the §0 COVERAGE canon). `personal_status` was
   * added the same way and its 76 rules arrived afterwards. Selecting it and reading "No rules in this
   * court system are filed under Criminal" is a DISCLOSURE, not a defect — it is the difference between
   * "we do not cover this" and "this does not apply to you", which is the whole subject of that canon.
   *
   * Labour, tax, administrative, juvenile and military stay under `other`: they are named in `scopeNote`
   * as excluded, and adding five permanently-empty filter options to make that point would cost the
   * control its legibility. Recorded as a deferral, not an oversight — revisit if a firm asks.
   */
  | "criminal"
  /**
   * A firm's own rule about something this corpus does not cover. Never used by a built-in — a built-in
   * with no better home than "other" is a rule that has not been thought about yet.
   */
  | "other";
export type PeriodUnit = "calendar_days" | "working_days" | "hours" | "months" | "years";

/**
 * WHY a rule that plainly contains a number still has `period: null`.
 *
 * 22 of the 46 entries the corpus held on 6 Aug 2026 already carried `period: null`, and the UI correctly
 * hides Calculate and Add-to-case on them. But those were REQUIREMENTS — "Arabic is the language of the
 * courts" — where the absence of a period is self-evident from reading the rule. The personal-status statute
 * is full of a different thing: provisions that state a number a lawyer can see, which this engine
 * nevertheless must not count. Rendered with no explanation they look identical to the requirement cards, so
 * the reader concludes we simply did not get round to it and reaches for a calculator elsewhere.
 *
 * The two are now distinguishable BY MEASUREMENT and not only by reading, which is the point of the field:
 * a requirement is `period: null` with no `notComputable`, and an uncountable number is `period: null` WITH
 * one. Count them rather than quoting this paragraph — that is the only phrasing of the split that cannot go
 * stale, and the reason no current tally is written here.
 *
 * 🔴 THE MOST IMPORTANT MEMBER IS `court_set_ceiling`, and it is the one a numbers-only build gets wrong.
 * Arts. 72, 76(1), 77, 79(1), 151(2), 187(2) and 69(3) of Federal Decree-Law No. 41 of 2024 read
 * "لا تزيد على" / "على ألا يزيد الأجل على" — not exceeding. They cap a period the COURT sets; they do not
 * start one. There is no triggering event to count from, so "30 days from X" is not a shorter way of saying
 * it, it is a different and false claim — and it would be rendered with a countdown badge and an Add-to-case
 * button beside it. Roughly half the computable-looking periods in that statute are these.
 *
 * The distinction is invisible in a summary and obvious in the text, which is exactly why it has to be a
 * field rather than a note: a field is something the next person adding a rule has to answer.
 */
export type NotComputableReason =
  /** "Not exceeding N" — a cap on a period the COURT fixes, with no event to count from. */
  | "court_set_ceiling"
  /** Measured in lunar (Hijri) months, which are not this engine's fixed 30-day Gregorian months. */
  | "lunar"
  /** More than one unit at once ("four months and ten days"), which a single {value, unit} cannot hold. */
  | "composite"
  /** Counts BACKWARDS from a later event — a look-back bar, or a deadline anchored before a hearing. */
  | "counts_backward"
  /** A minimum interval that must ELAPSE before something may be done: the opposite of a deadline. */
  | "minimum_interval"
  /** A cumulative allowance across a rolling year rather than a single period. */
  | "annual_quota";

/**
 * The division, track or specialised centre WITHIN a court system whose procedure a rule states.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * WHY THIS EXISTS — the corpus was answering a question it had not been asked
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * `Jurisdiction` answers WHICH COURT. Until this field there was nothing that answered WHICH PART OF IT,
 * and the two free-zone courts each run five or six procedural regimes that were all stored as one. The
 * result was not a gap a reader could see. It was a single confident number standing in for five different
 * ones:
 *
 *   · ADGM shipped "a defence must be filed within 28 days" citing r. 44(2). But r. 44(1) EXPRESSLY
 *     disapplies the whole of rule 44 to the Small Claims, Employment and Real Property Divisions, and
 *     r. 44(2)'s own tail excludes Fast Track cases "to which Rule 328 applies". So the 28 days is the
 *     Commercial and Civil standard track and nothing else — while a short-term residential lease tenant
 *     actually has 7 days (r. 338(2)) and an employment defendant 14 (r. 317(1)). The product was
 *     overstating the time available by up to four times, in the direction that loses the client's right.
 *   · DIFC shipped one acknowledgment-of-service period of 14 days citing RDC 11.5. A probate claim's is
 *     28 (RDC 55.4(2)), and 55.4(3) carries that through to the defence as well.
 *
 * Neither entry was WRONG about the rule it cited. Both were wrong about the rule's REACH, and a closed
 * picker offering one number per court makes "this is the only number" and "this is the number for the
 * track we happen to have modelled" indistinguishable — the §0 COVERAGE canon, one level below the
 * jurisdiction tabs.
 *
 * ⚠️ THE TRACK IS ALSO WRITTEN INTO THE RULE'S TITLE, DELIBERATELY, AND THAT IS NOT REDUNDANT WITH THIS
 * FIELD. This field drives a badge and a filter, both of which live on a SCREEN. `titleEn`/`titleAr` are
 * what `court_rule_calcs.rule_title` and `case_deadlines.title` copy, and those rows outlive every screen
 * that made them — a deadline attached to a matter from the ADGM Employment rule has to say Employment on
 * the row, or in six months it is an unattributed 14-day date sitting beside a 28-day one with nothing to
 * tell them apart. Provenance must survive to the point of commitment (the §3 canon); a badge does not
 * travel and a title does.
 *
 * ⚠️ AND FOR FOUR ENTRIES IT WAS NOT TRUE, WHICH IS WHAT A DECLARED-BUT-UNASSERTED INVARIANT COSTS. `g17`
 * carried `adgm_small_claims` while its title named only the Commercial and Civil Division — so the badge
 * said Small Claims and the durable row said the opposite; `g12` carried `adgm_commercial_civil` and named
 * no division at all; `f3` carried `difc_general` and stated a shorter limb that a probate claim does not
 * have, without f2's "this is the general rule" qualifier; `f12` carried `difc_general` on a 21-day
 * appellate period with nothing to distinguish it from f14's 14-day Small Claims Tribunal one. All four
 * were fixed on their own entries, in the TITLE where the mismatch was and never in the track, which was
 * right in every case. `f13` was deliberately left alone — the scope sentence its sibling f12 now carries
 * cannot be sourced for a respondent, and the reasoning is recorded on f12.
 *
 * THE WEAKER, TESTABLE HALF OF THAT INVARIANT IS NOW ENFORCED, and knowing exactly how much of it is enforced
 * is the point of this paragraph. `court-rules.check.mts` asserts "every track-carrying title names its own
 * scope, in both languages", against a per-track table of the phrasings that count as naming that scope. It
 * is a VOCABULARY test, not a proof of truthfulness:
 *
 *   · IT CATCHES a title that names no scope at all, a title that names a DIFFERENT track's scope (the `g17`
 *     defect above, exactly), and an Arabic title whose scope clause was dropped in translation — the
 *     asymmetry no English-reading reviewer sees.
 *   · IT DOES NOT CATCH a title that names the right division and then states the wrong period, and it cannot
 *     be made complete: a division's name can be spelled several truthful ways, and `dubai_rdsc` is named by
 *     its Centre rather than by a Division. So a title phrased truthfully in words the table does not list
 *     FAILS — loudly and wrongly — and the fix is to add the phrasing there, never to weaken the entry. The
 *     weakest phrasing it currently admits is `d21`'s bare "the Centre".
 *   · `difc/f13` IS EXEMPT BY NAME, with its reason recorded on the exemption and on f12 here, because the
 *     scope sentence it would need is an unsourceable legal negative. Two assertions keep that from becoming
 *     an escape hatch: the exemption dies if f13's track changes, and it dies if its title ever names its own
 *     scope. The assertion's own name carries the exemption COUNT — it prints "(1 named exemption)" — so the
 *     line an operator reads never claims the invariant holds over every track-carrying rule. It held over
 *     nineteen of twenty on 11 Aug 2026; the denominator is
 *     `BUILT_IN_RULES.filter((r) => r.track).length` and the numerator is that minus the exemptions the
 *     script names, so both move on their own and neither is worth restating here.
 *
 * So adding a `track` still means READING THE TWO TITLES — the check cannot tell you the scope you named is
 * the right one — but a red from it is a real defect in the title, not a spurious failure to be worked around.
 *
 * Null for every onshore Civil Procedure Law rule, and that is the honest value rather than a placeholder:
 * the CPL does not divide its periods by track, so there is no division to name.
 */
export type RuleTrack =
  /**
   * ADGM Commercial and Civil Division, standard track — the RESIDUAL one. It has no Part of its own: it is
   * what the general Parts govern once Parts 37, 38, 40 and 41 have taken the Small Claims, Employment, Fast
   * Track and Real Property claims out (rr. 35(1), 36(1), 44(1) carry those carve-outs on their face).
   *
   * ⚠️ THIS LINE USED TO READ "(ADGM CPR 2016, Part 8; r. 44 applies)" AND PART 8 WAS WRONG. Part 8 of the
   * ADGM Rules is "General rules about applications for court orders"; r. 44 sits in Part 6 (Defence and
   * Reply) and r. 37 in Part 5 (Commencement of Proceedings). Corrected against the Rules' own contents
   * page rather than swapped, because the mistake is the kind that reads as right — a plausible Part number
   * beside a rule that really does apply — and it pointed a checker at a Part with nothing to do with it.
   */
  | "adgm_commercial_civil"
  /** ADGM Fast Track — inside the Commercial and Civil Division but with its own answer periods (Part 40;
   *  acknowledgment r. 326(1)(a), defence r. 328). */
  | "adgm_fast_track"
  /** ADGM Small Claims Division (Part 37; claims of US$100,000 or less, employment excluded). */
  | "adgm_small_claims"
  /** ADGM Employment Division (Part 38). */
  | "adgm_employment"
  /** ADGM Real Property Division (Part 41), including short-term residential lease claims. */
  | "adgm_real_property"
  /** DIFC Courts, ordinary Part 7 claim in the Court of First Instance. */
  | "difc_general"
  /** DIFC probate claims, as defined by RDC 55.1(2)(a) — NOT everything in Part 55. */
  | "difc_probate"
  /** DIFC Part 8 alternative procedure (no substantial dispute of fact). */
  | "difc_part8"
  /** DIFC Small Claims Tribunal, whose appeal route is Part 53 and not Part 44. */
  | "difc_sct"
  /**
   * Dubai Rental Disputes Settlement Centre. A track rather than a jurisdiction on purpose: the Centre is
   * attached to the Dubai Land Department and is NOT part of the Dubai Courts, but a lawyer looking for it
   * looks under Dubai, and giving it its own tab would say the emirate has two judiciaries. The taxonomy
   * problem here is division, not emirate.
   */
  | "dubai_rdsc";

/**
 * Tab order, and the closed set the `court_rules_jurisdiction_check` CHECK constraint mirrors.
 *
 * ⚠️ THE MIRROR IS ONE MIGRATION WIDE, AND THIS LIST DOES NOT WAIT FOR IT. 00031 B shipped the six-value
 * version and 00039 restates it with seven, but migrations here are pasted into the SQL editor by hand and
 * nothing gates the UI on `/api/health`. So on a deployment that has this code and not 00039 — a fresh
 * project, or one where 00039 has not been run yet — the seventh tab and the seventh option in the rule
 * editor render, and the database refuses every firm rule filed under `rak` with 23514. Adding "rak"
 * CONDITIONALLY would be worse: it would hide RAK's built-in rules, which need no migration at all and are
 * the reason a RAK lawyer opens this page. There were 21 of them when this was written on 11 Aug 2026 —
 * `rulesForJurisdiction("rak").length`, at the bottom of this file, is what says how many there are now, and
 * the number matters to the argument only in that it is not zero.
 *
 * Two things soften it, neither of which is a fix. `friendlyRuleError` in court-rules.ts recognises that
 * particular 23514 by its constraint name and says the database needs an update rather than "check what you
 * entered", which at least sends the lawyer to their administrator instead of round the same form again.
 * And the health probe reports 00039. The real fix is the editor not offering a value the database will
 * refuse; that gating belongs on the page, not here.
 */
export const JURISDICTIONS: readonly Jurisdiction[] = [
  "dubai",
  "abudhabi",
  "difc",
  "adgm",
  "sharjah",
  "rak",
  "federal",
] as const;

/** Section order within a jurisdiction. */
export const RULE_CATEGORIES: readonly RuleCategory[] = ["filing", "procedural", "service"] as const;

/** Filter order for the subject control. `criminal` and `other` are last because no built-in carries
 *  either — `criminal` by design (see the type), `other` because a built-in needing it is a rule nobody
 *  has thought about yet. */
export const SUBJECTS: readonly Subject[] = [
  "civil_commercial",
  "personal_status",
  "rental",
  "criminal",
  "other",
] as const;

/**
 * A rule's subject, with the default applied.
 *
 * ONE RULE, ONE ENFORCEMENT POINT — the §5 canon, applied to a default rather than to a constraint. The
 * absent-means-civil_commercial convention has to hold identically for a built-in (where `subject` is an
 * optional TypeScript field) and for a firm row (where it is a nullable column that existing rows carry as
 * NULL, because nobody ever asked those firms what their rules were about). Two places deciding what an
 * absent value means is two places that can disagree, and the disagreement would show as a rule appearing
 * under one filter on the rules page and a different one in the case Deadlines tab.
 *
 * Takes a structural type rather than `BuiltInRule` so the projection layer can hand it a `court_rules` row
 * without the two shapes having to converge first.
 */
export function subjectOf(rule: { subject?: Subject | null }): Subject {
  return rule.subject ?? "civil_commercial";
}

/**
 * Every track, in the order the filter offers them, grouped by the court system that has them.
 *
 * A closed set with a nameable external authority behind it, which is what the COVERAGE canon asks for: the
 * ADGM values are the Divisions and tracks the ADGM Court Procedure Rules 2016 themselves constitute (Parts
 * 37, 38, 40 and 41), the DIFC values are the RDC's own procedural routes, and `dubai_rdsc` is the Centre
 * established by Dubai Decree No. 26 of 2013. None of them is a product invention, so none of them needs the
 * "we made this set up" disclosure that an invented taxonomy would.
 *
 * ⚠️ TWO CORRECTIONS TO THIS PARAGRAPH, both of the kind that survive review because nothing reads a comment.
 *   · It said "the Fast Track of Part 33", and Part 33 of the ADGM Rules is Applications in relation to
 *     Contempt of Court. The Fast Track is Part 40 — read off the Rules' own contents page in the 17 October
 *     2025 re-issue, which is also what `RuleTrack.adgm_fast_track` and `adgm_commercial_civil` say three
 *     screens above. A citation that contradicts its own file is checkable without leaving the file, and
 *     this one went four review rounds unchecked.
 *   · It was ATTACHED TO THE WRONG DECLARATION — it sat immediately above `SUBJECTS`, separated from it only
 *     by that constant's own one-line docblock, so every editor and every doc tool showed this paragraph
 *     against the subject filter. Read there it is not merely misplaced but false: `Subject` is a product
 *     taxonomy with no external authority behind it, which is exactly the opposite of what this says.
 *
 * ⚠️ It is NOT a claim that these are all the tracks each court has — only that these are the ones the
 * corpus states a rule for. That distinction is what the scope line beside the picker exists to carry.
 */
export const RULE_TRACKS: readonly RuleTrack[] = [
  "adgm_commercial_civil",
  "adgm_fast_track",
  "adgm_small_claims",
  "adgm_employment",
  "adgm_real_property",
  "difc_general",
  "difc_probate",
  "difc_part8",
  "difc_sct",
  "dubai_rdsc",
] as const;

export interface BuiltInRule {
  /** Stable identity of the RULE ROW, `<jurisdiction>/<localId>`. Used as the calc-history key, the
   *  suppression key, the React list key and the selected-card key, so it must never be reused for a
   *  different rule. It contains a slash, which a UUID cannot, so a built-in key and a firm row's id can
   *  never collide. It is NO LONGER half the deadline source key on its own — see `provisionId` below. */
  key: string;
  /**
   * The identity of the PROVISION this rule states, where that is not the same thing as the identity of the
   * rule row. Set only by `expandOnshore`, which is the only place one provision becomes several entries.
   *
   * `key` is the PER-FORUM identity and stays that way: a lawyer standing on the Dubai tab is asking a Dubai
   * question, so the card, the badge, the calculation history and a suppression all want Dubai and Federal
   * kept apart. A DEADLINE does not. The forum is a property of the CASE, and a case is heard in one forum,
   * so `dubai/ps5` and `federal/ps5` attached to the same matter from the same event date are one obligation
   * recorded twice — with the same title, the same citation and the same due date, which is precisely what
   * the 00031 D unique index exists to refuse and could not see while the key differed. `ruleIdentity` in
   * court-rules.ts resolves which of the two an individual caller wants; nothing should read this directly.
   *
   * THE NAMESPACE CANNOT COLLIDE WITH A RULE KEY. A built-in key's first segment is always a `Jurisdiction`
   * — a closed seven-value set, guarded by `isJurisdiction` — and a firm rule's key is its row UUID, which
   * contains no slash at all. `provision/…` is therefore reachable by nothing else.
   *
   * Optional for the same reason `subject` is optional, and with the same consequence: every hand-written
   * entry is left exactly as it was and needs no re-verification. The hand-written duplicates (CPL Art. 161
   * across three tabs, Art. 48(2) across two) deliberately get NO `provisionId` — see `expandOnshore`.
   */
  provisionId?: string;
  jurisdiction: Jurisdiction;
  category: RuleCategory;
  /**
   * The division or track this rule's period belongs to, where the court has more than one and they differ.
   * Absent for every onshore Civil Procedure Law rule, because the CPL does not divide its periods that way.
   * See `RuleTrack` for why an absent value here is a fact and not a gap.
   */
  track?: RuleTrack;
  /**
   * What kind of matter this rule governs. ABSENT MEANS `civil_commercial` — see `subjectOf` below.
   *
   * Optional rather than required so that adding this axis on 11 Aug 2026 left all 46 entries that existed
   * before it untouched and needing no re-verification: every one of those was civil or commercial
   * procedure, which was true before the field existed and is what the default records. The 46 is a count of
   * that day's corpus and not of this one — an entry added since may carry the field or rely on the default,
   * and `subjectOf` is the only thing that can tell you which.
   */
  subject?: Subject;
  titleEn: string;
  titleAr: string;
  /** The citation as it should be shipped, in full. */
  citation: string;
  /** An official URL that was actually fetched and actually concerned this instrument, or null. */
  sourceUrl: string | null;
  /**
   * The REST of the official sources, for the entries whose citation rests on more than one instrument.
   *
   * `sourceUrl` is singular, and for most rules that is honest — one provision, one gazette. It stops being
   * honest the moment a citation names two instruments, because the reader is handed a link to whichever one
   * happened to be written into the field first and has no route at all to the other. `federal/fe4` is the
   * entry that forced this and shows why it matters rather than merely tidies: its single link went to the
   * Evidence Law scan, while the claim a reader is most likely to act on — that the UAE is not a Contracting
   * Party to the Hague Apostille Convention, so an apostille alone will not do — rests entirely on the HCCH
   * depositary status table. That table is a LIVE page which an accession would invert overnight. The one
   * fact in the entry with an expiry date was the one fact with nowhere to go and check it.
   *
   * Deliberately on `BuiltInRule` ONLY. A firm's own rule is a `court_rules` row carrying a single
   * `source_url` column, so giving firm rules a second URL would mean a migration, a new column, the RLS and
   * validation paths that come with it, and a second editing surface in the dialog — real cost for something
   * no firm has asked for. Built-ins are code, so this costs nothing but the field.
   *
   * `label` is a single untranslated string, like the `citation` it sits beside and for the same reason: it
   * names an instrument, and an instrument's name is not a UI string that changes per locale.
   *
   * Every URL here is rendered through the same `isSafeSourceUrl` guard as `sourceUrl`. That guard is
   * per-URL, which is the whole point — this field is a NEW path reaching the same rendering decision, so it
   * has to cross the same check rather than acquire its own. Nothing may be added to it that is not already
   * read and cited somewhere in this file; an unread URL beside a verified citation launders the one into
   * the other.
   */
  extraSources?: { url: string; label: string }[];
  /** Null when the rule is a requirement rather than a time limit — which is most of them. */
  period: { value: number; unit: PeriodUnit } | null;
  /**
   * Set ONLY when the rule states a number this engine must not count, and `period` is therefore null.
   * Distinguishes "this provision imposes no time limit" from "this provision imposes one we cannot
   * represent" — see `NotComputableReason`. `court-rules.check.mts` asserts the pairing, because a
   * `notComputable` beside a non-null `period` would render a countdown under a caveat saying there is
   * none, and a lunar period silently counted as 30-day months is the single worst outcome available here.
   */
  notComputable?: NotComputableReason;
  verification: "primary" | "secondary" | "unverified";
}

export function builtInRuleKey(jurisdiction: Jurisdiction, localId: string): string {
  return `${jurisdiction}/${localId}`;
}

// Official sources cited by many rules at once, hoisted so the citation and the link cannot drift apart.
// All three were fetched and read directly; the two Ministry of Justice assets are page scans of the
// official Arabic text.
const CPL_2022 =
  "https://www.moj.gov.ae/assets/84f7e28d/%D9%85%D8%B1%D8%B3%D9%88%D9%85-%D8%A8%D9%82%D8%A7%D9%86%D9%88%D9%86-%D8%A7%D8%AA%D8%AD%D8%A7%D8%AF%D9%8A-%D8%B1%D9%82%D9%85-42-%D9%84%D8%B3%D9%86%D8%A9-2022-%D8%A8%D8%A5%D8%B5%D8%AF%D8%A7%D8%B1-%D9%82%D8%A7%D9%86%D9%88%D9%86-%D8%A7%D9%84%D8%A5%D8%AC%D8%B1%D8%A7%D8%A1%D8%A7%D8%AA-%D8%A7%D9%84%D9%85%D8%AF%D9%86%D9%8A%D8%A9-638543779039937632.aspx";
const EVIDENCE_2022 =
  "https://www.moj.gov.ae/assets/62c2b4d/%D9%85%D8%B1%D8%B3%D9%88%D9%85_-_%D8%A8%D9%82%D8%A7%D9%86%D9%88%D9%86_-_%D8%A7%D8%AA%D8%AD%D8%A7%D8%AF%D9%8A_-_%D8%B1%D9%82%D9%85_-_35_-_%D9%84%D8%B3%D9%80%D9%86%D9%80%D8%A9_-_2022_-_%D8%A8%D8%A5%D8%B5%D8%AF%D8%A7%D8%B1_-_%D9%82%D8%A7%D9%86%D9%88%D9%86_-_%D8%A7%D9%84%D8%A5%D8%AB%D8%A8%D8%A7%D8%AA_-_%D9%81%D9%8A_-_%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D9%85%D9%84%D8%A7%D8%AA_-638543776938926097.aspx";

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Dubai (onshore)
//
// Dubai onshore courts apply the FEDERAL Civil Procedure Law — Federal Decree-Law No. 42 of 2022, in force
// 2 January 2023 — plus Dubai's own judicial-fees legislation. Everything the mock cited to
// "Civil Procedures Law No. 11/1992" was citing a law repealed three years before this feature was written.
//
// Of the 18 rules the mock shipped here, NONE was correct and exactly one article number (d12) was right.
// Four are dropped rather than corrected:
//   · d8 ("urgent injunction within 48 hours") and d16 ("respond to an injunction within 72 hours") —
//     no UAE provision imposes either. Both cited articles sit in the international-JURISDICTION chapter.
//     Interim relief may be sought while the urgency subsists; there is no such window to miss.
//   · d11 ("power of attorney attested by the Ministry of Justice", cited to Civil Code Art. 924) — that
//     article simply defines agency and imposes no attestation requirement at all.
//   · d3's "counter-claim within 15 days" is kept only as the STATE-based rule it really is: an incidental
//     request is inadmissible once pleadings close, which is not a period anything can count.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════
const DUBAI: readonly BuiltInRule[] = [
  {
    key: "dubai/d1",
    jurisdiction: "dubai",
    category: "filing",
    titleEn:
      "An appeal to the Court of Appeal must be filed within 30 days (10 days in urgent matters), running from the day after judgment or from service where the losing party did not appear",
    titleAr:
      "يجب رفع الاستئناف أمام محكمة الاستئناف خلال ثلاثين يومًا (وعشرة أيام في المسائل المستعجلة)، تبدأ من اليوم التالي لصدور الحكم أو من تاريخ إعلانه إذا لم يحضر المحكوم عليه",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 161 (start of period: Art. 153(1); computation: Art. 12)",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "dubai/d2",
    jurisdiction: "dubai",
    category: "filing",
    // The scope clause is not padding. The same integer — 10 working days — governs the defence memorandum
    // in the Abu Dhabi Civil Family Court, but counted BACKWARDS from the hearing rather than forwards from
    // service (Regulation 8/2022, Art. 14(4)). A lawyer who recognises the number and assumes the anchor
    // gets a date that can fall AFTER the real limit. Marking this one as the general civil rule is what
    // stops the number being read as universal.
    titleEn:
      "The defendant must file a memorandum of defence, with signed copies of the supporting documents, within 10 working days of service of the claim — this is the general civil rule, and personal-status proceedings are governed by their own statute",
    titleAr:
      "على المدعى عليه أن يودع إلكترونيًا أو ورقيًا مذكرة بدفاعه وصورًا من مستنداته موقعًا عليها منه خلال عشرة أيام عمل من تاريخ إعلانه بالدعوى، وهذه هي القاعدة العامة في المسائل المدنية، أما مسائل الأحوال الشخصية فيحكمها قانونها الخاص",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 48(2)",
    sourceUrl: CPL_2022,
    period: { value: 10, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "dubai/d3",
    jurisdiction: "dubai",
    category: "filing",
    titleEn:
      "A counter-claim is brought as an incidental request and is inadmissible once pleadings have closed — the cut-off is an event, not a period measured from the defence",
    titleAr:
      "تُقدَّم الدعوى المقابلة بوصفها طلبًا عارضًا، ولا تُقبل الطلبات العارضة بعد إقفال باب المرافعة، فالحد الفاصل واقعة إجرائية لا مدة تُحتسب من تقديم الدفاع",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Arts. 101 and 102(1)",
    sourceUrl: CPL_2022,
    period: null,
    verification: "primary",
  },
  {
    key: "dubai/d4",
    jurisdiction: "dubai",
    category: "filing",
    titleEn:
      "Before filing a final expert report the expert must give the parties the preliminary report and not less than 3 working days to comment; he replies within 5 working days",
    titleAr:
      "قبل إيداع التقرير النهائي على الخبير أن يسلّم الأطراف صورة من التقرير الأولي ويمنحهم مهلة لا تقل عن ثلاثة أيام عمل لتقديم ملاحظاتهم، ويرد عليها خلال خمسة أيام عمل",
    citation:
      "Federal Decree-Law No. 35 of 2022 promulgating the Law of Evidence in Civil and Commercial Transactions, Art. 119(2)–(3)",
    sourceUrl: EVIDENCE_2022,
    period: { value: 3, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "dubai/d5",
    jurisdiction: "dubai",
    category: "filing",
    titleEn:
      "A cassation appeal must be filed within 30 days of the appellate judgment — the 2022 Civil Procedure Law halved this from 60 days",
    titleAr:
      "يجب رفع الطعن بالنقض خلال ثلاثين يومًا من صدور حكم الاستئناف، وقد خُفِّض هذا الميعاد من ستين يومًا بموجب قانون الإجراءات المدنية لسنة 2022",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 178 (start of period: Art. 153(1))",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "dubai/d6",
    jurisdiction: "dubai",
    category: "filing",
    titleEn:
      "A petition for reconsideration must be filed within 30 days; where the ground is fraud, forgery or a withheld document the period runs only from the day it is discovered",
    titleAr:
      "يجب رفع التماس إعادة النظر خلال ثلاثين يومًا، وإذا كان سبب الالتماس غشًا أو تزويرًا أو ورقة احتُجزت فلا تبدأ المدة إلا من اليوم الذي انكشف فيه ذلك",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 172 (grounds: Art. 171)",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "dubai/d7",
    jurisdiction: "dubai",
    category: "filing",
    titleEn:
      "A grievance against a decision of the Execution Judge must be filed within 7 working days of the day after the decision, or of service where it was made in the party's absence; the decision on it is final",
    titleAr:
      "يجب تقديم التظلم من قرار قاضي التنفيذ خلال سبعة أيام عمل من اليوم التالي لصدوره، أو من تاريخ الإعلان إذا صدر في غيبة المتظلم، ويكون القرار الصادر في التظلم نهائيًا",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 209(1)",
    sourceUrl: CPL_2022,
    period: { value: 7, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "dubai/d9",
    jurisdiction: "dubai",
    category: "procedural",
    titleEn:
      "There is no general rule that every document must be notarised — which instruments require it depends on the transaction, under the notary framework now in Federal Decree-Law No. 20 of 2022",
    titleAr:
      "لا توجد قاعدة عامة توجب توثيق كل مستند، وإنما يتوقف ذلك على طبيعة التصرف، وفقًا لإطار التوثيق المنظَّم حاليًا بالمرسوم بقانون اتحادي رقم 20 لسنة 2022",
    // Cabinet Decision No. 16 of 2024 (the executive regulation) is deliberately NOT cited: its only
    // reachable source was a commercial legal-database page whose own effective-date field is an unfilled
    // placeholder, and no official source for it exists. Likewise the "replaced Federal Law No. 4 of 2013"
    // claim is dropped — the repeal article sits in an image-only scan and was never read.
    citation: "Federal Decree-Law No. 20 of 2022 on Regulating the Profession of Notary Public",
    sourceUrl:
      "https://www.moj.gov.ae/en/laws-and-legislation/legislative-framework-of-the-judicial-system-in-uae/notary-public-profession-legislations.aspx",
    period: null,
    // Currency rests on the Ministry of Justice presenting it as the current notary law on a topic-specific
    // index page — not on having read a commencement or repeal provision.
    verification: "secondary",
  },
  {
    key: "dubai/d10",
    jurisdiction: "dubai",
    category: "procedural",
    titleEn:
      "Arabic is the language of the courts and foreign-language documents need a certified translation, but designated circuits may be directed to proceed in English",
    titleAr:
      "لغة المحاكم هي اللغة العربية ويجب إرفاق ترجمة معتمدة للمستندات المحررة بلغة أجنبية، على أنه يجوز توجيه دوائر متخصصة للسير باللغة الإنجليزية",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Arts. 5(1) and 48(4) (see also Arts. 5(2) and 8(3))",
    sourceUrl: CPL_2022,
    period: null,
    verification: "primary",
  },
  {
    key: "dubai/d12",
    jurisdiction: "dubai",
    category: "procedural",
    titleEn:
      "A lawsuit or appeal may be heard, and an application admitted, only once the applicable judicial fees are collected in full, unless the Committee grants exemption or deferral",
    titleAr:
      "لا تُقبل الدعاوى أو الطعون ولا تُنظر الطلبات إلا بعد تحصيل الرسوم القضائية المقررة كاملة، ما لم تقرر اللجنة المختصة الإعفاء منها أو تأجيلها كليًا أو جزئيًا",
    citation:
      "Dubai Law No. 21 of 2015 concerning Judicial Fees of the Dubai Courts, Art. 3 (as amended by Dubai Law No. 2 of 2019)",
    sourceUrl:
      "https://dlp.dubai.gov.ae/Legislation%20Reference/2015/Law%20No.%20(21)%20of%202015%20Concerning%20Judicial%20Fees%20of%20the%20Dubai%20Courts.html",
    period: null,
    verification: "primary",
  },
  {
    key: "dubai/d13",
    jurisdiction: "dubai",
    category: "procedural",
    titleEn:
      "A witness who refuses to attend must be summoned at least 24 hours before the time set to hear him, excluding distance periods; the period may be shortened in urgent cases",
    titleAr:
      "إذا امتنع الشاهد عن الحضور وجب تكليفه بالحضور قبل الموعد المحدد لسماعه بأربع وعشرين ساعة على الأقل، عدا مواعيد المسافة، ويجوز تقصير هذا الميعاد في حالات الاستعجال",
    citation:
      "Federal Decree-Law No. 35 of 2022 promulgating the Law of Evidence in Civil and Commercial Transactions, Arts. 72(1) and 74(1)",
    sourceUrl: EVIDENCE_2022,
    // 🔴 THIS SHIPPED AS `period: { value: 24, unit: "hours" }` AND RETURNED A DATE ON THE WRONG SIDE OF THE
    // HEARING. The rule's own words, in both languages, are "at least 24 hours BEFORE the time set to hear
    // him" / «قبل الموعد المحدد لسماعه بأربع وعشرين ساعة على الأقل». That is a notice period that must ELAPSE
    // before a step may be taken, not a period that expires. CPL Art. 12(3) names the category exactly:
    // «إذا كان الميعاد مما يجب انقضاؤه قبل الإجراء فلا يجوز حدوث الإجراء إلا بعد انقضاء اليوم الأخير من
    // الميعاد» — where the period must elapse BEFORE the procedure, the procedure may not take place until
    // after its last day has passed.
    //
    // The engine was behaving correctly on the input it was given: hours → eventDate + floor(24/24) = the day
    // AFTER the event. So a lawyer entering the hearing date was told to summon the witness the day after the
    // hearing. Wrong by two days and on the side that forfeits the right — and no review of the ENGINE could
    // ever have caught it, because the engine was not the thing that was wrong. Only reading the rule's own
    // sentence against the field it populates finds this class.
    //
    // `counts_backward` already existed for exactly this shape and two other rules already carry it. This one
    // was simply never asked the question, which is the argument for `notComputable` being a FIELD every rule
    // must answer rather than a note some rules carry.
    period: null,
    notComputable: "counts_backward",
    verification: "primary",
  },
  {
    key: "dubai/d14",
    jurisdiction: "dubai",
    category: "procedural",
    titleEn:
      "Parties may appear in person or by agent. If neither appears the case is struck out, and if 30 days then pass with no application to proceed it is deemed never to have existed",
    titleAr:
      "يحضر الخصوم بأنفسهم أو بوكلاء عنهم، وإذا لم يحضر أي منهم شُطبت الدعوى، فإذا مضى ثلاثون يومًا دون أن يطلب أحد الخصوم السير فيها اعتُبرت كأن لم تكن",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Arts. 52 and 53",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "dubai/d15",
    jurisdiction: "dubai",
    category: "service",
    titleEn:
      "Where personal service proves impossible the judge may order service by the court's electronic portal and newspaper publication — there is no fixed number of prior attempts",
    titleAr:
      "إذا تعذّر الإعلان الشخصي جاز للقاضي المختص أن يأمر بالإعلان عبر البوابة الإلكترونية للمحكمة وبالنشر في إحدى الصحف اليومية، ولا يشترط عدد معيّن من المحاولات السابقة",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 9(3) (see also Arts. 10(2) and 11(4))",
    sourceUrl: CPL_2022,
    period: null,
    verification: "primary",
  },
  {
    key: "dubai/d17",
    jurisdiction: "dubai",
    category: "service",
    // Twin of abudhabi/a2, which carries the reasoning for the shared category and the shared wording.
    // Both entries state ONE federal provision, so every field here except `key` and `jurisdiction` has to
    // change in both of them or in neither.
    titleEn:
      "The period between service and the date fixed for appearance before the Case Management Office or the competent court is 10 working days, reducible to 3 where necessary (24 hours in urgent actions); a short period is not a nullity, but the party served may ask for the hearing to be adjourned to complete it",
    titleAr:
      "ميعاد الحضور أمام مكتب إدارة الدعوى أو المحكمة المختصة عشرة أيام عمل، ويجوز إنقاصه إلى ثلاثة أيام عمل عند الضرورة (وأربع وعشرين ساعة في الدعاوى المستعجلة)، ولا يترتب البطلان على عدم مراعاة هذا الميعاد، وللمعلن إليه أن يطلب تأجيل الجلسة لاستكماله",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 46(1) (see also Art. 46(2)–(4))",
    sourceUrl: CPL_2022,
    period: { value: 10, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "dubai/d18",
    jurisdiction: "dubai",
    category: "service",
    titleEn:
      "A company must keep a registered address in the State for notices; it is served at its branch, or at its head office through its legal representative or a partner",
    titleAr:
      "يجب أن يكون لكل شركة عنوان مسجَّل في الدولة تُرسل إليه الإخطارات والمراسلات، ويتم إعلانها في فرعها أو في مركزها الرئيسي بتسليم الصورة إلى ممثلها القانوني أو أحد الشركاء",
    // Art. 13 survived the 2025 overhaul: Decree-Law 20/2025 replaces Arts. 3, 5, 8, 9, 14, 17, 32, 76, 78,
    // 85, 105, 118, 208, 266 and 275 and inserts Art. 15 bis — 13 is not among them.
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 10(2); Federal Decree-Law No. 32 of 2021 on Commercial Companies, Art. 13(1) (as amended by Federal Decree-Law No. 20 of 2025)",
    sourceUrl: "https://www.moet.gov.ae/companies-legislations",
    // Two instruments, and the single link went to the companies one. Art. 10(2) is the half a litigator
    // actually needs, because it is what governs HOW the company is served once the address exists, and it
    // lives in the Civil Procedure Law already hoisted at the top of this file.
    extraSources: [
      { url: CPL_2022, label: "Federal Decree-Law No. 42 of 2022, Civil Procedure Law (official Arabic text)" },
    ],
    period: null,
    verification: "primary",
  },

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // RENTAL DISPUTES — the Rental Disputes Settlement Centre.
  //
  // Rent is Dubai's highest-volume litigation and all fifteen of the entries above are onshore Civil
  // Procedure Law, so a rental appeal question was answered with `dubai/d1`: 30 days. The real period is
  // 15 (Decree No. 26 of 2013, Art. 18(a)), so the product was handing a landlord or tenant DOUBLE the
  // time they actually have — the direction that loses the right.
  //
  // ⚠️ FILED UNDER DUBAI, WITH A TRACK, RATHER THAN GIVEN ITS OWN TAB — and the reason is worth stating
  // because the Centre genuinely is not a Dubai court. It is attached to the DUBAI LAND DEPARTMENT, and an
  // appeal goes to the Centre's OWN internal Appellate Division rather than to the Dubai Court of Appeal.
  // But a lawyer with a Dubai rental matter looks under Dubai, and a separate tab would assert the emirate
  // has two judiciaries. The taxonomy problem here is division, not emirate, which is exactly what `track`
  // is for.
  //
  // 🔴 NOT SHIPPED, AND THE ABSENCE IS DELIBERATE: a post-judgment reconsideration deadline. The follow-up
  // brief said flatly that no post-judgment challenge exists at the Centre, and the decree supports that —
  // a search of the full Arabic gazette text for النقض, التماس and إعادة النظر returns zero hits, and
  // Art. 14 makes Appellate Division judgments final. But the Centre's OWN live FAQ advertises a
  // reconsideration petition filed "after thirty days from the issuance of the judgment", with the classic
  // CPL grounds. So a route does appear to exist in current practice, reaching the Centre through Art. 19's
  // applicable-sources list rather than through the decree itself. That is sourced from an FAQ page and not
  // from an instrument, so it gets its own sourcing pass before it becomes a rule. Recorded here so the
  // next reader knows it was looked at and left out on purpose — deleting a real deadline because a decree
  // is silent about it would be the same class of error as inventing one.
  // ───────────────────────────────────────────────────────────────────────────────────────────────
  {
    key: "dubai/d19",
    jurisdiction: "dubai",
    category: "filing",
    track: "dubai_rdsc",
    subject: "rental",
    // The half-deposit is in the title rather than the citation because it is not a formality: an appeal
    // filed inside the fifteen days is still inadmissible without it, so a lawyer who knows only the period
    // knows only half the requirement — and the half they are missing needs the client's money.
    titleEn:
      "An appeal against a first-instance judgment of the Rental Disputes Settlement Centre must be filed within 15 days, running from the day after the hearing at which judgment was issued, and is admitted only on depositing half the judgment sum — the appeal goes to the Centre's own Appellate Division, whose judgment is final",
    titleAr:
      "يجب الطعن بالاستئناف في الحكم الابتدائي الصادر من مركز فض المنازعات الإيجارية خلال خمسة عشر يومًا تبدأ من اليوم التالي للجلسة التي صدر فيها الحكم، ولا يُقبل الاستئناف إلا بإيداع نصف المبلغ المحكوم به، ويكون الطعن أمام الدائرة الاستئنافية بالمركز ويكون حكمها نهائيًا",
    citation:
      "Dubai Decree No. 26 of 2013 concerning the Rental Disputes Settlement Centre in the Emirate of Dubai, Art. 18(a) (deposit: Art. 18(b); finality of the Appellate Division: Art. 14)",
    sourceUrl: "https://dlp.dubai.gov.ae/Legislation%20Reference/2013/Decree%2026%20of%202013.html",
    period: { value: 15, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "dubai/d20",
    jurisdiction: "dubai",
    category: "filing",
    track: "dubai_rdsc",
    subject: "rental",
    // Ships BESIDE d19 rather than inside it, because it answers a question that comes first: whether there
    // is an appeal to be filed at all. A calculator that returns a confident date for a judgment that is
    // final by law is worse than one that returns nothing.
    titleEn:
      "A Rental Disputes Settlement Centre judgment in a claim worth less than AED 100,000 is final and cannot be appealed — unless it falls within one of the six exceptions, of which eviction is the first",
    titleAr:
      "يكون الحكم الصادر من مركز فض المنازعات الإيجارية نهائيًا غير قابل للطعن إذا كانت قيمة الدعوى أقل من مائة ألف درهم، ما لم يندرج ضمن إحدى الحالات الست المستثناة وأولها دعاوى الإخلاء",
    citation:
      "Dubai Decree No. 26 of 2013 concerning the Rental Disputes Settlement Centre in the Emirate of Dubai, Art. 17(a) (exceptions: Art. 17(b))",
    sourceUrl: "https://dlp.dubai.gov.ae/Legislation%20Reference/2013/Decree%2026%20of%202013.html",
    period: null,
    verification: "primary",
  },
  {
    key: "dubai/d21",
    jurisdiction: "dubai",
    category: "procedural",
    track: "dubai_rdsc",
    subject: "rental",
    titleEn:
      "Before a rental claim proceeds, the Centre's conciliation stage runs for 15 days from the parties' appearance — the supervising judge may extend it, and more than once",
    titleAr:
      "قبل السير في الدعوى الإيجارية تجري مرحلة التسوية الودية أمام المركز لمدة خمسة عشر يومًا من تاريخ حضور الأطراف، ويجوز للقاضي المشرف مدّها ولو أكثر من مرة",
    citation:
      "Dubai Decree No. 26 of 2013 concerning the Rental Disputes Settlement Centre in the Emirate of Dubai, Art. 10(f)",
    sourceUrl: "https://dlp.dubai.gov.ae/Legislation%20Reference/2013/Decree%2026%20of%202013.html",
    period: { value: 15, unit: "calendar_days" },
    verification: "primary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// DIFC Courts
//
// Governing instrument changed under the product's feet: DIFC Law No. 10 of 2004 was superseded by Dubai
// Law No. (2) of 2025, in force 14 March 2025 (Art. 43: "This Law shall supersede DIFC Law No. (10) of
// 2004, and Dubai Law No. (12) of 2004"). The Rules of the DIFC Courts (RDC) remain in force.
//
// Computation of time is RDC Part 2: periods are CLEAR days (RDC 2.12); a period of 5 days or less excludes
// non-business days (RDC 2.13); a period of 6 days or more counts working and non-working days alike
// (RDC 2.14); and an act due when the Registry is closed is in time on the next day it opens (RDC 2.15).
// ═══════════════════════════════════════════════════════════════════════════════════════════════════

// RDC Part 9 is the service part, and three entries below reach it — f7 and f8 as their own subject, and f2
// because its acknowledgment-of-service period has a different length for service out of the DIFC. Hoisted
// on the same reasoning as CPL_2022 above: the same page reached from three places should be one string.
const RDC_PART_9 = "https://www.difccourts.ae/rules-decisions/rules/part-9";
const RDC_PART_8 = "https://www.difccourts.ae/rules-decisions/rules/part-8";
const RDC_PART_55 = "https://www.difccourts.ae/rules-decisions/rules/part-55";
const RDC_PART_53 = "https://www.difccourts.ae/rules-decisions/rules/part-53";

/**
 * 🔴 THE DIFC COURTS PUBLISH **TWO LIVE PART 44s**, AND THEIR RULE NUMBERS COLLIDE. Read this before citing
 * any appeal rule.
 *
 * "Part 44 Amended Appeals" carries an applicability line on its own page — "These rules will apply to
 * judgments and orders issued on or after 25 May 2017" — and "Part 44 Former Appeals" is still served and
 * still reachable. The same numbers mean different things in each:
 *
 *              AMENDED (this constant)                 FORMER
 *   44.10      appellant's notice, 21 days             adjournment
 *   44.12      parties may not agree to extend         permission without a hearing
 *   44.79      respondent's notice, 21 days            skeleton argument authorities
 *
 * The former part put the appellant's notice at 44.36 and gave it **14 days**, not 21. So a bare citation
 * to "RDC 44.10" is not merely imprecise, it silently picks one of two different rules. Every appeal entry
 * below therefore names the amended part AND its transitional position in the citation text itself, where a
 * reader checking the rule will see it — not in a comment they will never open.
 *
 * ⚠️ AND THE APPLICABILITY LINE ON THAT PAGE IS NOT THE WHOLE TEST — THIS CORPUS STATED IT WRONGLY UNTIL A
 * PRIMARY-SOURCE RE-READ. The citations here used to say the Amended Part applies "to judgments and orders
 * issued on or after 25 May 2017", copied from the page. **Rules of Court Order No. 5 of 2017** supersedes
 * that for anything filed now. Its paragraph 3 puts the Amended Part in force on 25 May 2017 for appeals
 * against judgments or orders issued on or after that date — but its paragraph 5 goes further:
 *
 *     "Effective 1 July 2017, any appeals filed, regardless of when the judgment or order was issued,
 *      will be subject to the Amended Part 44."
 *
 * So the date-of-judgment test the citations carried has had no application to a live filing since 1 July
 * 2017. Stating it invited a lawyer with an older judgment to go looking for the FORMER part — whose
 * appellant's notice is **14 days, not 21** — and to conclude they had less time than they do. A stale
 * qualifier is not a harmless surplus: this one pointed at the more dangerous of two live rules.
 *
 * Paragraph 7 of the same Order is why both parts are still published and why the qualifier cannot simply be
 * dropped: "The online version of the RDC shall include both the Previous Part 44 and the Amended Part 44,
 * as will any future publications of the RDC, until further Order." The ambiguity is permanent by design, so
 * the citation must keep resolving it — it now does so with the rule that actually governs a filing.
 */
const RDC_PART_44_AMENDED = "https://www.difccourts.ae/rules-decisions/rules/part-44-amended-appeals";

const DIFC: readonly BuiltInRule[] = [
  {
    key: "difc/f1",
    jurisdiction: "difc",
    category: "filing",
    titleEn:
      "Proceedings must be commenced within 6 years of the events giving rise to them, unless DIFC law provides otherwise",
    titleAr:
      "يجب رفع الدعوى خلال ست سنوات من تاريخ الوقائع المنشئة لها، ما لم تنص قوانين أو لوائح المركز على خلاف ذلك",
    citation: "Dubai Law No. (2) of 2025 concerning the DIFC Courts, Art. 28 (Limitation Period)",
    sourceUrl:
      "https://dlp.dubai.gov.ae/Legislation%20Reference/2025/Law%20No.%20(2)%20of%202025%20Concerning%20Dubai%20International%20Financial%20Centre%20Courts.html",
    period: { value: 6, unit: "years" },
    verification: "primary",
  },
  {
    key: "difc/f2",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_general",
    // ⚠️ RE-SCOPED, NOT RE-NUMBERED. The 14 days was right and stays right; what was wrong is that it was
    // the ONLY acknowledgment period the corpus held, so it answered for claim types RDC 11.5 does not
    // govern. A probate claim is 28 days under RDC 55.4(2) — now f9 — which is exactly double, and the
    // earlier verification pass flagged a "14 vs 28 contradiction" it could not resolve. There was no
    // contradiction: both are correct, for different claims. Saying which one this is resolves it.
    //
    // ⚠️ Two pointer errors live in the RDC ITSELF and a reader following them will land wrong: RDC 11.6(1)
    // cites "Rule 9.56" for the out-of-DIFC acknowledgment period when the operative rule is 9.57, and RDC
    // 16.10(1) cites "Rule 9.57" for the out-of-jurisdiction DEFENCE period when the operative rule is 9.58
    // (45 days, or 28). Recorded here rather than corrected: this corpus does not get to renumber another
    // court's rulebook, but it can stop a reader concluding our citation is the broken one.
    titleEn:
      "An acknowledgment of service must be filed within 14 days of service of the claim form (28 days if served outside the DIFC or Dubai) — this is the general rule, and a probate claim has its own, longer period",
    titleAr:
      "يجب تقديم الإقرار باستلام صحيفة الدعوى خلال أربعة عشر يومًا من إعلانها (وثمانية وعشرين يومًا إذا تم الإعلان خارج المركز أو خارج دبي)، وهذه هي القاعدة العامة، ولدعاوى تصفية التركات ميعادها الأطول الخاص بها",
    citation:
      "Rules of the DIFC Courts, RDC 11.5 (service out of the DIFC or Dubai: RDC 9.57; probate claims: RDC 55.4(2))",
    sourceUrl: "https://www.difccourts.ae/rules-decisions/rules/part-11",
    // The 28-day limb is RDC 9.57, which is in Part 9, not Part 11 — and 28 days rather than 14 is precisely
    // the case where a reader will want to see the rule for themselves before relying on the longer period.
    extraSources: [
      { url: RDC_PART_9, label: "Rules of the DIFC Courts, Part 9 (service out of the DIFC or Dubai)" },
    ],
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "difc/f3",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_general",
    // ⚠️ THE QUALIFIER IS THE ONE f2 ALREADY CARRIES, AND ITS ABSENCE HERE WAS THE DEFECT. f2 says "this is
    // the general rule, and a probate claim has its own, longer period"; f3 said nothing, so its SHORTER
    // 14-day limb read as universal — and that limb is exactly the one a probate claim does not have. The
    // badge said `difc_general` and a badge does not travel onto `case_deadlines.title` (see `RuleTrack`).
    //
    // Nothing new is asserted and the 28/14 rule itself is untouched. Both halves were read on the DIFC
    // Courts' own site: RDC 16.9 is "The general rule is that the period for filing a defence is: (1) 14
    // days after service of the particulars of claim; or (2) if the defendant files an acknowledgment of
    // service under Part 11, 28 days after service of the particulars of claim", and RDC 55.4(3) is "Rule
    // 16.9 (which provides the period for filing a defence) applies as if the words 'under Part 11' were
    // omitted from rule 16.9(2)". Strike those three words and limb (2) turns on filing an acknowledgment at
    // all — which RDC 55.4(1) makes compulsory in a probate claim — so probate is 28/28 where an ordinary
    // claim is 28/14. That is f10, which ships it as its own entry at `primary`; this qualifier only stops
    // a reader of THIS card reaching the opposite conclusion.
    titleEn:
      "A defence must be filed within 28 days of service of the particulars of claim where an acknowledgment of service was filed, otherwise within 14 days — this is the general rule, and in a probate claim the shorter limb never applies",
    titleAr:
      "يجب تقديم مذكرة الدفاع خلال ثمانية وعشرين يومًا من إعلان بيانات الدعوى إذا سبق تقديم الإقرار بالاستلام، وإلا فخلال أربعة عشر يومًا، وهذه هي القاعدة العامة، أما في دعاوى تصفية التركات فلا يسري الميعاد الأقصر",
    citation:
      "Rules of the DIFC Courts, RDC 16.9 (extensions by agreement: RDC 16.11; probate claims: RDC 55.4(3))",
    sourceUrl: "https://www.difccourts.ae/rules-decisions/rules/part-16",
    period: { value: 28, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "difc/f4",
    jurisdiction: "difc",
    category: "filing",
    titleEn:
      "A claimant may not apply for immediate judgment until the defendant has filed an acknowledgment of service or a defence, unless the Court permits",
    titleAr:
      "لا يجوز للمدعي طلب الحكم الفوري قبل أن يقدم المدعى عليه إقرارًا بالاستلام أو مذكرة دفاع، ما لم تأذن المحكمة بغير ذلك",
    citation: "Rules of the DIFC Courts, RDC 24.4 (notice of the hearing: RDC 24.6)",
    sourceUrl: "https://www.difccourts.ae/rules-decisions/rules/part-24",
    period: null,
    verification: "primary",
  },
  {
    key: "difc/f5",
    jurisdiction: "difc",
    category: "procedural",
    titleEn:
      "Witness statements are served as the Court directs in the individual case — the Rules fix no standard period before trial",
    titleAr:
      "تُتبادل أقوال الشهود وفق ما تأمر به المحكمة في كل دعوى على حدة، ولا تحدد اللائحة مدة ثابتة قبل المحاكمة",
    citation: "Rules of the DIFC Courts, RDC 29.39–29.40 (Evidence)",
    sourceUrl: "https://www.difccourts.ae/rules-decisions/rules/part-29",
    period: null,
    verification: "primary",
  },
  {
    key: "difc/f6",
    jurisdiction: "difc",
    category: "procedural",
    titleEn:
      "Production of documents happens within the time the Court orders — the Rules prescribe no fixed period",
    titleAr: "يتم إبراز المستندات خلال المدة التي تأمر بها المحكمة، ولا تحدد اللائحة مدة ثابتة",
    citation: "Rules of the DIFC Courts, RDC Part 28 (Production of Documents), in particular RDC 28.15, 28.16, 28.20, 28.26",
    sourceUrl: "https://www.difccourts.ae/rules-decisions/rules/part-28",
    period: null,
    verification: "primary",
  },
  {
    key: "difc/f7",
    jurisdiction: "difc",
    category: "service",
    titleEn:
      "Permission is NOT required to serve process outside the DIFC; the serving party must comply with the law of the place of service",
    titleAr:
      "لا يلزم إذن المحكمة للإعلان خارج مركز دبي المالي العالمي، ويقع على الطرف القائم بالإعلان الالتزام بقواعد الإعلان في مكان إجرائه",
    citation: "Rules of the DIFC Courts, RDC 9.53–9.55",
    sourceUrl: RDC_PART_9,
    period: null,
    verification: "primary",
  },
  {
    key: "difc/f8",
    jurisdiction: "difc",
    category: "service",
    titleEn:
      "The Court may permit service by an alternative method where there is good reason; no minimum number of failed attempts is required",
    titleAr:
      "يجوز للمحكمة أن تأذن بالإعلان بطريقة بديلة متى وُجد سبب وجيه، ولا يشترط عدد معيّن من محاولات الإعلان الفاشلة",
    citation: "Rules of the DIFC Courts, RDC 9.31–9.33",
    sourceUrl: RDC_PART_9,
    period: null,
    verification: "primary",
  },

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // PROBATE. Its own Part, its own periods, and until now no entry at all — so a probate defendant was
  // being handed f2's general 14 days when the real figure is 28, and the same again on the defence.
  // Both are read from RDC Part 55's own text.
  // ───────────────────────────────────────────────────────────────────────────────────────────────
  {
    key: "difc/f9",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_probate",
    // TWO TRIGGERS, and which one applies is decided by the claim form rather than by the defendant: 55.4(2)
    // (a) runs from service of the PARTICULARS where the claim form says particulars are to follow, and (b)
    // from service of the CLAIM FORM in any other case. The engine takes one event date, so the title has to
    // say which event the lawyer should be entering.
    titleEn:
      "In a probate claim the period for filing an acknowledgment of service is 28 days — running from service of the particulars of claim where the claim form states that particulars are to follow, and otherwise from service of the claim form",
    titleAr:
      "في دعاوى تصفية التركات يكون ميعاد إيداع الإقرار بالاستلام ثمانية وعشرين يومًا، تبدأ من تاريخ إعلان بيانات الدعوى إذا نصّت صحيفة الدعوى على أن البيانات ستُقدَّم لاحقًا، وإلا فمن تاريخ إعلان صحيفة الدعوى",
    citation:
      "Rules of the DIFC Courts, RDC 55.4(2)(a)–(b) (scope — 'probate claim' as defined by RDC 55.1(2)(a); no default judgment: RDC 55.11(1))",
    sourceUrl: RDC_PART_55,
    period: { value: 28, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "difc/f10",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_probate",
    // The consequence of a single omitted phrase. RDC 55.4(3) applies rule 16.9 "as if the words 'under Part
    // 11' were omitted from rule 16.9(2)" — and those three words are the condition that would otherwise
    // shorten the defence to 14 days where no Part 11 acknowledgment was filed. Strike them and both limbs
    // of a probate claim are 28, so probate is 28/28 where an ordinary claim is 28/14.
    titleEn:
      "In a probate claim the period for filing a defence is 28 days — RDC 55.4(3) applies the general defence rule as if the words 'under Part 11' were omitted, so the shorter 14-day limb never applies",
    titleAr:
      "في دعاوى تصفية التركات يكون ميعاد إيداع مذكرة الدفاع ثمانية وعشرين يومًا، إذ تُطبَّق القاعدة العامة للدفاع بعد حذف عبارة «بموجب الجزء 11»، فلا يسري الميعاد الأقصر البالغ أربعة عشر يومًا",
    citation: "Rules of the DIFC Courts, RDC 55.4(3) read with RDC 16.9(2)",
    sourceUrl: RDC_PART_55,
    period: { value: 28, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "difc/f11",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_part8",
    titleEn:
      "Under the Part 8 alternative procedure the defendant must file an acknowledgment of service in Form P8/02 not more than 14 days after service of the claim form, and serve it on the claimant and any other party",
    titleAr:
      "في الإجراء البديل المنصوص عليه في الجزء 8 يجب على المدعى عليه أن يودع الإقرار بالاستلام على النموذج P8/02 خلال مدة لا تجاوز أربعة عشر يومًا من إعلان صحيفة الدعوى، وأن يعلنه إلى المدعي وإلى كل طرف آخر",
    citation: "Rules of the DIFC Courts, RDC 8.13(1)–(2) (contents: RDC 8.14)",
    sourceUrl: RDC_PART_8,
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // APPEALS. The corpus had NO DIFC appeal period at all, so a lawyer asking the most common appellate
  // question got nothing — or, worse, reached for the onshore 30 days from a neighbouring tab.
  //
  // ⚠️ Every citation here names the AMENDED part and the Order No. 5 of 2017 transitional that actually
  // governs a live filing — NOT the date-of-judgment line printed on the page, which has had no application
  // since 1 July 2017. See RDC_PART_44_AMENDED above:
  // the former part is still published and uses the same numbers for different rules, with a 14-day
  // appellant's notice at 44.36.
  // ───────────────────────────────────────────────────────────────────────────────────────────────
  {
    key: "difc/f12",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_general",
    // ⚠️ THE 21 DAYS IS A DEFAULT, NOT A FIXED LIMIT, and the distinction is the whole rule: 44.10(1) gives
    // the lower Court the first word, and the 21 days in 44.10(2) applies only "where the lower Court makes
    // no such direction". A calculator that presents 21 as the answer without saying so will be wrong
    // whenever a direction was given — which is precisely the case a lawyer is least likely to re-check.
    //
    // 44.12 is stated here rather than as its own card because it is a qualification on THIS period, not a
    // separate obligation: the parties cannot contract out of it, though 44.13 shows the Court itself may
    // still extend on an application that explains the delay.
    //
    // ⚠️ THE TRACK SAYS `difc_general` AND THE TITLE NOW SAYS SO TOO, because the badge does not travel onto
    // `case_deadlines.title` (see `RuleTrack`) and 21 days beside 14 with nothing to tell them apart is the
    // failure that field exists to prevent. The scope is quoted from Part 44 itself: RDC 44.3 reads "This
    // Part is subject to any Rule, enactment or Practice Direction which sets out special provisions with
    // regard to any particular category of appeal" — read on difccourts.ae — and Part 53 is such a special
    // provision, putting the appellant's notice on an appeal from the Small Claims Tribunal at 14 days,
    // filed at the LOWER court (RDC 53.107, shipped here as f14 at `primary`). So this is the general
    // appellate route and not the SCT one.
    //
    // ⚠️ AND THE SAME SENTENCE IS DELIBERATELY NOT ADDED TO f13. There, the equivalent claim would be that a
    // RESPONDENT on an SCT appeal is likewise outside Part 44, and this corpus cannot source it.
    //
    // 🔴 THE REASON GIVEN HERE WAS WRONG AND A PRIMARY-SOURCE RE-READ CORRECTED IT. This block used to say
    // Part 53 "contains no respondent's period at all, so 44.3 has nothing specific to yield to". It does
    // contain one: RDC 53.117 requires the Court of First Instance to send "directions for the filing of the
    // respondent's submissions in opposition, usually within 7 days of the order granting permission to
    // appeal". The right answer was reached for a reason that was not true — which is worth recording,
    // because a conclusion that survives on a false premise will not survive the next edit to it.
    //
    // What is actually unsettled is narrower: whether 53.117(2)'s "submissions in opposition" and a 44.79
    // "respondent's notice" are the same document. Part 44 treats them as different things (44.14 is
    // pre-permission opposition; 44.75-44.86 is the respondent's notice), yet 53.117(2) borrows
    // 44.80(2)(a)'s trigger and sits at 44.73's place in the timeline. Neither Part mentions the other. So
    // the sentence stays off f13 — an unsourced negative on a card that outlives its screen is exactly what
    // this file refuses to ship — and f13 is safe without it, because its opening "Where the Court gives no
    // direction" is RDC 44.79(1)'s own residual and yields to a court-directed period on its face.
    titleEn:
      "Where the lower Court gives no direction, the appellant's notice must be filed within 21 days after the date of the decision — permission to appeal is required, and the parties may not agree to extend this time, though the Court may extend it on an application explaining the delay. Part 44 is subject to any special provision for a particular category of appeal (RDC 44.3), so this is not the period for an appeal from the Small Claims Tribunal",
    titleAr:
      "إذا لم تُصدر محكمة أول درجة توجيهًا بمدة أخرى، وجب إيداع صحيفة الاستئناف خلال واحد وعشرين يومًا من تاريخ صدور القرار، ويلزم الإذن بالاستئناف، ولا يجوز للأطراف الاتفاق على مدّ هذا الميعاد، وإن جاز للمحكمة مدّه بناءً على طلب يوضّح سبب التأخير. وتخضع أحكام الجزء 44 لأي نص خاص بفئة معيّنة من الطعون (القاعدة 44.3)، فلا يسري هذا الميعاد على الطعن في أحكام محكمة الدعاوى الصغيرة",
    citation:
      "Rules of the DIFC Courts, Part 44 (Amended Appeals — in force 25 May 2017; effective 1 July 2017 every appeal filed is subject to it regardless of when the judgment or order was issued, Rules of Court Order No. 5 of 2017), RDC 44.10(2) (permission required: RDC 44.5; no agreement to extend: RDC 44.12; application out of time: RDC 44.13; this Part yields to special provisions: RDC 44.3)",
    sourceUrl: RDC_PART_44_AMENDED,
    period: { value: 21, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "difc/f13",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_general",
    // The anchor is NOT service of the appellant's notice in the ordinary case. RDC 44.80 splits it: where
    // permission is not required the clock starts on service of the appellant's notice (44.80(1)), but in
    // "all other cases" — and permission is required for most DIFC appeals under 44.5 — it starts either when
    // the respondent RECEIVES the order giving permission (44.80(2)(a)) OR when they receive notification
    // that the permission application and the appeal are to be heard together (44.80(2)(b)).
    //
    // ⚠️ 44.80(2)(b) WAS MISSING FROM BOTH TITLES UNTIL A PRIMARY-SOURCE RE-READ, and it is the limb that
    // matters most when it applies. In a rolled-up hearing NO order giving permission is ever received, so a
    // respondent working from the old text found no trigger matching their situation and would wait for a
    // document that never arrives. A missing trigger is a wrong start date, which is a wrong deadline — the
    // same class of defect as a wrong period, and harder to notice because the number on the card is right.
    //
    // ⚠️ AND WHY THE OPENING CONDITIONAL IS LOAD-BEARING, NOT DECORATION. RDC 53.117 requires the Court of
    // First Instance, on an appeal from the Small Claims Tribunal, to send "directions for the filing of the
    // respondent's submissions in opposition, usually within 7 days of the order granting permission to
    // appeal". Whether that is the same instrument as a 44.79 respondent's notice is NOT settled by either
    // Part, and this corpus does not guess — but it does not need to, because 44.79(1) already yields to
    // "such period as may be directed by the Court". "Where the Court gives no direction" states the
    // residual, so the card cannot tell a respondent they have 21 days in a case where the Court has
    // directed 7. Do not delete that clause to shorten the sentence.
    titleEn:
      "Where the Court gives no direction, a respondent's notice must be filed within 21 days after the date fixed by RDC 44.80 — where permission to appeal is not required, the date the respondent is served with the appellant's notice; in all other cases, the date the respondent receives a copy of the order giving permission to appeal, or the date they receive notification that the application for permission to appeal and the appeal itself are to be heard together",
    titleAr:
      "إذا لم تُصدر المحكمة توجيهًا بمدة أخرى، وجب إيداع مذكرة المستأنف ضده خلال واحد وعشرين يومًا من التاريخ المحدد في القاعدة 44.80، وهو: تاريخ إعلانه بصحيفة الاستئناف إذا كان الإذن بالاستئناف غير لازم؛ وفي غير ذلك من الأحوال تاريخ تسلّمه صورة الأمر الصادر بالإذن بالاستئناف، أو تاريخ تسلّمه إخطارًا بأن طلب الإذن بالاستئناف والاستئناف ذاته سيُنظران معًا",
    citation:
      "Rules of the DIFC Courts, Part 44 (Amended Appeals — in force 25 May 2017; effective 1 July 2017 every appeal filed is subject to it regardless of when the judgment or order was issued, Rules of Court Order No. 5 of 2017), RDC 44.79(2) read with RDC 44.80(1), RDC 44.80(2)(a) and RDC 44.80(2)(b)",
    sourceUrl: RDC_PART_44_AMENDED,
    period: { value: 21, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "difc/f14",
    jurisdiction: "difc",
    category: "filing",
    track: "difc_sct",
    // A different Part, a different period, and a filing location that catches people out: the notice goes
    // in AT THE LOWER COURT, not at the appeal court. Part 53 governs appeals from the Small Claims
    // Tribunal, so none of Part 44's periods apply here.
    //
    // ⚠️ DELIBERATELY NOT SHIPPED ALONGSIDE THIS: a FIXED respondent's period for an SCT appeal. Part 53
    // runs 53.1-53.118 (span accounted for rule by rule, not inferred from a failed search) and fixes none.
    // What it does have is 53.117(2): the Court of First Instance sends "directions for the filing of the
    // respondent's submissions in opposition, usually within 7 days of the order granting permission to
    // appeal" — a description of what the Court usually directs, not a period anyone can count on. Nor is
    // there any Part 53 analogue of 44.12, so the no-agreement bar must not be carried across by analogy.
    // Both are absences that were checked for, not gaps nobody looked at.
    //
    // 🔴 QUOTE THE QUALIFIER OR DO NOT QUOTE THIS AT ALL. Two downstream restatements of this comment — the
    // f12 cross-reference block and the check script's scope exemption — compressed it to "Part 53 contains
    // NO respondent's period at all" and dropped 53.117(2) entirely. Both then reasoned from that to "RDC
    // 44.3 has nothing specific to yield to", which does not follow once 53.117(2) is back in view. The
    // conclusion happened to survive; the reason did not. A restatement that loses the exception is how an
    // accurate note becomes a false premise two files away.
    titleEn:
      "On an appeal from the Small Claims Tribunal the appellant's notice must be filed at the lower court within 14 days after the date of the decision appealed — permission to appeal is required and is applied for in Form P53/02",
    titleAr:
      "في الاستئناف المرفوع عن أحكام محكمة الدعاوى الصغيرة تُودع صحيفة الاستئناف لدى المحكمة مصدرة القرار خلال أربعة عشر يومًا من تاريخ القرار المستأنف، ويلزم الإذن بالاستئناف ويُطلب على النموذج P53/02",
    citation:
      "Rules of the DIFC Courts, RDC 53.107 (permission: RDC 53.89 and RDC 53.91; reserved reasons: RDC 53.108)",
    sourceUrl: RDC_PART_53,
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// ADGM Courts
//
// The instrument the mock cited — "ADGM Courts Rules 2015" — has never existed. The real one is the ADGM
// Court Procedure Rules 2016 (enacted 30 May 2016, re-issued 17 October 2025), made under s.187 of the ADGM
// Courts, Civil Evidence, Judgments, Enforcement and Judicial Appointments Regulations 2015.
//
// Almost every ADGM entry here is a Practice Direction paragraph read together with the rule it was made
// under, so the two documents below are each reached from several entries and are hoisted for the same
// reason as CPL_2022. Both are the 17 October 2025 re-issues, which is the currency the citations claim.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════
const ADGM_CPR_2016 =
  "https://assets.adgm.com/download/assets/ADGM+Courts+Procedure+Rules+2016+-+17102025.pdf/1e4cdd0c45c011efa7762ac4d0cba84b";
const ADGM_PD2 =
  "https://assets.adgm.com/download/assets/Practice+Direction+2+-+Commercial+and+Civil+Claims+-+17102025.pdf/5c82008e45ca11efa420ae00860b11ec";

// Used by the extraSources of every entry whose citation names the Rules but whose own link goes to a
// Practice Direction. The label names the instrument, not the paragraph, because it is the document the
// reader is being sent to.
const ADGM_CPR_2016_SOURCE: { url: string; label: string } = {
  url: ADGM_CPR_2016,
  label: "ADGM Court Procedure Rules 2016 (re-issued 17 October 2025)",
};

const ADGM: readonly BuiltInRule[] = [
  {
    key: "adgm/g1",
    jurisdiction: "adgm",
    category: "filing",
    titleEn:
      "Proceedings begin with a claim form stating the final orders sought and containing particulars of the claimant's case in numbered paragraphs (there is no separate Statement of Claim)",
    titleAr:
      "تبدأ الدعوى بصحيفة تتضمن الطلبات الختامية وبيانات دعوى المدعي في فقرات مرقّمة، ولا يوجد في السوق العالمي مستند مستقل باسم «صحيفة الادعاء»",
    citation:
      "ADGM Court Procedure Rules 2016, r. 27(3), read with ADGM Courts Practice Direction 2 (Commercial and Civil Claims), para 2.2",
    sourceUrl: ADGM_PD2,
    // The operative requirement is r. 27(3); PD 2 para 2.2 only elaborates it. Linking the Practice Direction
    // alone sent the reader to the gloss and not to the rule.
    extraSources: [ADGM_CPR_2016_SOURCE],
    period: null,
    verification: "primary",
  },
  {
    key: "adgm/g2",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_commercial_civil",
    // ⚠️ THE PARENTHETICAL THAT USED TO END THIS TITLE — "(7 days in Small Claims, 21 on the Fast Track)" —
    // IS GONE, AND ITS REMOVAL IS THE POINT OF THIS ENTRY, NOT A TIDY-UP. Two of the five other periods were
    // named there; three were not, and the ones that were had no rule of their own to calculate from. A
    // parenthetical is not a rule: the badge said 28, the calculator computed 28, and `Add to case` wrote 28
    // onto the matter no matter which Division the lawyer was actually in. Each of the five now has its own
    // entry (g7–g11), so the corpus states them where they can be computed rather than mentioned where they
    // cannot.
    //
    // The remaining scope words are load-bearing and must not be trimmed back into a bare statement of the
    // period. r. 44(1) disapplies the WHOLE of rule 44 to the Small Claims, Employment and Real Property
    // Divisions (naming Parts 37, 38 and 41), r. 35(1) carries a parallel disapplication that additionally
    // names Part 40, and r. 44(2)'s own tail excludes a Fast Track claim "to which Rule 328 applies". So 28
    // days is the Commercial and Civil standard track and nothing else.
    titleEn:
      "In the Commercial and Civil Division a defence must be filed and served within 28 days of service of the claim — the period does not apply to the Small Claims, Employment or Real Property Divisions, nor to a Fast Track claim, each of which has its own",
    titleAr:
      "أمام دائرة المنازعات التجارية والمدنية يجب تقديم مذكرة الدفاع وإعلانها خلال ثمانية وعشرين يومًا من إعلان الدعوى، ولا يسري هذا الميعاد على دائرة الدعاوى الصغيرة أو دائرة المنازعات العمالية أو دائرة المنازعات العقارية ولا على دعاوى المسار السريع، ولكلٍّ منها ميعادها الخاص",
    // ⚠️ CITATION CORRECTED IN THE OPPOSITE DIRECTION TO THE ONE THE FOLLOW-UP BRIEF PRESCRIBED, and the
    // correction is recorded rather than quietly applied because the brief was confident and wrong.
    //
    // It said this entry's pointers to r. 35(3) and r. 37(2) were both wrong and that the right authorities
    // were r. 311(1) and r. 328(1). A re-read of rule 35 in the Rules' own text says otherwise: r. 35 is
    // headed "Answering a claim", the 28-day text genuinely sits at paragraph (3) — not (2) or (4) — and
    // limb (c) names "a defence, together with any counterclaim, if the defendant disputes the whole of the
    // claim" expressly. r. 35(3) was right all along and stays.
    //
    // r. 37(2) really is wrong, but for a different reason than the brief gave, and the reason matters more
    // than the fix: r. 37 is headed "Period for filing and serving acknowledgment of service" and sets 14
    // days. Citing it for a DEFENCE period is a category error, not a numbering slip — it points a reader at
    // a real rule about a different document. It is dropped here and now has its own entry at g12, where it
    // is true.
    //
    // r. 311(1) and r. 328(1) were never authorities for THIS period. They are the Small Claims and Fast
    // Track periods, which is why they now carry g7 and g8 instead of being appended to a citation for a
    // rule they do not govern.
    citation:
      "ADGM Court Procedure Rules 2016, r. 44(2) read with r. 35(3) (scope of the period: r. 44(1), r. 35(1))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 28, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g3",
    jurisdiction: "adgm",
    category: "filing",
    // ⚠️ THIS ENTRY USED TO CARRY THREE PERIODS IN ONE PARENTHETICAL AND COULD CALCULATE ONLY THE FIRST, and
    // one of the three was not even this rule. "(7 days for a case-management or interim order; 14 days from
    // the Small Claims Division)" mixed r. 206(2)(a) — a real limb of this rule — with r. 205(6), which is an
    // appeal to a DIFFERENT COURT: r. 205(1) sends a Small Claims or short-term-lease appeal to the Commercial
    // and Civil Division of the Court of First Instance, not to the Court of Appeal, and r. 205(3) bars any
    // onward appeal to the Court of Appeal at all. Rule 206's own title says so too, excluding both categories
    // in terms. So the parenthetical named the right number beside the wrong forum.
    //
    // 🔴 AND IT WAS MISSING A LIMB THE RE-READ FOUND: r. 206(2)(b) gives only 10 days where the order refuses
    // permission to apply for JUDICIAL REVIEW. A two-limb model silently hands that appellant 21 days — an
    // overstatement of eleven days, in the direction that loses the right. It is now g14.
    //
    // Each limb is now its own entry so each can be computed: g13 (7 days, case management or interim), g14
    // (10 days, judicial review), g15 (7 days, renewed application after refusal, r. 206(4)) and g16/g17 for
    // the r. 205 route. This entry keeps r. 206(2)(c), the residual "in any other case".
    titleEn:
      "Permission to appeal to the Court of Appeal must be applied for within 21 days after the date the order or judgment was made, in any case other than a case-management or interim order or a refusal of permission to apply for judicial review — this route does not run from the Small Claims Division or from a short-term residential lease claim",
    titleAr:
      "يجب تقديم طلب الإذن بالاستئناف أمام محكمة الاستئناف خلال واحد وعشرين يومًا من تاريخ صدور الأمر أو الحكم، وذلك في غير أوامر إدارة الدعوى والأوامر الوقتية وغير رفض الإذن بطلب المراجعة القضائية، ولا يسري هذا الطريق على أحكام دائرة الدعاوى الصغيرة ولا على دعاوى الإيجار السكني قصير الأجل",
    citation:
      "ADGM Court Procedure Rules 2016, r. 206(2)(c) (permission always required: r. 206(1); where order and judgment differ in date: r. 206(3); excluded appeals: r. 205)",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 21, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g4",
    jurisdiction: "adgm",
    category: "procedural",
    titleEn:
      "The Court lists an initial case management conference within 14 days of the close of pleadings; each party must file its directions questionnaire not less than 3 clear days before it",
    titleAr:
      "تحدد المحكمة أول جلسة لإدارة الدعوى خلال أربعة عشر يومًا من إقفال باب المذكرات، وعلى كل طرف إيداع استمارة التوجيهات قبل الجلسة بثلاثة أيام كاملة على الأقل",
    citation:
      "ADGM Courts Practice Direction 2 (Commercial and Civil Claims), para 2.44, made under ADGM Court Procedure Rules 2016, r. 79 and Part 12",
    sourceUrl: ADGM_PD2,
    // A Practice Direction has force only through the rule it was made under, and this entry cites both. The
    // 14 days is a computed date, so a reader checking it needs r. 79 and Part 12 as well as para 2.44.
    extraSources: [ADGM_CPR_2016_SOURCE],
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g5",
    jurisdiction: "adgm",
    category: "service",
    titleEn:
      "Electronic filing through the ADGM eCourts Platform is mandatory, and documents other than a claim form are served through the Platform where the recipient has access",
    titleAr:
      "الإيداع الإلكتروني عبر منصة المحاكم الإلكترونية لسوق أبوظبي العالمي إلزامي، وتُعلن المستندات عدا صحيفة الدعوى عبر المنصة متى كان للمُعلن إليه حق الوصول إليها",
    citation:
      "ADGM Court Procedure Rules 2016, r. 13(1), r. 15(9), r. 15(3)(f) and r. 16B; ADGM Courts Practice Direction 6 (Service of Documents), section D",
    sourceUrl:
      "https://assets.adgm.com/download/assets/Practice+Direction+6+-+Service+of+Documents+-+17102025.pdf/56f07fd845ca11ef8b36024ee1b41222",
    // Four of the five provisions cited here are Rules, not Practice Direction 6, and it is the Rules that
    // make electronic filing mandatory rather than merely describe how it is done.
    extraSources: [ADGM_CPR_2016_SOURCE],
    period: null,
    verification: "primary",
  },
  {
    key: "adgm/g6",
    jurisdiction: "adgm",
    category: "procedural",
    titleEn:
      "The Small Claims Division hears claims of US$100,000 or less excluding interest and costs; it is a Division, not a track, and excludes employment claims",
    titleAr:
      "تختص دائرة الدعاوى الصغيرة بالمطالبات التي لا تتجاوز مائة ألف دولار أمريكي دون احتساب الفوائد والمصروفات، وهي دائرة لا مسار إجرائي، ولا تختص بالمنازعات العمالية",
    citation:
      "Divisions and Jurisdiction (Court of First Instance) Rules 2015, r. 4(2)(c), read with ADGM Courts Practice Direction 3 (Small Claims), para 3.1; procedure at ADGM Court Procedure Rules 2016, Part 37",
    sourceUrl:
      "https://assets.adgm.com/download/assets/Divisions+and+Jurisdiction+%28Court+of+First+Instance%29+Rules+2015+-+17102025.pdf/18e1355a45b811ef9467aea60603587f",
    // ⚠️ STILL INCOMPLETE, and knowingly so. This entry cites THREE instruments and can now link two: the
    // Divisions and Jurisdiction Rules (the US$100,000 ceiling) and the Court Procedure Rules (Part 37, the
    // procedure). Practice Direction 3 (Small Claims), which para 3.1 comes from, has no URL anywhere in this
    // file, and a plausible-looking assets.adgm.com link guessed from the shape of the other two would be
    // exactly the fabrication this corpus was rewritten to remove. Add it only once it has been fetched.
    extraSources: [ADGM_CPR_2016_SOURCE],
    period: null,
    verification: "primary",
  },

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // THE FIVE RESPONSE PERIODS THE CORPUS DID NOT HAVE, plus the acknowledgment of service.
  //
  // Until these existed the product answered "how long do I have to respond at ADGM?" with a single
  // number — 28 days, from g2 — for every defendant in every Division. r. 44(1) disapplies that period to
  // three of them outright and r. 44(2) excludes the Fast Track, so the true answer ranges from 7 days to
  // 28 and the shipped one was the longest. For a short-term residential lease tenant it overstated the
  // time available FOURFOLD.
  //
  // Every period below was read from the Rules' own text in the 17 October 2025 re-issue. All of them run
  // from SERVICE on the defendant, and all are clear days under r. 6(1).
  // ───────────────────────────────────────────────────────────────────────────────────────────────
  {
    key: "adgm/g7",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_small_claims",
    titleEn:
      "In the Small Claims Division a defendant must respond within 7 days after being served with the claim — by an admission, a defence with any counterclaim, or an application disputing the Court's jurisdiction",
    titleAr:
      "أمام دائرة الدعاوى الصغيرة يجب على المدعى عليه أن يردّ خلال سبعة أيام من إعلانه بالدعوى، إما بإقرار بالمسؤولية أو بمذكرة دفاع مع أي دعوى مقابلة أو بطلب المنازعة في اختصاص المحكمة",
    citation: "ADGM Court Procedure Rules 2016, r. 311(1) (counterclaims: r. 311(2))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 7, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g8",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_fast_track",
    titleEn:
      "In a case placed on the Fast Track a defendant must file and serve an answer within 21 days after being served with the claim form",
    titleAr:
      "في الدعوى المحالة إلى المسار السريع يجب على المدعى عليه أن يودع ردّه ويعلنه خلال واحد وعشرين يومًا من إعلانه بصحيفة الدعوى",
    citation: "ADGM Court Procedure Rules 2016, r. 328(1)",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 21, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g9",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_employment",
    titleEn:
      "In the Employment Division a defendant must respond within 14 days after being served with the claim — by an admission, a defence with any counterclaim, or an application disputing the Court's jurisdiction",
    titleAr:
      "أمام دائرة المنازعات العمالية يجب على المدعى عليه أن يردّ خلال أربعة عشر يومًا من إعلانه بالدعوى، إما بإقرار بالمسؤولية أو بمذكرة دفاع مع أي دعوى مقابلة أو بطلب المنازعة في اختصاص المحكمة",
    citation: "ADGM Court Procedure Rules 2016, r. 317(1) (counterclaims: r. 317(2))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g10",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_real_property",
    titleEn:
      "In the Real Property Division a defendant must respond within 21 days after being served with the claim — but a short-term residential lease claim has its own, shorter period",
    titleAr:
      "أمام دائرة المنازعات العقارية يجب على المدعى عليه أن يردّ خلال واحد وعشرين يومًا من إعلانه بالدعوى، على أن لدعاوى الإيجار السكني قصير الأجل ميعادًا أقصر خاصًّا بها",
    citation: "ADGM Court Procedure Rules 2016, r. 338(1) (short-term residential leases: r. 338(2))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 21, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g11",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_real_property",
    // The shortest response period at ADGM, and the one the old single-figure entry overstated by three
    // weeks. r. 338(3) lets the parties agree — or the defendant ask the Court — for up to 7 more days, and
    // anything beyond that needs an application under r. 338(4); an extension that is available on request
    // is not the same as time you already have, so the period stays 7 and the extension is stated in words.
    titleEn:
      "In a short-term residential lease claim in the Real Property Division a defendant must respond within 7 days after being served — the parties may agree, or the defendant may ask the Court, to extend this by up to 7 further days, and anything beyond that needs an application",
    titleAr:
      "في دعوى الإيجار السكني قصير الأجل أمام دائرة المنازعات العقارية يجب على المدعى عليه أن يردّ خلال سبعة أيام من إعلانه بالدعوى، ويجوز للأطراف الاتفاق على مدّ الميعاد سبعة أيام أخرى على الأكثر أو أن يطلب المدعى عليه ذلك من المحكمة، وما جاوز ذلك لا يكون إلا بطلب يُقدَّم إليها",
    citation: "ADGM Court Procedure Rules 2016, r. 338(2) (extensions: r. 338(3)–(4))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 7, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g12",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_commercial_civil",
    // This is the rule g2 used to cite for a DEFENCE period. It is a real rule about a real document, and
    // now it sits where it is true. r. 37(1) excludes a claim the claimant proposes for the Fast Track.
    //
    // ⚠️ THE DIVISION IS NOW IN THE TITLE, AND IT IS A ONE-STEP READING RATHER THAN SOMETHING r. 37 SAYS.
    // State the step, because a reader checking r. 37(2) will not find the words "Commercial and Civil"
    // there: rule 37 has no operative content of its own beyond a number. It supplies the period for the
    // acknowledgment that rr. 35(2) and 36(2) require, and BOTH of those open with the same disapplication
    // g2's scope rests on — "This Rule does not apply to a claim form filed in the Small Claims Division to
    // which Part 37 applies, or to a claim form filed in the Employment Division to which Part 38 applies,
    // or to a claim form filed in the Real Property Division to which Part 41 applies" (rr. 35(1), 36(1),
    // read from the Rules' own text). r. 37(1) then removes the Fast Track, whose acknowledgment is 7 days
    // under r. 326(1)(a). What is left is the Commercial and Civil standard track.
    //
    // The title says "the rules that require it do not apply" rather than "no acknowledgment is required
    // there", deliberately: the first is what the instrument states, the second is a negative about Parts
    // 37, 38 and 41 that would need those Parts read end to end to assert.
    //
    // ✅ THE DIVISION LABEL IS NO LONGER A ONE-STEP READING — IT IS SOURCED. The paragraph above used to end
    // there, leaving "In the Commercial and Civil Division" as an inference this file made and no instrument
    // stated. A primary-source pass closed it: ADGM Courts Practice Direction 2 is titled COMMERCIAL AND
    // CIVIL CLAIMS on its own cover, and its §2.7 restates the 14 days in terms ("Subject to paragraph 2.10
    // below, the Rules require that a defendant must file and serve an acknowledgement of service within 14
    // days after service of the claim form"), with §2.10 restating the 7 days for a claimant-proposed Fast
    // Track case. An official instrument whose SUBJECT is Commercial and Civil Claims states both periods,
    // so the attribution is now the instrument's, not ours. The citation names it.
    //
    // ⚠️ AND THE EXCLUSION LIST USED TO READ AS EXHAUSTIVE WHEN IT IS NOT. This comment already knew that
    // "Judicial review, for one, has its own acknowledgment at r. 223 with a 21-day period" — and the TITLE
    // did not say so, which is the only place a lawyer reads. r. 227(2) is flat: "Rule 37 does not apply to
    // a claim under this Part." A reader who took the three Divisions plus the Fast Track as the complete
    // set of exceptions would apply 14 days to a judicial-review claim that has 21. Knowing a carve-out in a
    // comment while the durable title omits it is the same failure as not knowing it.
    titleEn:
      "In the Commercial and Civil Division an acknowledgment of service must be filed and served within 14 days after service of the claim form — the rules that require it do not apply in the Small Claims, Employment or Real Property Divisions, a claim the claimant proposes for the Fast Track has its own 7-day period, and on a claim for judicial review Rule 37 does not apply and the acknowledgment must be filed not more than 21 days after service of the claim form",
    titleAr:
      "أمام دائرة المنازعات التجارية والمدنية يجب إيداع الإقرار باستلام صحيفة الدعوى وإعلانه خلال أربعة عشر يومًا من تاريخ إعلان الصحيفة، ولا تسري القواعد الموجبة له أمام دائرة الدعاوى الصغيرة أو دائرة المنازعات العمالية أو دائرة المنازعات العقارية، وللدعوى التي يقترح المدعي إحالتها إلى المسار السريع ميعادها الخاص البالغ سبعة أيام، وفي دعوى المراجعة القضائية لا تسري القاعدة 37 ويجب إيداع الإقرار خلال مدة لا تجاوز واحدًا وعشرين يومًا من تاريخ إعلان صحيفة الدعوى",
    citation:
      "ADGM Court Procedure Rules 2016 (re-issued 17 October 2025), r. 37(2) (Fast Track excluded: r. 37(1), its own period: r. 326(1)(a); the acknowledgment itself and the Divisions the requirement does not reach: r. 35(1)–(2), r. 36(1)–(2); judicial review: r. 227(2) and r. 223), with ADGM Courts Practice Direction 2 (Commercial and Civil Claims), paragraphs 2.7 and 2.10",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // THE APPEAL LIMBS. g3 keeps r. 206(2)(c); these are the ones it could only mention.
  // ⚠️ ANCHORS DIFFER AND THE DIFFERENCE IS NOT DECORATIVE. r. 206(2) runs from the date the order or
  // judgment was MADE, r. 206(4) from the date of the REFUSAL, r. 205(6) from the date of the JUDGMENT,
  // and r. 205(8) from SERVICE of the notice of appeal. Two of these are 14 days and 7 days twice over, so
  // the number alone does not identify the rule and a reader who matches on it will pick the wrong anchor.
  // ───────────────────────────────────────────────────────────────────────────────────────────────
  {
    key: "adgm/g13",
    jurisdiction: "adgm",
    category: "filing",
    titleEn:
      "Where the appeal is against a case-management or interim order, permission to appeal to the Court of Appeal must be applied for within 7 days of the date when the order was made",
    titleAr:
      "إذا كان الاستئناف موجَّهًا إلى أمر من أوامر إدارة الدعوى أو إلى أمر وقتي، وجب تقديم طلب الإذن بالاستئناف أمام محكمة الاستئناف خلال سبعة أيام من تاريخ صدور الأمر",
    citation: "ADGM Court Procedure Rules 2016, r. 206(2)(a)",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 7, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g14",
    jurisdiction: "adgm",
    category: "filing",
    // 🔴 THE LIMB NOBODY HAD. A two-limb model routes this appellant to r. 206(2)(c)'s residual 21 days.
    titleEn:
      "Where the order refuses permission to apply for judicial review, permission to appeal to the Court of Appeal must be applied for within 10 days of the date when that order was made",
    titleAr:
      "إذا كان الأمر صادرًا برفض الإذن بطلب المراجعة القضائية، وجب تقديم طلب الإذن بالاستئناف أمام محكمة الاستئناف خلال عشرة أيام من تاريخ صدور ذلك الأمر",
    citation: "ADGM Court Procedure Rules 2016, r. 206(2)(b)",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 10, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g15",
    jurisdiction: "adgm",
    category: "filing",
    titleEn:
      "Where the Court of First Instance refuses permission to appeal, the application may be renewed to the Court of Appeal within 7 days of the date of the refusal",
    titleAr:
      "إذا رفضت محكمة أول درجة الإذن بالاستئناف جاز تجديد الطلب أمام محكمة الاستئناف خلال سبعة أيام من تاريخ الرفض",
    citation: "ADGM Court Procedure Rules 2016, r. 206(4)",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 7, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g16",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_small_claims",
    // The rule the old g3 parenthetical named beside the wrong court. Three restrictions travel with the
    // period and all three change what a lawyer would do, so all three are in the title rather than the
    // citation: the appeal goes to the Commercial and Civil Division (205(1), "only by notice of appeal"),
    // it lies on a question of law alone (205(4)), and nothing goes on to the Court of Appeal (205(3)).
    // r. 205(5) also bars any appeal at all against a case-management or interim order in these claims.
    titleEn:
      "An appeal from a final judgment of the Small Claims Division, or on a short-term residential lease claim in the Real Property Division, lies only to the Commercial and Civil Division and only on a question of law — the notice of appeal must be filed and served within 14 days of the date of the judgment, and no further appeal lies to the Court of Appeal",
    titleAr:
      "لا يكون الطعن في الحكم النهائي الصادر من دائرة الدعاوى الصغيرة أو في دعوى إيجار سكني قصير الأجل أمام دائرة المنازعات العقارية إلا أمام دائرة المنازعات التجارية والمدنية وفي مسألة قانونية وحدها، وتُودع صحيفة الاستئناف وتُعلن خلال أربعة عشر يومًا من تاريخ الحكم، ولا يجوز الطعن بعد ذلك أمام محكمة الاستئناف",
    citation:
      "ADGM Court Procedure Rules 2016, r. 205(6) (forum: r. 205(1); question of law only: r. 205(4); no onward appeal: r. 205(3); interim orders not appealable: r. 205(5))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g17",
    jurisdiction: "adgm",
    category: "filing",
    track: "adgm_small_claims",
    // Same integer as g16, different anchor — see the ⚠️ above. This one runs from service of the notice.
    //
    // ⚠️ THE SCOPE CLAUSE WAS ADDED BECAUSE THE BADGE AND THE DURABLE ROW DISAGREED, AND ONLY THE BADGE WAS
    // RIGHT. The title named only the division the appeal goes TO, so `case_deadlines.title` recorded a
    // Small Claims response period as a Commercial and Civil one — and the badge that said Small Claims does
    // not travel onto the matter (see `RuleTrack`). The TRACK is the correct half here and is untouched:
    // r. 205 is the Small Claims appeal rule and this is its paragraph (8).
    //
    // WHERE THE SCOPE COMES FROM, since none of it is new law. Read from the Rules' own text (the 17 October
    // 2025 re-issue, 125 pages, downloaded and read): rule 205 is headed "Appeals from the Small Claims
    // Division or from a judgment or order made on a short-term residential lease claim in the Real Property
    // Division to the Commercial and Civil Division", 205(1) confines the route to those two categories and
    // to the Commercial and Civil Division, and 205(6)–(7) are the notice of appeal that (8) answers. So the
    // scope is the whole of the rule this paragraph sits in, not a fresh reading of (8)'s own words — which
    // say only "a notice of appeal", because inside rule 205 there is no other.
    titleEn:
      "On an appeal from the Small Claims Division, or on a short-term residential lease claim in the Real Property Division, a party who wishes to respond to the notice of appeal to the Commercial and Civil Division must file and serve a written response within 14 days of service of that notice",
    titleAr:
      "في الطعن في حكم دائرة الدعاوى الصغيرة أو في دعوى إيجار سكني قصير الأجل أمام دائرة المنازعات العقارية، على من يرغب في الرد على صحيفة الاستئناف المرفوعة أمام دائرة المنازعات التجارية والمدنية أن يودع ردًّا مكتوبًا ويعلنه إلى باقي الخصوم خلال أربعة عشر يومًا من تاريخ إعلانه بالصحيفة",
    citation:
      "ADGM Court Procedure Rules 2016, r. 205(8) (scope of the route and forum: r. 205(1); the notice responded to: r. 205(6)–(7))",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 14, unit: "calendar_days" },
    verification: "primary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Abu Dhabi (ADJD)
//
// Every instrument the mock cited here was unfindable: "ADJD Decision No. 23/2019", "ADJD Execution Rules
// 2020", "ADJD Mediation Rules 2021", "ADJD Circular No. 7/2022" and "ADJD Decision No. 15/2021" appear in
// no official source. Abu Dhabi onshore courts apply the FEDERAL Civil Procedure Law — Federal Decree-Law
// No. 42 of 2022, in force 2 January 2023, as amended by Federal Decree-Law No. 22 of 2025.
//
// One rule the mock shipped (mandatory electronic filing for all civil claims, "ADJD Circular No. 7/2022")
// is DROPPED rather than re-cited: no source supports the proposition and a fabricated citation attached to
// an overstated rule is the worst combination in the set.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════
const ABU_DHABI: readonly BuiltInRule[] = [
  {
    key: "abudhabi/a1",
    jurisdiction: "abudhabi",
    category: "filing",
    titleEn:
      "An appeal to the Court of Appeal must be filed within 30 days (10 days in urgent matters), running from the day after judgment or from service where given in absentia",
    titleAr:
      "يجب رفع الاستئناف أمام محكمة الاستئناف خلال ثلاثين يومًا (وعشرة أيام في المسائل المستعجلة)، تُحتسب من اليوم التالي لصدور الحكم أو من تاريخ إعلانه إذا صدر غيابيًا",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 161 (start of period: Art. 153(1); computation: Art. 12)",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "abudhabi/a2",
    jurisdiction: "abudhabi",
    category: "service",
    titleEn:
      "The period between service and the date fixed for appearance before the Case Management Office or the competent court is 10 working days, reducible to 3 where necessary (24 hours in urgent actions); a short period is not a nullity, but the party served may ask for the hearing to be adjourned to complete it",
    titleAr:
      "ميعاد الحضور أمام مكتب إدارة الدعوى أو المحكمة المختصة عشرة أيام عمل، ويجوز إنقاصه إلى ثلاثة أيام عمل عند الضرورة (وأربع وعشرين ساعة في الدعاوى المستعجلة)، ولا يترتب البطلان على عدم مراعاة هذا الميعاد، وللمعلن إليه أن يطلب تأجيل الجلسة لاستكماله",
    // Same federal provision as dubai/d17 and rak/k5, and all three must read identically. FIVE tabs —
    // Dubai, Abu Dhabi, Sharjah, Ras Al Khaimah and Federal — sit over ONE Civil Procedure Law, so a
    // provision that says different things in different tabs is a visible product defect, not a
    // jurisdictional nuance. (This line named "Abu Dhabi, Dubai and Sharjah" as the three tabs sharing
    // Art. 46(1) and Sharjah was never one of them: measured over `BUILT_IN_RULES`, Art. 46(1) is carried by
    // d17, a2 and k5, and the third tab became Ras Al Khaimah when it gained one. A named list of siblings
    // is a copy of a fact the citations already hold, and it aged the moment a court system was added —
    // which is exactly the argument `expandOnshore` at the foot of this file makes for not hand-maintaining
    // them at all.) For a while it did exactly that — this entry
    // was filed under "filing" while d17 was filed under "service", and AttachToCaseDialog writes
    // `deadline_type: rule.category`, so one obligation was stored on a matter under two different
    // classifications depending on nothing but which tab the lawyer happened to be looking at when they
    // attached it.
    //
    // The category is `service`, and deliberately so even though Art. 46 sits in the chapter headed
    // رفع الدعوى وقيدها, filing and registration of the claim. Where a provision sits in the statute is not
    // this product's taxonomy. The tab is labelled "Filing deadlines" / "مواعيد التقديم", every other rule
    // under it is a date by which a party must LODGE something, and Art. 46(1) requires nothing to be filed
    // by anybody. What it fixes is how much notice service has to give: the period runs from service, leave
    // to shorten it is served on the opponent together with the claim statement (Art. 46(3)), and the only
    // person Art. 46(4) gives a remedy to is المعلن إليه, the party served. Filing it beside the appeal and
    // cassation periods would also misstate the risk, because those are preclusive and Art. 46(4) says in
    // terms that a short appearance period is not a nullity at all.
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 46(1) (see also Art. 46(2)–(4))",
    sourceUrl: CPL_2022,
    period: { value: 10, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "abudhabi/a3",
    jurisdiction: "abudhabi",
    category: "filing",
    titleEn:
      "A grievance against a decision of the Execution Judge is filed within 7 working days, running from the day after the decision or from notification if made in the party's absence",
    titleAr:
      "يُقدَّم التظلم من قرار قاضي التنفيذ خلال سبعة أيام عمل، تبدأ من اليوم التالي لصدور القرار أو من تاريخ الإخطار به إذا صدر في غيبة الطرف",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 209(1)",
    sourceUrl: CPL_2022,
    period: { value: 7, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "abudhabi/a4",
    jurisdiction: "abudhabi",
    category: "service",
    // Art. 46(2), so the sibling of abudhabi/a2 and dubai/d17 rather than a separate rule — see the comment
    // on a2 for why every one of them is `service` and not `filing`. It earns its own entry because it
    // computes a different date: the calculator needs 24 hours, and a2's 10 working days would be wrong in
    // an urgent action.
    titleEn:
      "In urgent actions the period to appear is 24 hours from service, reducible by leave of the judge to not less than one hour where the opponent is served in person, except in maritime actions — this is the respondent's notice period, not a guarantee of a hearing within 24 hours",
    titleAr:
      "في الدعاوى المستعجلة يكون ميعاد الحضور أربعًا وعشرين ساعة من تاريخ الإعلان، ويجوز إنقاصه بإذن القاضي إلى ما لا يقل عن ساعة بشرط أن يقع الإعلان للخصم نفسه، وذلك في غير الدعاوى البحرية، وهو ميعاد إعلان المدعى عليه لا التزام بعقد الجلسة خلال هذه المدة",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 46(2) (leave to reduce: Art. 46(3))",
    sourceUrl: CPL_2022,
    period: { value: 24, unit: "hours" },
    verification: "secondary",
  },
  {
    key: "abudhabi/a5",
    jurisdiction: "abudhabi",
    category: "procedural",
    titleEn:
      "Most civil and commercial claims must go through the Mediation and Conciliation Centre before filing; the claimant needs a non-settlement certificate for the claim to be accepted",
    titleAr:
      "يجب عرض معظم الدعاوى المدنية والتجارية على مركز التسوية والوساطة قبل رفعها، ولا تُقبل صحيفة الدعوى دون شهادة بعدم الصلح",
    citation:
      "Abu Dhabi Law No. 23 of 2006 reorganising the Judicial Department, read with Federal Decree-Law No. 40 of 2023 on Mediation and Conciliation in Civil and Commercial Disputes",
    // Both instruments confirmed in force from official sources (the ADJD's own site and u.ae); the
    // pre-filing requirement itself is described by u.ae rather than read from either statute.
    sourceUrl:
      "https://u.ae/en/information-and-services/justice-safety-and-the-law/litigation-procedures/mediation",
    period: null,
    verification: "secondary",
  },
  {
    key: "abudhabi/a7",
    jurisdiction: "abudhabi",
    category: "service",
    titleEn:
      "Service may be effected by modern technological means — recorded voice or video call, SMS, smart applications, email, fax — and by publication on the court's website",
    titleAr:
      "يجوز إجراء الإعلان بالوسائل التقنية الحديثة، ومنها المكالمات الصوتية أو المرئية المسجلة والرسائل النصية والتطبيقات الذكية والبريد الإلكتروني والفاكس، وكذلك بالنشر على الموقع الإلكتروني للمحكمة",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Arts. 9(1) and 11",
    sourceUrl: CPL_2022,
    period: null,
    verification: "primary",
  },
  {
    key: "abudhabi/a8",
    jurisdiction: "abudhabi",
    category: "service",
    titleEn:
      "Where a person abroad cannot be served by technological means, service through the diplomatic channel is deemed effected 21 working days after the diplomatic mission is notified",
    titleAr:
      "إذا تعذّر إعلان من يقيم خارج الدولة بالوسائل التقنية، يُعد الإعلان بالطريق الدبلوماسي منتجًا لأثره بعد واحد وعشرين يوم عمل من إخطار البعثة الدبلوماسية",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Arts. 10(6) and 11(2)",
    sourceUrl: "https://www.clydeco.com/en/insights/2022/12/the-uae-new-civil-procedure-preparation-for-2023",
    period: { value: 21, unit: "working_days" },
    verification: "secondary",
  },
  {
    key: "abudhabi/a9",
    jurisdiction: "abudhabi",
    category: "filing",
    // Abu Dhabi had no cassation rule, so the question fell through to `federal/fe1` and told an Abu Dhabi
    // lawyer to file at the FEDERAL SUPREME COURT. The thirty days was right and the court was not.
    //
    // ⚠️ AND THE OFFICIAL FEDERAL PORTAL IS STILL WRONG ABOUT THE NUMBER. u.ae — last updated 30 December
    // 2024, and the source five entries in this corpus already cite — still publishes the REPEALED 60-day
    // cassation period from Federal Law No. 11 of 1992. Art. 178 halved it to 30 with effect from 2 January
    // 2023. This is the single most dangerous stale figure in the domain and it is sitting on a government
    // site, which is the whole argument for reading the instrument rather than the portal describing it.
    titleEn:
      "A cassation appeal against a judgment of the Abu Dhabi Court of Appeal lies to the Abu Dhabi Court of Cassation within the Judicial Department — not to the Federal Supreme Court — and must be filed within 30 days",
    titleAr:
      "يكون الطعن بالنقض في الحكم الصادر من محكمة استئناف أبوظبي أمام محكمة النقض بدائرة القضاء في أبوظبي لا أمام المحكمة الاتحادية العليا، ويجب رفعه خلال ثلاثين يومًا",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 178 (start of period: Art. 153(1), and lapse is automatic under Art. 153(4); local cassation courts contemplated by Art. 179(1)); forum: Abu Dhabi Judicial Department",
    sourceUrl: CPL_2022,
    extraSources: [
      {
        url: "https://www.adjd.gov.ae/en/pages/courts.aspx",
        label: "Abu Dhabi Judicial Department — Courts (Court of Cassation)",
      },
    ],
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// UAE Federal courts / Federal Supreme Court
//
// UAE law was rebuilt on 2 January 2023. Federal Law No. 10 of 1973 (the Supreme Federal Court law) was
// replaced by Federal Decree-Law No. 33 of 2022; Federal Law No. 11 of 1992 and its executive regulations
// (Cabinet Decision No. 57 of 2018 — which the mock called an "Execution Law", a thing that does not exist)
// were replaced by Federal Decree-Law No. 42 of 2022.
//
// ⚠️ The most dangerous single correction in the whole corpus is here: cassation is 30 days, not 60.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════
const FEDERAL: readonly BuiltInRule[] = [
  {
    key: "federal/fe1",
    jurisdiction: "federal",
    category: "filing",
    titleEn:
      "A cassation appeal to the Federal Supreme Court must be filed within 30 days of the Court of Appeal judgment — halved from 60 days by the 2022 Civil Procedure Law",
    titleAr:
      "يجب رفع الطعن بالنقض أمام المحكمة الاتحادية العليا خلال ثلاثين يومًا من صدور حكم محكمة الاستئناف، وقد خُفِّض هذا الميعاد من ستين يومًا بموجب قانون الإجراءات المدنية لسنة 2022",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 178 (start of period: Art. 153(1))",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "federal/fe2",
    jurisdiction: "federal",
    category: "filing",
    titleEn:
      "A constitutional question is referred to the Federal Supreme Court by the court itself, in a reasoned decision signed by the president of the competent circuit",
    titleAr:
      "تُحال المسألة الدستورية إلى المحكمة الاتحادية العليا من المحكمة ذاتها بقرار مسبَّب يوقّعه رئيس الدائرة المختصة",
    // The article the previous pass could not name is Art. 31, and referral is free of charge. Confidence
    // stops short of "primary" because the article text was only reachable through a text-extraction relay
    // (uaelegislation.gov.ae hard-403s), even though the English and Arabic pages were retrieved separately
    // and agree. Art. 53 of the same decree-law expressly repeals Federal Law No. 10 of 1973.
    citation:
      "UAE Constitution, Art. 99(3); Federal Decree-Law No. 33 of 2022 concerning the Supreme Federal Court, Art. 31",
    sourceUrl: "https://u.ae/en/about-the-uae/the-uae-government/the-federal-judiciary",
    period: null,
    verification: "secondary",
  },
  {
    key: "federal/fe3",
    jurisdiction: "federal",
    category: "filing",
    titleEn:
      "After notification of an execution case the judgment debtor has 7 days to comply voluntarily before coercive measures may be sought — the period runs from notification, not from judgment",
    titleAr:
      "بعد إخطار المدين بفتح ملف التنفيذ تكون له مهلة سبعة أيام للتنفيذ الاختياري قبل جواز طلب إجراءات التنفيذ الجبري، وتبدأ المهلة من تاريخ الإخطار لا من تاريخ صدور الحكم",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 233(3)",
    sourceUrl:
      "https://has.law/enforcing-civil-judgments-in-the-uae-a-practical-guide-under-federal-decree-law-no-42-of-2022/",
    period: { value: 7, unit: "calendar_days" },
    verification: "secondary",
  },
  {
    key: "federal/fe4",
    jurisdiction: "federal",
    category: "procedural",
    // Rewritten to say only what a source supports. Art. 52 is PERMISSIVE ("the court may admit in
    // evidence") and states an ADMISSIBILITY condition — dual certification, in the issuing country and in
    // the UAE — not a blanket duty. It never uses the words legalisation, attestation, consular, diplomatic
    // or embassy: a grep over the full gazette text returned zero hits for any of them. The four-step
    // consular chain this rule used to describe is real practice with no fetchable statutory source, so it
    // is gone rather than dressed in a citation that does not support it.
    //
    // The Hague claim is the best-sourced fact in the corpus: verified against the depositary's own status
    // table, current to 30 June 2026, with the UAE absent from the table entirely (not present with a
    // future-dated entry, which is how a pending accession would appear). ⚠️ That is a LIVE page and an
    // accession would invert the practical advice overnight — recheck quarterly.
    titleEn:
      "A document issued abroad may be admitted in evidence only if certified by the competent authorities both in the issuing country and in the UAE, and provided it does not offend public order. The UAE is not a party to the Hague Apostille Convention, so an apostille alone does not suffice",
    titleAr:
      "لا يجوز قبول المستند الصادر خارج الدولة في الإثبات إلا إذا كان مصدقًا من الجهات المختصة في بلد إصداره ومن الجهات المختصة في الدولة، وبشرط ألا يخالف النظام العام. والدولة ليست طرفًا في اتفاقية لاهاي بشأن الأبوستيل، فلا يكفي ختم الأبوستيل وحده",
    citation:
      "Federal Decree-Law No. 35 of 2022 promulgating the Law of Evidence in Civil and Commercial Transactions, Art. 52; Hague Apostille Convention status table (the UAE is not a Contracting Party as at 30 June 2026)",
    sourceUrl: EVIDENCE_2022,
    // This entry is the reason `extraSources` exists. `sourceUrl` points at the Evidence Law scan, which
    // supports the certification half of the rule and says nothing at all about the Apostille half — and the
    // Apostille half is the time-sensitive one, resting on the depositary's own status table as at 30 June
    // 2026. A reader who wants to know whether that is still true (see the ⚠️ above: recheck quarterly) had
    // no way to reach the one page that would tell them. It is a live table, so it answers the question at
    // the moment it is opened rather than at the moment this file was last edited.
    extraSources: [
      {
        url: "https://www.hcch.net/en/instruments/conventions/status-table/?cid=41",
        label: "Hague Apostille Convention — status table (HCCH, the depositary)",
      },
    ],
    period: null,
    verification: "primary",
  },
  {
    key: "federal/fe5",
    jurisdiction: "federal",
    category: "procedural",
    titleEn:
      "The Federal Supreme Court decides disputes between Emirates, and between an Emirate and the Federal Government, where remitted at the request of an interested party",
    titleAr:
      "تفصل المحكمة الاتحادية العليا في المنازعات بين الإمارات الأعضاء، وبين إحداها أو أكثر وحكومة الاتحاد، متى أُحيلت إليها بناءً على طلب أي طرف معني",
    // Art. 99 has NINE clauses, and clause 3 and clause 8 are as cited — cross-checked across four
    // independent renderings (Constitute, the official UAE Cabinet text, the official Arabic legislation
    // portal, and a third PDF). That mattered: some translations in circulation split clause 2 into two
    // limbs, which would shift every later number by one. Marked secondary, not primary, because the only
    // source fetchable DIRECTLY is an academic one — the official uaecabinet.ae text 403s on a direct fetch.
    citation: "UAE Constitution, Art. 99(1) (conflicts of jurisdiction between Emirates: Art. 99(8))",
    sourceUrl: "https://www.constituteproject.org/constitution/United_Arab_Emirates_2009",
    period: null,
    verification: "secondary",
  },
  {
    key: "federal/fe6",
    jurisdiction: "federal",
    category: "service",
    titleEn:
      "A judicial notice to a ministry, a federal or local department, or a public authority is served by delivering the copy to that entity's legal representative",
    titleAr:
      "يُعلن الإخطار القضائي الموجَّه إلى وزارة أو دائرة اتحادية أو محلية أو هيئة أو مؤسسة عامة بتسليم صورته إلى ممثلها القانوني",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 9",
    sourceUrl: CPL_2022,
    period: null,
    verification: "primary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Sharjah
//
// Sharjah onshore courts apply the FEDERAL Civil Procedure Law, so these entries share their citations with
// the Abu Dhabi and Federal tabs by design — the same provision must read identically wherever it appears.
//
// Two of the five mock rules cited instruments that do not exist ("Sharjah Mediation Law No. 3/2020",
// "Sharjah Court Circular No. 12/2019"). The mediation one is DROPPED rather than re-cited: it stated the
// law backwards. It claimed mediation is mandatory for family and labour disputes, when Federal Decree-Law
// No. 40 of 2023 expressly EXCLUDES both from court-annexed conciliation (labour claims go to MOHRE first;
// family cases to family guidance under the Personal Status Law). Shipping a corrected version would have
// meant writing a new rule, not fixing one.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════
const SHARJAH: readonly BuiltInRule[] = [
  {
    key: "sharjah/s1",
    jurisdiction: "sharjah",
    category: "filing",
    titleEn:
      "An appeal to the Court of Appeal must be filed within 30 days (10 days in urgent matters), running from the day after judgment — or from service where the losing party attended no hearing and filed no defence",
    titleAr:
      "يجب رفع الاستئناف خلال ثلاثين يومًا (وعشرة أيام في المسائل المستعجلة) تبدأ من اليوم التالي لصدور الحكم، أو من تاريخ إعلان الحكم إذا لم يحضر المحكوم عليه أي جلسة ولم يقدم مذكرة دفاع",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 161, read with Art. 153 and Art. 12",
    sourceUrl: CPL_2022,
    period: { value: 30, unit: "calendar_days" },
    verification: "secondary",
  },
  {
    key: "sharjah/s2",
    jurisdiction: "sharjah",
    category: "filing",
    // Twin of dubai/d2 — see the note there for why the scope clause is load-bearing.
    titleEn:
      "The defendant must file a memorandum of defence, with signed copies of their documents, within 10 working days of service of the claim — this is the general civil rule, and personal-status proceedings are governed by their own statute",
    titleAr:
      "على المدعى عليه أن يودع مذكرة بدفاعه وصورًا من مستنداته موقعًا عليها منه خلال عشرة أيام عمل من تاريخ إعلانه بالدعوى، وهذه هي القاعدة العامة في المسائل المدنية، أما مسائل الأحوال الشخصية فيحكمها قانونها الخاص",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 48(2)",
    sourceUrl: CPL_2022,
    period: { value: 10, unit: "working_days" },
    verification: "secondary",
  },
  {
    key: "sharjah/s4",
    jurisdiction: "sharjah",
    category: "procedural",
    titleEn:
      "Arabic is the language of the courts and foreign-language documents need a certified Arabic translation — but designated circuits or specific cases may be directed to proceed in English",
    titleAr:
      "لغة المحاكم هي اللغة العربية ويجب إرفاق ترجمة عربية معتمدة للمستندات المحررة بلغة أجنبية، على أنه يجوز توجيه دوائر متخصصة أو دعاوى بعينها للسير باللغة الإنجليزية",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 5(1)–(2); translation of the notice: Art. 8(3)",
    sourceUrl: CPL_2022,
    period: null,
    verification: "secondary",
  },
  {
    key: "sharjah/s5",
    jurisdiction: "sharjah",
    category: "service",
    titleEn:
      "Service need not be personal: it may be by electronic means, by delivery at the domicile or workplace, to a cohabiting relative, or — failing those — by affixing the notice, listing it on the court website, or publication",
    titleAr:
      "لا يشترط أن يكون الإعلان شخصيًا، فيجوز أن يتم بالوسائل الإلكترونية أو بالتسليم في الموطن أو محل العمل أو إلى أحد الأقارب المقيمين مع المُعلن إليه، فإن تعذّر ذلك فباللصق أو النشر على الموقع الإلكتروني للمحكمة أو في الصحف",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 9, read with Arts. 6, 7, 10 and 11",
    sourceUrl: CPL_2022,
    period: null,
    verification: "secondary",
  },
  {
    key: "sharjah/s6",
    jurisdiction: "sharjah",
    category: "filing",
    // Sharjah had the same hole as Abu Dhabi and one extra wrinkle: its own supreme court is barely a year
    // old. Law No. 7 of 2025 came into force on 1 June 2025 (Art. 89), Art. 14 constitutes Cassation, Appeal
    // and First Instance courts, and Art. 17(1) makes the Court of Cassation the emirate's supreme judicial
    // body with jurisdiction over appeals from the appellate courts (Art. 17(4)(a)).
    //
    // ⚠️ THE TRANSITIONAL LIMB IS IN THE TITLE BECAUSE IT DECIDES THE FORUM, NOT MERELY THE HISTORY.
    // Art. 17(4)(f) gives the new court appeals REGISTERED AFTER the law's entry into force, so for a
    // Sharjah matter the answer to "which court" depends on a registration date — and the federal portal was
    // still describing Sharjah as a federal-judiciary emirate a year after it stopped being one.
    //
    // ⚠️ The PERIOD is federal and the FORUM is local: Law 7/2025 contains no cassation period of its own
    // and leaves it to the CPL. Art. 86(2) requires the Judicial Council to issue a Court of Cassation
    // Procedures Regulation, which has not been published — so if a Sharjah-specific period ever appears,
    // it appears there, and this entry is the one to re-check.
    titleEn:
      "A cassation appeal against a judgment of the Sharjah Court of Appeal lies to the Sharjah Court of Cassation — not to the Federal Supreme Court — for appeals registered after 1 June 2025, and must be filed within the federal period of 30 days",
    titleAr:
      "يكون الطعن بالنقض في الحكم الصادر من محكمة استئناف الشارقة أمام محكمة النقض في الشارقة لا أمام المحكمة الاتحادية العليا، وذلك في الطعون المقيدة بعد الأول من يونيو 2025، ويجب رفعه خلال الميعاد الاتحادي البالغ ثلاثين يومًا",
    citation:
      "Sharjah Law No. 7 of 2025 on the organisation of the judicial authority in the Emirate of Sharjah, Arts. 17(1) and 17(4)(a) (transitional: Art. 17(4)(f); in force 1 June 2025: Art. 89); period: Federal Decree-Law No. 42 of 2022, Art. 178",
    sourceUrl: "https://og.shj.ae/TashView.aspx?I=1753853",
    extraSources: [
      { url: CPL_2022, label: "Federal Decree-Law No. 42 of 2022, Civil Procedure Law (official Arabic text)" },
    ],
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Ras Al Khaimah
//
// The bucket that did not exist. RAK has run its own Courts Department since 1971 and its own Court of
// TAMYEEZ since 2006, so it is one of the emirates Article Two(2) of the CPL's issuing decree describes as
// not having transferred its local judiciary — and until now a RAK lawyer had no tab at all.
//
// ⚠️ THE COURT IS محكمة التمييز (Tamyeez), NOT محكمة النقض. Both render as "Court of Cassation" in English
// and the Arabic must not be normalised to the federal term, because the Arabic name is what a RAK filing
// is addressed to. CPL Art. 179(1) itself contemplates the difference, naming the Federal Supreme Court "or
// the Court of Cassation or the Court of Tamyeez, as the case may be".
//
// 🔴 THE EQUIVALENCE WITH DUBAI IS PARTIAL, AND THE PART THAT DOES NOT HOLD IS WHY k6 EXISTS. The
// follow-up brief said RAK "applies the same CPL and its calendar is byte-identical to `dubai`", and the
// first half is right: CPL Article One applies it "before the courts in the State" and Article Four tasks
// the heads of the local judicial authorities with implementing it. But Article Two(2) expressly preserves
// each such emirate's power to constitute "special courts or judicial committees" deciding specified
// claims ACCORDING TO ITS OWN LAW, and RAK has used it: the Commercial Court, established by RAK Law No. 1
// of 2019 with its own tamyeez circuits, read from the emirate's own law library. So "RAK = Dubai numbers"
// is true of the ordinary civil courts and false of that one, and shipping it unqualified would put a
// confident federal deadline on a matter governed by an emirate statute.
//
// ⚠️ A SECOND SPECIALISED COURT — a "Financial Court" under a RAK Law No. 8 of 2018 — WAS ASSERTED BY THE
// RESEARCH AND IS NOT CITED ANYWHERE IN THIS FILE, because that number never survived verification. Of
// RAK's law library only two instruments were actually read, and both had to be rendered to images because
// the PDFs carry no text layer: Law No. 1 of 2019 and Emiri Decree No. 18 of 2019 (mediation and amicable
// settlement). The number is recorded HERE, once, as something to check — not repeated in a citation, where
// it would read as verified. That distinction is the whole discipline: the mock's five fictitious ADJD
// instruments were all numbers of exactly this shape, carried forward by people who assumed an earlier
// reader had checked.
//
// ⚠️ NOT SHIPPED, DELIBERATELY: the instrument establishing the Court of Tamyeez. RAK Law No. 4 of 2006 is
// almost certainly it — an official RAK government domain indexes a gazette page for "Law No. 3 of 2016
// amending Law No. 4 of 2006 concerning the Ras Al Khaimah Court of Tamyeez" — but that page now 404s and
// the operative text could not be read. Unreachable is not the same as fabricated, and the distinction is
// recorded so nobody re-derives the number from this comment and ships it. The forum facts below rest on
// RAK's own government portal instead.
//
// ⚠️ AND A WARNING ABOUT RAK'S OWN LIBRARY, which is the sharpest illustration in this corpus of why an
// official domain is necessary but not sufficient: courts.rak.ae serves a PDF of "قانون الإجراءات المدنية"
// that is the REPEALED Federal Law No. 11 of 1992, showing "المادة (176) ميعاد الطعن بالنقض ستون يوماً" —
// sixty days for cassation, DOUBLE the current thirty. Anyone sourcing RAK deadlines from the court's own
// website today gets the answer this product was rebuilt to stop giving.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════
const RAK_COURTS_ORG = "https://courts.rak.ae/home/rak-courts/organizational-structure/";
const RAK_PORTAL =
  "https://www.rak.ae/wps/portal/rak/government-entities/courts-department/RAK+Courts+Department";

const RAK_FORUM_SOURCE: { url: string; label: string } = {
  url: RAK_PORTAL,
  label: "Ras Al Khaimah Government portal — Courts Department (three tiers, including the Court of Tamyeez)",
};

const RAK: readonly BuiltInRule[] = [
  {
    key: "rak/k1",
    jurisdiction: "rak",
    category: "filing",
    titleEn:
      "An appeal to the Court of Appeal must be filed within 30 days (10 days in urgent matters), running from the day after judgment or from service where the losing party did not appear",
    titleAr:
      "يجب رفع الاستئناف أمام محكمة الاستئناف خلال ثلاثين يومًا (وعشرة أيام في المسائل المستعجلة)، تبدأ من اليوم التالي لصدور الحكم أو من تاريخ إعلانه إذا لم يحضر المحكوم عليه",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 161 (start of period: Art. 153(1); computation: Art. 12); applied in Ras Al Khaimah's ordinary civil courts by Arts. One and Four of the issuing decree",
    sourceUrl: CPL_2022,
    extraSources: [RAK_FORUM_SOURCE],
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "rak/k2",
    jurisdiction: "rak",
    category: "filing",
    titleEn:
      "The defendant must file a memorandum of defence, with signed copies of the supporting documents, within 10 working days of service of the claim — this is the general civil rule, and personal-status proceedings are governed by their own statute",
    titleAr:
      "على المدعى عليه أن يودع مذكرة بدفاعه وصورًا من مستنداته موقعًا عليها منه خلال عشرة أيام عمل من تاريخ إعلانه بالدعوى، وهذه هي القاعدة العامة في المسائل المدنية، أما مسائل الأحوال الشخصية فيحكمها قانونها الخاص",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 48(2)",
    sourceUrl: CPL_2022,
    period: { value: 10, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "rak/k3",
    jurisdiction: "rak",
    category: "filing",
    // THE ENTRY THIS BUCKET EXISTS FOR. Without it a RAK cassation question fell through to `federal/fe1`,
    // which names the FEDERAL SUPREME COURT — the right number attached to a court that does not hear the
    // appeal. The period and the forum come from two different documents, which is what `extraSources` is
    // for: the thirty days from the CPL, the court from RAK's own government portal.
    titleEn:
      "A cassation appeal against a judgment of the Ras Al Khaimah Court of Appeal lies to the Ras Al Khaimah Court of Tamyeez — not to the Federal Supreme Court — and must be filed within 30 days of the appellate judgment",
    titleAr:
      "يكون الطعن بالتمييز في الحكم الصادر من محكمة استئناف رأس الخيمة أمام محكمة تمييز رأس الخيمة لا أمام المحكمة الاتحادية العليا، ويجب رفعه خلال ثلاثين يومًا من صدور حكم الاستئناف",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 178 (start of period: Art. 153(1); local cassation courts contemplated by Art. 179(1)); forum: Ras Al Khaimah Courts Department",
    sourceUrl: CPL_2022,
    extraSources: [RAK_FORUM_SOURCE],
    period: { value: 30, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "rak/k4",
    jurisdiction: "rak",
    category: "filing",
    titleEn:
      "A grievance against a decision of the Execution Judge must be filed within 7 working days of the day after the decision, or of service where it was made in the party's absence; the decision on it is final",
    titleAr:
      "يجب تقديم التظلم من قرار قاضي التنفيذ خلال سبعة أيام عمل من اليوم التالي لصدوره، أو من تاريخ الإعلان إذا صدر في غيبة المتظلم، ويكون القرار الصادر في التظلم نهائيًا",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 209(1)",
    sourceUrl: CPL_2022,
    period: { value: 7, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "rak/k5",
    jurisdiction: "rak",
    category: "service",
    titleEn:
      "The period between service and the date fixed for appearance before the Case Management Office or the competent court is 10 working days, reducible to 3 where necessary (24 hours in urgent actions); a short period is not a nullity, but the party served may ask for the hearing to be adjourned to complete it",
    titleAr:
      "ميعاد الحضور أمام مكتب إدارة الدعوى أو المحكمة المختصة عشرة أيام عمل، ويجوز إنقاصه إلى ثلاثة أيام عمل عند الضرورة (وأربع وعشرين ساعة في الدعاوى المستعجلة)، ولا يترتب البطلان على عدم مراعاة هذا الميعاد، وللمعلن إليه أن يطلب تأجيل الجلسة لاستكماله",
    citation:
      "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 46(1) (see also Art. 46(2)–(4))",
    sourceUrl: CPL_2022,
    period: { value: 10, unit: "working_days" },
    verification: "primary",
  },
  {
    key: "rak/k6",
    jurisdiction: "rak",
    category: "procedural",
    // The carve-out, and the reason it is a rule rather than a footnote: every OTHER entry in this tab is a
    // federal period, and a lawyer who reads four of them will reasonably conclude the fifth applies too.
    // `period: null` is exactly right here — this is a requirement to go and read a different statute, not
    // a date anything can compute, and inventing one would be worse than the silence it replaces.
    // ⚠️ THIS ENTRY BRIEFLY CITED "the Financial Court (RAK Law No. 8 of 2018)" AND THAT NUMBER WAS NEVER
    // SOURCED. It came from a research summary and did not survive verification: of RAK's own law library
    // only two instruments were actually read, and both had to be rendered to images because the PDFs carry
    // no text layer — Law No. 1 of 2019 (Commercial Court) and Emiri Decree No. 18 of 2019 (mediation and
    // amicable settlement section). Nothing anywhere confirmed an 8/2018.
    //
    // Removed rather than softened, because a plausible instrument number in a citation is not a smaller
    // version of a correct one — it is the exact defect this corpus was rebuilt to remove, and the mock's
    // five fictitious ADJD instruments all looked like this. The POINT of the entry survives intact without
    // it: one sourced specialised court is enough to establish that not every RAK claim runs on the federal
    // periods, which is the whole warning.
    titleEn:
      "Not every Ras Al Khaimah claim runs on the federal Civil Procedure Law: the emirate has constituted specialised courts under its own legislation — including the Commercial Court (RAK Law No. 1 of 2019), which has its own tamyeez circuits — whose procedure and time limits come from those statutes, so confirm which court has the claim before relying on a federal period",
    titleAr:
      "لا تخضع كل دعوى في رأس الخيمة لقانون الإجراءات المدنية الاتحادي، فقد أنشأت الإمارة محاكم متخصصة بتشريعاتها الخاصة، ومنها المحكمة التجارية (قانون رأس الخيمة رقم 1 لسنة 2019) ولها دوائر تمييز خاصة بها، وتخضع إجراءاتها ومواعيدها لتلك القوانين، فتحقّق من المحكمة المختصة قبل الاعتماد على ميعاد اتحادي",
    citation:
      "Federal Decree-Law No. 42 of 2022, issuing decree Art. Two(2) (an emirate that has not transferred its local judiciary may constitute special courts or judicial committees deciding specified claims under its own law); RAK Law No. 1 of 2019 (Commercial Court); see also RAK Emiri Decree No. 18 of 2019 (mediation and amicable settlement section)",
    sourceUrl: "https://courts.rak.ae/wp-content/uploads/2024/08/Law_No_1_of_2019_.pdf",
    extraSources: [
      { url: RAK_COURTS_ORG, label: "Ras Al Khaimah Courts Department — organizational structure" },
    ],
    period: null,
    // The Commercial Court law was fetched and read; the Financial Court's establishing law was named on an
    // official RAK page but its own text was not retrieved, so the entry as a whole does not claim primary.
    verification: "secondary",
  },
];

// ═══════════════════════════════════════════════════════════════════════════════════════════════════
// PERSONAL STATUS — Federal Decree-Law No. 41 of 2024
//
// The subject axis's first real occupant, and the reason 00040 shipped ahead of it.
//
// There is NO separate Sharia court system to add a tab for. Personal-status matters are heard by
// specialised courts and chambers INSIDE the courts already covered — Dubai's Personal Status Court is one
// of its specialised primary courts, ADJD has personal-status chambers, the federal courts have
// personal-status circuits. What personal status has is not a forum of its own but a STATUTE of its own:
// FDL 41/2024, in force 15 April 2025, replacing Federal Law No. 28 of 2005. Its promulgating Article Two
// applies the Civil Procedure Law only "to matters not specifically stated" in it, so where 41/2024 speaks
// it DISPLACES the CPL. These are genuinely different rules, not aliases of ones already shipped.
//
// ⚠️ EVERY ENTRY BELOW IS `secondary`, AND NOT BECAUSE THE READING IS SHAKY. uaelegislation.gov.ae returns
// 403 domain-wide to every client tried, so the statute was read through web.archive.org captures OF THE
// OFFICIAL URLs — the official text, reached through a mirror. That is exactly what `secondary` is for: the
// words are the instrument's own, and the chain of custody is not. Anyone with direct access should
// re-source these and promote them.
//
// ✅ Art. 2 settles the unit question for the whole statute: "The Gregorian calendar shall be adopted for
// the durations mentioned in this Law unless otherwise stated." There are exactly TWO carve-outs, Arts. 84
// and 86. So every day-period here is a Gregorian calendar day and none needs the lunar caveat.
//
// ⚠️ ONE of those carve-outs is below as a card, not both, and this line used to say both. Measured over
// `BUILT_IN_RULES`: `notComputable: "lunar"` is carried by exactly one PROVISION — `ps13`, the widow's
// 'idda under Art. 86(1), which `expandOnshore` copies into five per-forum entries and which names Art. 84
// only inside its citation parenthetical. Whether Art. 84 needs a card of its own is an open question about
// the statute and not a fact this file can settle, so it is left open here rather than closed by a
// sentence. What is settled is the counting rule the paragraph above depends on, and that is unaffected:
// both carve-outs are identified, and no computable period below is lunar.
//
// ✅ The sweep is complete rather than a sample: Arts. 188–255 contain zero occurrences of day, month, year,
// week or hour, so Art. 187 is the last computable period in a 255-article statute.
//
// 🔴 NOT SHIPPED, each for a stated reason:
//   · Any family-guidance or mandatory pre-litigation clock. Art. 8 is discretionary ("may") and carries no
//     duration anywhere in the statute; Federal Judicial Council Resolution 67/2025 exists but its operative
//     text is published nowhere reachable, and u.ae calls the stage mandatory while Art. 8 does not. This is
//     the highest fabrication risk on the whole axis and the corpus ships no number for it.
//   · Non-Muslim civil personal status (FDL 41/2022). Article Four of 41/2024's issuing decree expressly
//     replaces ONLY Federal Law No. 28 of 2005 — the string "2022" does not appear in it — and 41/2022 was
//     still listed Active on the official portal as recently as a February 2026 capture. So the two appear to
//     coexist rather than one having repealed the other, which is the opposite of what was assumed. But its
//     status TODAY could not be confirmed, and a personal-status track for non-Muslims is a different corpus
//     rather than a few more rows.
//   · Criminal, labour, tax, juvenile and military procedure. None was sourceable from an official text.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════

/** The archived capture of the official Arabic text — authoritative for UAE federal law. */
const FDL_41_2024_AR =
  "https://web.archive.org/web/20260306022922id_/https://uaelegislation.gov.ae/ar/legislations/2770/download";

/**
 * The official English translation, offered as a second source and NOT as the operative text.
 *
 * ⚠️ It contains at least one substantive defect: promulgating Article Five drops "من اليوم التالي" (from
 * the day following), which is a one-day error in the commencement rule. The Arabic prevails, and the
 * official effective date of 15 April 2025 proves the Arabic reading. Offered because a reader who cannot
 * read Arabic is better served by a flawed translation they can check against the original than by nothing.
 */
const FDL_41_2024_EN_SOURCE: { url: string; label: string } = {
  url: "https://web.archive.org/web/20250708053948id_/https://uaelegislation.gov.ae/en/legislations/2770/download",
  label:
    "Federal Decree-Law No. 41 of 2024 — official English translation (archived; Art. Five omits 'the day following')",
};

/**
 * The onshore forums a federal statute reaches. NOT the free zones: DIFC and ADGM have no personal-status
 * jurisdiction, and listing them would be the same error in reverse as omitting Ras Al Khaimah.
 */
const ONSHORE_FORUMS: readonly Jurisdiction[] = ["dubai", "abudhabi", "sharjah", "rak", "federal"] as const;

/** A federal provision that reads identically in every onshore forum, stated once. */
type FederalRuleTemplate = Omit<BuiltInRule, "key" | "jurisdiction"> & { localId: string };

/**
 * Expand one federal provision into a per-forum entry for each onshore court system.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * WHY THIS EXISTS, AND WHY IT IS NOT APPLIED TO THE RULES ABOVE
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * The corpus has no concept of "a federal rule applying in every onshore forum", so the CPL provisions it
 * already carries are duplicated by hand: counted over `BUILT_IN_RULES`, Art. 161 appears four times
 * (`d1`/`a1`/`s1`/`k1`), Art. 48(2) three (`d2`/`s2`/`k2`) and Art. 46(1) three (`d17`/`a2`/`k5`) — each of
 * those grew by one when Ras Al Khaimah gained a tab, which is the cost this mechanism exists to stop
 * compounding, arriving on schedule. And `abudhabi/a2` carries a comment BEGGING future editors to keep its
 * wording in step with `dubai/d17`,
 * which is an invariant enforced by hope. Fifteen personal-status provisions across five onshore forums
 * would have added seventy-five more hand-maintained copies of that problem.
 *
 * So: one source definition, expanded at module load. The page, the engine, the check script and the
 * database all still see exactly one jurisdiction per rule, because the expansion produces ordinary
 * `BuiltInRule` objects with their own stable per-forum keys (`dubai/ps1`, `abudhabi/ps1`, …).
 *
 * ⚠️ ONE THING DOWNSTREAM DOES NEED TO KNOW THIS HAPPENED, and this passage used to say the opposite —
 * "Nothing downstream needs to know this happened" — which shipped a defect. Each copy carries
 * `provisionId: provision/<localId>`, and a `case_deadlines` row dedupes on THAT rather than on the key.
 * Five copies of one federal provision are five cards and one obligation: attaching `dubai/ps5` and then
 * `federal/ps5` to the same matter from the same event date produced two rows with the same title, the same
 * citation and the same due date, which the 00031 D unique index could not refuse because the key differed
 * — and the two were then distinguishable by nothing on the case's Deadlines tab. What makes sharing an
 * identity SAFE is that the copies are identical by construction, out of one object literal, and the check
 * script asserts it.
 *
 * ⚠️ THE EXISTING DUPLICATES ARE DELIBERATELY LEFT ALONE, IN BOTH RESPECTS. Collapsing `dubai/d1`,
 * `abudhabi/a1`, `sharjah/s1` and `rak/k1` into one template would be strictly better code and would
 * silently break live data: a rule's key is its IDENTITY, written into `court_rule_calcs.builtin_rule_key`
 * and into the
 * `source_key` of every `case_deadlines` row ever attached from it. Rewriting those keys would orphan real
 * deadlines sitting on real matters. They get no `provisionId` either, and that is the same judgement
 * rather than an omission: their WORDING DIFFERS between tabs, nothing has verified them as one obligation,
 * and a shared identity would write that unverified equivalence claim into live matter data. So attaching
 * Art. 161 from Dubai and from Sharjah still produces two rows, exactly as it does today. The asymmetry —
 * old rules hand-written, new ones generated — is the honest cost of having shipped first.
 */
function expandOnshore(t: FederalRuleTemplate): BuiltInRule[] {
  const { localId, ...rest } = t;
  return ONSHORE_FORUMS.map((jurisdiction) => ({
    ...rest,
    key: `${jurisdiction}/${localId}`,
    // `localId` is destructured away and otherwise lost; this is the only place the fact that these five
    // entries came from ONE provision survives into the built rule. Never parse it back out of `key` —
    // inferring a provision from key text is the shape of the defect that already let `abudhabi/a10` slip
    // past the expansion assertions in court-rules.check.mts.
    provisionId: `provision/${localId}`,
    jurisdiction,
  }));
}

/** Shared by every personal-status entry, so no single one can drift on the fields that identify the axis. */
const PS_COMMON = {
  subject: "personal_status",
  sourceUrl: FDL_41_2024_AR,
  extraSources: [FDL_41_2024_EN_SOURCE],
  verification: "secondary",
} satisfies Partial<FederalRuleTemplate>;

/** The periods that genuinely run from an event and can be counted. */
const PERSONAL_STATUS_COMPUTABLE: readonly FederalRuleTemplate[] = [
  {
    ...PS_COMMON,
    localId: "ps1",
    category: "filing",
    titleEn:
      "An order made on a petition may be challenged by grievance within one week — running from the day after it was issued where it was made in the party's presence, and from the day after notification where it was not",
    titleAr:
      "يجوز التظلم من الأمر الصادر على عريضة خلال أسبوع، يبدأ من اليوم التالي لصدوره إذا صدر بحضور المتظلم، ومن اليوم التالي لإعلانه إذا صدر في غيبته",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 6(3)",
    period: { value: 7, unit: "calendar_days" },
  },
  {
    ...PS_COMMON,
    localId: "ps2",
    category: "filing",
    // ⚠️ THE DISPLACEMENT IS AN INFERENCE AND IS NOT STATED AS A RULE. Art. 9 gives 30 days for both an
    // appeal and a cassation appeal and contains no urgent-matters limb; CPL Art. 161 has one, at 10 days.
    // That Art. 9 DISPLACES it follows from promulgating Article Two ("matters not specifically stated"),
    // which is a reading rather than text — and the practical consequence of getting it wrong is a lawyer
    // relying on 30 days when they had 10. So the title reports what Art. 9 says and flags the inference
    // rather than resolving it. "Civil Procedure Law" appears exactly ONCE in all 255 articles, in that
    // promulgating article, so there is no cross-reference anywhere that would settle it.
    titleEn:
      "In personal-status matters both an appeal and a cassation appeal must be filed within 30 days. Art. 9 states no shorter period for urgent matters, unlike the general Civil Procedure Law — but that it displaces the shorter limb is an inference from the promulgating article rather than express text, so confirm it before relying on the longer period",
    titleAr:
      "في مسائل الأحوال الشخصية يكون ميعاد الاستئناف وميعاد الطعن بالنقض ثلاثين يومًا لكليهما. ولم تنص المادة 9 على ميعاد أقصر في المسائل المستعجلة خلافًا لقانون الإجراءات المدنية، غير أن القول بأنها تُنحّي ذلك الميعاد استنتاج من مادة الإصدار لا نص صريح، فيلزم التثبّت منه قبل الاعتماد على الميعاد الأطول",
    citation:
      "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 9 (start of period: Art. 10; relationship to the Civil Procedure Law: promulgating Art. Two)",
    period: { value: 30, unit: "calendar_days" },
  },
  {
    ...PS_COMMON,
    localId: "ps3",
    category: "filing",
    titleEn:
      "A husband must document a divorce within 15 days at most of the date it occurred; failing to do so makes him liable to compensation equal to the wife's maintenance",
    titleAr:
      "على الزوج توثيق الطلاق خلال خمسة عشر يومًا على الأكثر من تاريخ وقوعه، وإلا لزمه تعويض يعادل نفقة الزوجة",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 58(1) (sanction: Art. 58(2))",
    period: { value: 15, unit: "calendar_days" },
  },
  {
    ...PS_COMMON,
    localId: "ps4",
    category: "filing",
    // The condition is in the title because it decides whether the period runs at all: 64(1) presupposes a
    // documented divorce, so where the husband never documented one there is no clock to miss.
    titleEn:
      "A take-back (raj'a) must be documented within 15 days — a period that presupposes the husband has already documented the divorce",
    titleAr:
      "يجب توثيق الرجعة خلال خمسة عشر يومًا، وهو ميعاد يفترض أن يكون الزوج قد وثّق الطلاق من قبل",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 64(1)",
    period: { value: 15, unit: "calendar_days" },
  },
  {
    ...PS_COMMON,
    localId: "ps5",
    category: "filing",
    // ⚠️ A REAL STATUTORY GAP, NOT A TRANSLATION ARTEFACT: neither the Arabic nor the English states what
    // event the fifteen days run from. The calculator will happily count from whatever date is typed, so
    // the title has to say that choosing that date is the lawyer's judgement and not the statute's.
    titleEn:
      "A khula' must be documented within 15 days — the article names no event the period runs from, in either the Arabic or the English text, so the starting date is a judgement the statute does not make for you",
    titleAr:
      "يجب توثيق الخلع خلال خمسة عشر يومًا، ولم تحدد المادة الواقعة التي يبدأ منها الميعاد لا في النص العربي ولا في الإنجليزي، فتحديد تاريخ البدء اجتهاد لا يقدّمه النص",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 68",
    period: { value: 15, unit: "calendar_days" },
  },
  {
    ...PS_COMMON,
    localId: "ps6",
    category: "filing",
    titleEn:
      "A denial of lineage must be brought within 15 days of the date of knowledge of the birth — the period runs from knowledge, not from the birth itself",
    titleAr:
      "يجب رفع دعوى نفي النسب خلال خمسة عشر يومًا من تاريخ العلم بالولادة، فالميعاد يبدأ من العلم لا من الولادة ذاتها",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 93(1)",
    period: { value: 15, unit: "calendar_days" },
  },
  {
    ...PS_COMMON,
    localId: "ps7",
    category: "filing",
    titleEn:
      "A guardian or tutor must hand over the accounts of the guardianship within 30 days of the date their mission is completed",
    titleAr:
      "على الولي أو الوصي تسليم حساب الولاية خلال ثلاثين يومًا من تاريخ انتهاء مهمته",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 158",
    period: { value: 30, unit: "calendar_days" },
  },
];

/** The provisions that state a number this engine must not count. See `NotComputableReason`. */
const PERSONAL_STATUS_NOT_COMPUTABLE: readonly FederalRuleTemplate[] = [
  {
    ...PS_COMMON,
    localId: "ps8",
    category: "procedural",
    titleEn:
      "In a dispute between spouses the court appoints arbitrators, who must report within a period it sets that may not exceed 60 days from their appointment — the court also fixes the period within which each spouse chooses an arbitrator, and that one has no statutory cap at all",
    titleAr:
      "في النزاع بين الزوجين تُعيّن المحكمة حكمين يقدّمان تقريرهما خلال أجل تحدده لا يزيد على ستين يومًا من تاريخ تعيينهما، كما تحدد المحكمة الأجل الذي يختار فيه كل من الزوجين حكمه، وهو أجل لا يضع له القانون حدًّا أقصى",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 72(a)",
    period: null,
    notComputable: "court_set_ceiling",
  },
  {
    ...PS_COMMON,
    localId: "ps9",
    category: "procedural",
    titleEn:
      "Where the court orders payment of a due dowry it fixes a period for payment that may not exceed 30 days — the 30 days is a ceiling on the court's discretion, not a period that runs on its own",
    titleAr:
      "إذا أمرت المحكمة بأداء المهر المستحق حددت أجلًا للوفاء لا يزيد على ثلاثين يومًا، وهذه المدة حد أقصى لسلطة المحكمة التقديرية لا ميعاد يسري بذاته",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 76(1)",
    period: null,
    notComputable: "court_set_ceiling",
  },
  {
    ...PS_COMMON,
    localId: "ps10",
    category: "procedural",
    titleEn:
      "For maintenance the court grants a period not exceeding 30 days, extended to not more than 90 where insolvency is PROVEN — proven, not merely asserted; both figures are ceilings on a period the court sets",
    titleAr:
      "في النفقة تمنح المحكمة أجلًا لا يزيد على ثلاثين يومًا، ويمتد إلى ما لا يجاوز تسعين يومًا إذا ثبت الإعسار، والعبرة بثبوته لا بادّعائه، وكلا الرقمين حد أقصى لأجل تحدده المحكمة",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 77(1)–(2)",
    period: null,
    notComputable: "court_set_ceiling",
  },
  {
    ...PS_COMMON,
    localId: "ps11",
    category: "procedural",
    titleEn:
      "Before a marriage may be dissolved for absence the court warns the absent spouse and sets a period, not exceeding 180 days, running from service of that warning",
    titleAr:
      "قبل التفريق للغيبة تُنذر المحكمة الغائب وتضرب له أجلًا لا يزيد على مائة وثمانين يومًا، يبدأ من تاريخ إعلانه بالإنذار",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 79(1)",
    period: null,
    notComputable: "court_set_ceiling",
  },
  {
    ...PS_COMMON,
    localId: "ps12",
    category: "procedural",
    titleEn:
      "A devisee must accept or reject a will within a period the court sets, not exceeding 30 days from notification — with a carve-out for a legal-person devisee for which the statute gives no number",
    titleAr:
      "على الموصى له أن يقبل الوصية أو يردّها خلال أجل تحدده المحكمة لا يزيد على ثلاثين يومًا من تاريخ إخطاره، مع استثناء الموصى له الاعتباري الذي لم يضع له النص ميعادًا",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 187(2)",
    period: null,
    notComputable: "court_set_ceiling",
  },
  {
    ...PS_COMMON,
    localId: "ps13",
    category: "procedural",
    // Two independent reasons this cannot be computed, and either alone would be enough: it is LUNAR, and
    // it is COMPOSITE. `period` is a single {value, unit} and cannot hold "four months and ten days" at all;
    // folding the months into the engine's fixed 30-day Gregorian unit would silently change the answer.
    titleEn:
      "The waiting period ('idda) of a widow is four months and ten days counted in LUNAR months — a composite period in a calendar this calculator does not use, so it is stated here and deliberately not computed",
    titleAr:
      "عدة المتوفى عنها زوجها أربعة أشهر وعشرة أيام تُحسب بالأشهر القمرية، وهي مدة مركّبة بتقويم لا تستعمله هذه الحاسبة، فتُذكر هنا ولا تُحتسب عمدًا",
    citation:
      "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 86(1) (the Gregorian default and its only two exceptions: Arts. 2, 84 and 86)",
    period: null,
    notComputable: "lunar",
  },
  {
    ...PS_COMMON,
    localId: "ps14",
    category: "procedural",
    titleEn:
      "Travel with a child under a permit is capped at 60 days in total across a rolling year anchored to the first permit — a cumulative annual allowance rather than a single period, and one the court may exceed",
    titleAr:
      "لا تزيد مدة السفر بالمحضون بموجب إذن على ستين يومًا في مجموعها خلال سنة تبدأ من أول إذن، وهي حصة سنوية تراكمية لا مدة واحدة، ويجوز للمحكمة تجاوزها",
    citation: "Federal Decree-Law No. 41 of 2024 on Personal Status, Art. 116(2) and 116(4)",
    period: null,
    notComputable: "annual_quota",
  },
  {
    ...PS_COMMON,
    localId: "ps15",
    category: "procedural",
    // Grouped, and the grouping is principled rather than lazy: these are not one obligation but they share
    // the single property that makes them un-shippable as deadlines — they run in the wrong direction. The
    // engine counts forward from an event to a due date. A look-back bar asks whether something happened
    // within a window BEFORE filing, and a minimum interval asks whether enough time has ELAPSED before
    // something may be done. Rendering either as a countdown would invert its meaning.
    titleEn:
      "Several personal-status provisions measure time in a direction this calculator cannot: look-back bars counted backwards from filing (Arts. 99(3) two years, 111(1) one year, 97(2) six months) and minimum intervals that must elapse before an application may be renewed (Arts. 97(3) one year, 160 six months). They are stated so they are not missed, and not computed so they are not inverted",
    titleAr:
      "تقيس عدة نصوص في الأحوال الشخصية المدة في اتجاه لا تحتسبه هذه الحاسبة: مُدد تُحسب رجوعًا إلى الوراء من تاريخ رفع الدعوى (المواد 99/3 سنتان، و111/1 سنة، و97/2 ستة أشهر)، ومُدد يجب أن تنقضي قبل تجديد الطلب (المادتان 97/3 سنة، و160 ستة أشهر). تُذكر هنا حتى لا تُغفل، ولا تُحتسب حتى لا ينقلب معناها",
    citation:
      "Federal Decree-Law No. 41 of 2024 on Personal Status, Arts. 97(2)–(3), 99(3), 111(1) and 160",
    period: null,
    notComputable: "counts_backward",
  },
];

const PERSONAL_STATUS: readonly BuiltInRule[] = [
  ...PERSONAL_STATUS_COMPUTABLE.flatMap(expandOnshore),
  ...PERSONAL_STATUS_NOT_COMPUTABLE.flatMap(expandOnshore),
];

/**
 * Abu Dhabi's civil family court for non-Muslims, which is NOT part of the federal personal-status statute
 * and therefore not expanded across the onshore forums — it exists in one emirate only.
 *
 * 🔴 THE REASON THIS IS A CARD AND NOT A COMPUTED RULE is the sharpest illustration in the corpus of why
 * `notComputable` had to be a field. Its defence memorandum is due 10 WORKING DAYS — the same integer as
 * CPL Art. 48(2), which this corpus computes in three tabs — but counted BACKWARDS FROM THE HEARING rather
 * than forwards from service. The engine has no concept of an anchor direction, so shipping it as a period
 * would count forward and return a date that can fall AFTER the real limit: the failure mode where a lawyer
 * is given a confident deadline that has already passed.
 *
 * ⚠️ THE INSTRUMENT IS ALSO NOT THE ONE THE BRIEF NAMED. The rule was expected in Abu Dhabi Law No. 14 of
 * 2021; that law contains no litigation deadline at all. It is in the ADJD Chairman's Regulation, and the
 * distinction matters because a reader sent to the wrong instrument concludes the rule does not exist.
 *
 * ⚠️ "Working days" is defined in NEITHER instrument, so even the unit is an assumption — stated here
 * rather than resolved, because resolving it would mean choosing a definition the drafter did not give.
 */
const ABU_DHABI_FAMILY: readonly BuiltInRule[] = [
  {
    key: "abudhabi/a10",
    jurisdiction: "abudhabi",
    category: "filing",
    subject: "personal_status",
    titleEn:
      "In the Abu Dhabi Civil Family Court (non-Muslims) the defence memorandum is due no later than 10 working days BEFORE the hearing — counted backwards from the hearing, not forwards from service, so the general civil rule's identical figure must not be used to compute it. The Regulation sets three further periods the same way: 3 working days (Art. 9(3)), 2 working days before a hearing (Art. 14(5)) and 7 working days (Art. 48), and 'working days' is defined in neither instrument",
    titleAr:
      "أمام محكمة الأسرة المدنية في أبوظبي (لغير المسلمين) تُقدَّم مذكرة الدفاع قبل الجلسة بعشرة أيام عمل على الأقل، وتُحسب رجوعًا من تاريخ الجلسة لا تقدّمًا من تاريخ الإعلان، فلا يصحّ احتساب الميعاد بالقاعدة المدنية العامة رغم تطابق الرقم. وتضع اللائحة ثلاثة مواعيد أخرى بالطريقة ذاتها: ثلاثة أيام عمل (المادة 9/3)، ويومان قبل الجلسة (المادة 14/5)، وسبعة أيام عمل (المادة 48)، ولم يُعرَّف «يوم العمل» في أيٍّ من التشريعين",
    citation:
      "Abu Dhabi Judicial Department Chairman's Decision No. 8 of 2022 (Procedural Regulation), Art. 14(4); see also Arts. 9(3), 14(1), 14(5) and 48. Made under Abu Dhabi Law No. 14 of 2021 on Civil Marriage and its Effects, as amended by Abu Dhabi Law No. 15 of 2021",
    // ⚠️ CITE 15/2021, NOT 15/2012. ADJD's own English PDF header reads "Amended by Law No. 15 of 2012"
    // while its body gives 2021 — a typo in the official translation. Copying the header would ship an
    // instrument that does not exist, which is precisely how the mock acquired its five fictitious ADJD
    // decisions.
    sourceUrl:
      "https://www.adjd.gov.ae/AR/Documents/non-muslims/Abu%20Dhabi%20Law%20No.%2014%20of%202021%20(as%20amended)%20and%20Regulation%208%20of%202022.pdf",
    period: null,
    notComputable: "counts_backward",
    verification: "primary",
  },
];

/** The whole corpus, in tab order. */
export const BUILT_IN_RULES: readonly BuiltInRule[] = [
  ...DUBAI,
  ...ABU_DHABI,
  ...DIFC,
  ...ADGM,
  ...SHARJAH,
  ...RAK,
  ...FEDERAL,
  // Last, so within any tab the civil and commercial rules a firm reaches for daily come first and the
  // personal-status ones follow. The subject filter is what actually separates them; this is only ordering.
  ...PERSONAL_STATUS,
  ...ABU_DHABI_FAMILY,
];

/** The rules for one jurisdiction, in catalogue order. */
export function rulesForJurisdiction(j: Jurisdiction): readonly BuiltInRule[] {
  return BUILT_IN_RULES.filter((r) => r.jurisdiction === j);
}
