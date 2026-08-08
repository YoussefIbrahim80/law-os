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
 * The 51 rules the mock page shipped were fabricated demo data. A full verification pass against primary
 * sources (August 2026) found that the great majority carried a citation that was wrong, repealed, or to an
 * instrument that does not exist at all — and that several would have actively misled a lawyer:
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
 * The date the TEXT VINTAGE paragraph directly above was checked — 6 August 2026 — as a value and not only as
 * prose, so the product can tell a lawyer how old this corpus is instead of leaving them to assume it is
 * current. It sits here, against that paragraph, for one reason: the two are the same fact stated twice, and
 * a date kept anywhere else drifts from the prose that justifies it inside a single editing session. Whoever
 * changes one has the other on screen.
 *
 * ⚠️ MOVING THIS DATE IS PART OF EVERY CITATION EDIT, NOT A SEPARATE CHORE. Adding a rule below, retiring
 * one, re-citing one, or re-verifying one against a newer text all change what this date asserts, because
 * what it asserts is that the corpus AS IT NOW STANDS was checked that day. Change it in the same commit and
 * amend the TEXT VINTAGE paragraph to say what you actually checked and against which source. A stale date
 * here is worse than no date at all: an unchanged 2026-08-06 tells the reader the corpus was confirmed
 * current on a day when the entry they are looking at did not yet exist, and it does so in the confident
 * register of a verified fact.
 */
export const CORPUS_VERIFIED_AS_OF = "2026-08-06";

export type Jurisdiction = "dubai" | "abudhabi" | "difc" | "adgm" | "sharjah" | "federal";
export type RuleCategory = "filing" | "procedural" | "service";
export type PeriodUnit = "calendar_days" | "working_days" | "hours" | "months" | "years";

/** Tab order, and the closed set 00031's CHECK constraint mirrors. */
export const JURISDICTIONS: readonly Jurisdiction[] = [
  "dubai",
  "abudhabi",
  "difc",
  "adgm",
  "sharjah",
  "federal",
] as const;

/** Section order within a jurisdiction. */
export const RULE_CATEGORIES: readonly RuleCategory[] = ["filing", "procedural", "service"] as const;

