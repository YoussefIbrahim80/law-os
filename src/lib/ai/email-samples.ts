/**
 * The two demo emails behind the "Sample (English)" / "Sample (Arabic)" buttons.
 *
 * These deliberately do NOT live in the i18n message files, for two reasons.
 *
 * 1. They are not translations. A sample email is CONTENT, and the same two strings would have to be
 *    duplicated byte-for-byte into en.json and ar.json — the Arabic sample is the Arabic sample whichever
 *    locale you are reading the page in. That is the whole point of them: they exist so you can load an
 *    Arabic email while on /en (and vice versa) and check the off-diagonal, which is where the §8 bilingual
 *    bugs actually lived.
 *
 * 2. next-intl parses a message through ICU MessageFormat, which treats <...> as a rich-text TAG. A realistic
 *    email header — `From: Sara Mansour <sara@firm.ae>` — therefore reads as an unclosed tag with no handler,
 *    t() fails, and next-intl falls back to rendering the key path ("emailToCase.sampleArabic") into the
 *    textarea. Found by loading the page and clicking the button; no type or lint check would ever see it.
 *
 * Both cite file numbers that exist in the demo data, so the deterministic file-number match — the strongest
 * signal the feature has — actually fires.
 */

/** Opposing counsel, quoting file 2024/002 (Employment Contract Termination). Two deadlines, two attachments. */
export const SAMPLE_EMAIL_EN = `From: Sara Mansour <sara.mansour@almasalaw.ae>
To: legal@ecase.ae
Subject: Re: Employment termination claim - file 2024/002

Dear colleague,

Further to our call, my client has reviewed the settlement proposal in file 2024/002 (Employment Contract Termination) and is prepared to settle for AED 85,000, provided the release is signed before the next hearing.

The Labour Court has directed that the reply memorandum be filed by 12 August 2026 at the latest. We would also need your client's response to the settlement offer by 20 July 2026.

Attached: Settlement_Proposal_v2.pdf and Salary_Statements_2025.xlsx.

Kind regards,
Sara Mansour
Al Masa Law Firm`;

/** A court notice, quoting file 2024/099 (عدم دفع المبلغ المستحق). Two deadlines, one attachment. */
export const SAMPLE_EMAIL_AR = `من: قلم المحكمة <clerk@dubaicourts.gov.ae>
إلى: legal@ecase.ae
الموضوع: تأجيل الجلسة - الملف 2024/099

حضرة المحامي المحترم،

نفيدكم بأنه تم تأجيل الجلسة المحددة في الملف رقم 2024/099 (عدم دفع المبلغ المستحق) إلى يوم 15 أغسطس 2026 الساعة التاسعة والنصف صباحًا في القاعة رقم 4.

كما أمهلت المحكمة الطرفين لتقديم المذكرة التكميلية في موعد أقصاه 5 أغسطس 2026، ولن تُقبل أي مذكرة بعد هذا التاريخ.

مرفق طيه جدول الجلسات المعدّل (Hearing_Schedule_Aug2026.pdf).

وتفضلوا بقبول فائق الاحترام،
قلم المحكمة
محكمة دبي الابتدائية`;