export interface BuiltInRule {
  /** Stable identity, `<jurisdiction>/<localId>`. Used as the calc-history key and half the deadline
   *  source key, so it must never be reused for a different rule. It contains a slash, which a UUID cannot,
   *  so a built-in key and a firm row's id can never collide. */
  key: string;
  jurisdiction: Jurisdiction;
  category: RuleCategory;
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
    titleEn:
      "The defendant must file a memorandum of defence, with signed copies of the supporting documents, within 10 working days of service of the claim",
    titleAr:
      "على المدعى عليه أن يودع إلكترونيًا أو ورقيًا مذكرة بدفاعه وصورًا من مستنداته موقعًا عليها منه خلال عشرة أيام عمل من تاريخ إعلانه بالدعوى",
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
    period: { value: 24, unit: "hours" },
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
    titleEn:
      "An acknowledgment of service must be filed within 14 days of service of the claim form (28 days if served outside the DIFC or Dubai)",
    titleAr:
      "يجب تقديم الإقرار باستلام صحيفة الدعوى خلال أربعة عشر يومًا من إعلانها (وثمانية وعشرين يومًا إذا تم الإعلان خارج المركز أو خارج دبي)",
    citation: "Rules of the DIFC Courts, RDC 11.5 (and RDC 9.57 for service out of the DIFC or Dubai)",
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
    titleEn:
      "A defence must be filed within 28 days of service of the particulars of claim where an acknowledgment of service was filed, otherwise within 14 days",
    titleAr:
      "يجب تقديم مذكرة الدفاع خلال ثمانية وعشرين يومًا من إعلان بيانات الدعوى إذا سبق تقديم الإقرار بالاستلام، وإلا فخلال أربعة عشر يومًا",
    citation: "Rules of the DIFC Courts, RDC 16.9 (extensions by agreement: RDC 16.11)",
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
    titleEn:
      "A defence must be filed and served within 28 days of service of the claim in the Commercial and Civil Division (7 days in Small Claims, 21 on the Fast Track)",
    titleAr:
      "يجب تقديم مذكرة الدفاع وإعلانها خلال ثمانية وعشرين يومًا من إعلان الدعوى أمام دائرة المنازعات التجارية والمدنية (وسبعة أيام في دائرة الدعاوى الصغيرة، وواحد وعشرين يومًا في المسار السريع)",
    citation: "ADGM Court Procedure Rules 2016, r. 44(2), read with r. 35(3) and r. 37(2)",
    sourceUrl: ADGM_CPR_2016,
    period: { value: 28, unit: "calendar_days" },
    verification: "primary",
  },
  {
    key: "adgm/g3",
    jurisdiction: "adgm",
    category: "filing",
    titleEn:
      "Permission to appeal to the Court of Appeal must be applied for within 21 days of the order appealed (7 days for a case-management or interim order; 14 days from the Small Claims Division)",
    titleAr:
      "يجب تقديم طلب الإذن بالاستئناف أمام محكمة الاستئناف خلال واحد وعشرين يومًا من تاريخ الأمر المستأنف (وسبعة أيام بالنسبة لأوامر إدارة الدعوى والأوامر الوقتية، وأربعة عشر يومًا من دائرة الدعاوى الصغيرة)",
    citation: "ADGM Court Procedure Rules 2016, r. 206(2)(c); see also r. 206(2)(a)–(b), r. 206(4), r. 205(6)",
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
    // Same federal provision as dubai/d17 and it must read identically: Abu Dhabi, Dubai and Sharjah are
    // three tabs over ONE Civil Procedure Law, so a provision that says different things in different tabs
    // is a visible product defect, not a jurisdictional nuance. For a while it did exactly that — this entry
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
    sourceUrl:
      "https://u.ae/en/information-and-services/justice-safety-and-the-law/litigation-procedures/civil-cases-",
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
    sourceUrl:
      "https://u.ae/en/information-and-services/justice-safety-and-the-law/litigation-procedures/civil-cases-",
    period: { value: 30, unit: "calendar_days" },
    verification: "secondary",
  },
  {
    key: "sharjah/s2",
    jurisdiction: "sharjah",
    category: "filing",
    titleEn:
      "The defendant must file a memorandum of defence, with signed copies of their documents, within 10 working days of service of the claim",
    titleAr:
      "على المدعى عليه أن يودع مذكرة بدفاعه وصورًا من مستنداته موقعًا عليها منه خلال عشرة أيام عمل من تاريخ إعلانه بالدعوى",
    citation: "Federal Decree-Law No. 42 of 2022 promulgating the Civil Procedure Law, Art. 48(2)",
    sourceUrl:
      "https://u.ae/en/information-and-services/justice-safety-and-the-law/litigation-procedures/civil-cases-",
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
    sourceUrl:
      "https://u.ae/en/information-and-services/justice-safety-and-the-law/litigation-procedures/general-provisions-",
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
    sourceUrl:
      "https://u.ae/en/information-and-services/justice-safety-and-the-law/litigation-procedures/general-provisions-",
    period: null,
    verification: "secondary",
  },
];

/** The whole corpus, in tab order. */
export const BUILT_IN_RULES: readonly BuiltInRule[] = [
  ...DUBAI,
  ...ABU_DHABI,
  ...DIFC,
  ...ADGM,
  ...SHARJAH,
  ...FEDERAL,
];

/** The rules for one jurisdiction, in catalogue order. */
export function rulesForJurisdiction(j: Jurisdiction): readonly BuiltInRule[] {
  return BUILT_IN_RULES.filter((r) => r.jurisdiction === j);
}
