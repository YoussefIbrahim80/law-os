// GET /api/health — readiness probe for the host + post-deploy smoke test.
//
// Reports the PRESENCE (never the value) of the config the app needs, a cheap DB ping, AND whether the
// later migrations (§8: 00015 chunk cache, 00016 usage ledger + audit; §9: 00018 email extractions +
// generalized audit, 00019 task source-dedupe; §5: 00025 onboarding schema + derivation triggers, and
// 00026/00027's replacement BODIES, observable only since 00043; §3:
// 00031-00042 court rules, their coverage widening and the durable-copy caps) are
// actually applied — so a partially-migrated deploy (where the daily token cap, usage ledger, re-bill
// protection, audit trail, the duplicate-task guard, the onboarding status derivation, or the room a
// court rule needs in the row it is copied into are silently inactive) is VISIBLE instead of a false
// all-clear. Returns 200 only when every CRITICAL check
// passes; the feature migrations are surfaced (migrationsComplete) but do not fail the probe, since the
// routes degrade gracefully until they are applied.
//
// EVERY migration a route depends on must be reflected in migrationsComplete, or the probe is worse than none:
// 00019 was once missing from this map while /apply hard-fails without it, so the one deploy where every
// Create-task click was broken also reported migrationsComplete: true. Reflected means SEEDED FALSE in the
// map literal below, not merely assigned inside the try block — a key that exists only on the success path
// is missing from the body precisely on the call where the DB probe threw, and a key the operator cannot
// see reads as "not probed by this build" rather than "not proven on this database". Two probe techniques are
// used: a table/column HEAD-count for schema migrations (00015/00016/00018/00019), and — because §9's later migrations
// 00020 (prune fn), 00021 (link triggers) and 00022/00023 (grant lockdown) add FUNCTIONS/TRIGGERS/GRANTS that
// PostgREST cannot head-count — an RPC (00024's email_to_case_migrations_ok) that POSITIVELY verifies those
// behavioural objects exist AND the cross-tenant lockdown held. So migrationsComplete now speaks for all of them.
//
// The detailed check map is disclosure-sensitive (config posture), so anonymous callers get ONLY { ok };
// the full body requires the x-health-secret header (= EMBED_CORPUS_SECRET). The DB/migration probe is
// cached briefly so a public endpoint can't be used to hammer the database.

import type { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

type Body = {
  ok: boolean;
  checks: Record<string, boolean>;
  migrations: Record<string, boolean>;
  migrationsComplete: boolean;
};

const CACHE_MS = 5000;
let cache: { at: number; body: Body } | null = null;

async function probe(): Promise<Body> {
  const checks: Record<string, boolean> = {
    openai_key: !!process.env.OPENAI_API_KEY,
    supabase_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabase_anon: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    supabase_secret: !!(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
    embed_worker_secret: !!process.env.EMBED_CORPUS_SECRET, // optional
    // OPERATOR acknowledgment that OpenAI's DPA + Zero-Data-Retention are in place (the substantive protection
    // behind the consent notice — what keeps pasted client/opposing-party PII from being retained or trained
    // on). Not a hard gate (it is paperwork the operator attests), but SURFACED so a firm is not onboarded and
    // sending real correspondence to OpenAI (US) with this silently unset. Set OPENAI_DPA_ACK=1 once signed.
    openai_dpa_ack: !!process.env.OPENAI_DPA_ACK,
    // Whether the client-side error beacon has anywhere to report to. Non-critical, because the product
    // works without it — but §3's deadline calculator is the one surface whose failures are almost entirely
    // invisible from the server: a calculation that throws in the browser, a rule table that will not render,
    // a stale-corpus caveat that never reaches the page all leave no server-side trace at all, and the beacon
    // is the ONLY signal an operator gets that any of it happened. Unset, the app degrades silently and
    // correctly (the beacon is a no-op), which is exactly the failure mode worth surfacing here: nothing
    // breaks, nothing is logged, and nobody finds out. Reported as presence only, never the URL, which can
    // itself carry a collector token.
    error_webhook: !!process.env.ERROR_WEBHOOK_URL, // optional
    db: false,
  };
  // Whether each later feature migration's objects exist (service-role bypasses RLS, so a head count on a
  // present table succeeds and a missing table errors — a reliable "is this migration applied?" signal).
  const migrations: Record<string, boolean> = {
    chunks_00015: false,
    usage_00016: false,
    audit_00016: false,
    email_00018: false,
    task_source_00019: false,
    // 00020-00023 add functions/triggers/grants that PostgREST cannot head-count. 00024's
    // email_to_case_migrations_ok() positively verifies them (fns + triggers exist AND the cross-tenant
    // fns are NOT reachable from a user session), so migrationsComplete no longer goes green without them.
    email_link_00021_00023: false,
    // §5 onboarding: a COLUMN probe for the schema half (00025 adds onboarding.start_date), plus an RPC
    // probe for the behavioural half. The behavioural half is the one that matters — the derivation
    // triggers, the atomic create RPC, the security_invoker progress view and the grant lockdown are all
    // invisible to a head count, and without them ticking a step silently fails to update the checklist's
    // status while every table probe still reports green.
    onboarding_00025: false,
    onboarding_behaviour_00025: false,
    // 00026 and 00027 are §5's follow-ups, and until 00043 NOTHING IN THIS MAP COULD SEE THEM. Both are
    // CREATE OR REPLACE at an UNCHANGED SIGNATURE — 00026 rebuilds create_onboarding_from_template with a
    // byte-identical seven-argument list and recompute_onboarding_status as the same no-arg trigger
    // function, and 00027 rebuilds onboarding_stats at the same RETURNS TABLE shape — while
    // onboarding_migrations_ok() resolves every function it checks by SIGNATURE through to_regprocedure()
    // and satisfies every other assertion it makes out of 00025 alone. So the key above read GREEN, and
    // migrationsComplete read true, on a database whose onboarding average-completion KPI still rendered a
    // NEGATIVE number of days — the exact defect 00027 exists to fix, and one the live click-through had
    // already seen at -0.1 and at -14.6. Not a gap (a missing key reads red and says so) but a FALSE GREEN,
    // which says the opposite of the truth. 00043's onboarding_followups_ok() asserts the BODIES: 00027's
    // GREATEST clamp positioned INSIDE avg() rather than around the finished average, 00026's single
    // c_max_offset bound with the old four-digit regex gone, its IS DISTINCT FROM no-change guard, and the
    // ON DELETE SET NULL it gave onboarding_templates.created_by.
    //
    // ⚠️ THE DEFECT IS §5's / PR #7's, NOT §3's, and the key is here rather than in a §5 file only because
    // this is where it was found. Named for 00027 because that is the half a lawyer can see.
    //
    // ⚠️ AND THIS ONE'S FAILURE MODE RUNS THE OTHER WAY FROM EVERY OTHER KEY IN THIS MAP. The rest go
    // wrongly green when a migration is missed; this one can go wrongly RED when a function body is
    // legitimately REWORDED, because its markers are substrings of source text. A red here therefore has
    // two readings — "apply 00026/00027" and "somebody reworded the clamp and the marker moved" — and
    // 00043's section B lists the exact rewordings that do the latter. Re-run 00043's closing SELECT to see
    // which clause failed; the answer is never to relax the marker back to an existence test.
    onboarding_followups_00027: false,
    // 00028 closes a self-escalation: `profiles` had an UPDATE policy with no WITH CHECK and still ran on
    // Supabase's default table grants, so a user could write their own role/tenant_id. The fix is a REVOKE
    // plus a column-level GRANT — invisible to any column head-count, and exactly the kind of change that
    // can silently not take (00022). profiles_update_locked_down() answers whether it is actually in force.
    profiles_lockdown_00028: false,
    // 00029 adds a statement-level step-cap trigger, length CHECKs, the atomic reorder RPC and the
    // admin-only guard on the firm default. All of them are triggers/functions/constraints, so a column
    // head-count cannot see any of it.
    onboarding_readiness_00029: false,
    // §3 court rules: a COLUMN probe for the schema half (00031 adds court_rules.period_unit, and renames
    // period_days, so its presence also proves the rename ran), plus an RPC probe for everything a column
    // head-count cannot see — the two statement-level caps, the CHECK that stops a caseless (invisible)
    // deadline, the source_url scheme constraint, the duplicate guard on Add-to-case, and the grant
    // lockdown in both directions.
    court_rules_00031: false,
    court_rules_behaviour_00031: false,
    // 00034 rewrites handle_new_user() so the signup trigger stops trusting client-supplied
    // raw_user_meta_data for tenant_id, role and permissions. Nothing about that fix is visible to a table or
    // column probe: it is a FUNCTION BODY, and the table it writes to (`profiles`) is unchanged in shape
    // before and after. The probe therefore has to assert behaviour — signup_trigger_hardened() answers
    // whether the deployed body is the hardened one, not whether the trigger merely exists. That distinction
    // is the whole point here: the vulnerable version and the fixed version are indistinguishable from the
    // outside, so an existence check would have reported green for the entire window in which any anonymous
    // caller could sign up with { tenant_id, role: 'admin' } and be handed a firm-admin identity inside an
    // existing tenant. Note also that this is 00034 and NOT the older 00004, which hardens the same function
    // but lives only on the sibling harden-signup branch — a database migrated from this stack alone never
    // saw it, so the check must not be satisfied by 00004's presence.
    signup_hardened_00034: false,
    // 00035 stops a Storage object being bound to a tenant by string-prefix comparison on an attacker-writable
    // `documents.storage_path`. Its enforcement is a REVOKE of INSERT/UPDATE on `documents` from anon and
    // authenticated (the path is only ever written by the service client) plus a tightened path constraint —
    // and a REVOKE is the single least visible kind of migration there is. No column appears, no column
    // disappears, and a head count on `documents` succeeds identically whether the grant is still there or
    // not. documents_storage_path_locked_down() asserts the privilege state itself.
    //
    // Both of the above assert BEHAVIOUR rather than existence, and on this branch that is not a stylistic
    // preference. court_rules_migrations_ok() was defined in two files at once; re-running the earlier one
    // silently reinstalled the older body, and the probe went on reporting green while the object it was
    // meant to vouch for had been reverted underneath it. A probe that only proves an object EXISTS cannot
    // tell you which version of it exists. These two ask the database what it will actually do.
    documents_lockdown_00035: false,
    // 00037 adds the per-firm suppression of a BUILT-IN rule. Its table is new, so a head count would at
    // least see something — but everything that makes a suppression safe is invisible to one. The row is
    // meant to be insert-and-delete only (a reason a firm can no longer edit after the fact), admin-only,
    // capped, and tenant-isolated with a WITH CHECK; all of that lives in a REVOKE, two trigger bodies and a
    // policy's check expression, and a table that exists with every one of them missing head-counts exactly
    // the same. court_rule_suppressions_ok() asserts the privileges in BOTH directions (UPDATE absent AND
    // SELECT/INSERT/DELETE present, so a revoke that overshot is caught as well as one that never landed),
    // the guard trigger's event bitmap (an UPDATE-only guard is precisely the hole 00029 shipped and 00030
    // had to close), and the SQLSTATEs CR005/CR006/CR007 the bodies raise — because those codes are the
    // contract with src/lib/court-rules.ts, and a reworded raise would leave the structure green while a
    // lawyer read a generic failure instead of "only an admin can do this".
    court_rule_suppressions_00037: false,
    // 00038 locks `audit_log` down to append-by-trigger-only and stamps case_deadlines.updated_by. There is
    // nothing here for a head count to find: the lockdown is a REVOKE (no column appears or disappears, and
    // `audit_log` counts identically whether authenticated can still DELETE from it or not), and the actor
    // stamp is a trigger BODY. court_rules_audit_lockdown_ok() asserts the properties that make each one
    // actually hold — that the stamp trigger is BEFORE, row-level and carries NO WHEN clause (a WHEN clause
    // is the most natural-looking "optimisation" to add, and it is also exactly how a client-supplied
    // updated_by gets back in), and that the delete auditor is SECURITY DEFINER and still names audit_log.
    //
    // Both of these assert BEHAVIOUR rather than existence for the same reason given above for 00034/00035,
    // and on this branch that reason is not hypothetical: court_rules_migrations_ok() was created in two
    // files at once, re-applying the earlier one silently reinstalled the older body, and the probe went on
    // reporting green over a function that had been reverted underneath it. A probe that proves an object
    // EXISTS cannot tell you WHICH VERSION of it exists. Each of these two is therefore created in exactly
    // one migration and owned by it alone.
    //
    // NOTE: both read false on any database the chain has not reached yet, and migrationsComplete is false
    // along with them. That is the honest answer for a chain that is not fully applied — the alternative
    // (omit the probes until someone remembers to add them) is how 00019 came to be missing from this map
    // while every Create-task click was broken and the body still said true.
    audit_lockdown_00038: false,
    // §3.1 coverage: 00039 widens the jurisdiction CHECK to the court systems the corpus now covers, and
    // 00040 adds the subject column plus its own CHECK. Both are CONSTRAINT-CONTENT probes rather than
    // existence ones — see the RPC calls below for why an existing constraint proves nothing here.
    //
    // Seeded false like every other key in this map, and that is the whole function of the literal rather
    // than a formality: a key assigned ONLY inside the try block vanishes from the reported body on exactly
    // the call where the DB probe throws, which is the call an operator is reading it on. Comparing that
    // body against the last deploy, they see a shorter map and conclude "this build does not probe those"
    // when the truth is "those probes did not run". Absent and false are opposite answers to the question
    // being asked, and only false is one this route is entitled to give.
    court_rules_coverage_00039: false,
    court_rules_subject_00040: false,
    // 00042 widens the DURABLE COPY targets — `case_deadlines_len` and `court_rule_calcs_len` — from 300 to
    // the sizes the verified corpus actually needs. Until it lands, fourteen period-bearing rules whose title
    // exceeds 300 characters are REFUSED with 23514 by both Add-to-case and Calculate, on a database where
    // every other key in this map is green. That is the entire reason this key exists: the tables are there,
    // the columns are there, the constraints are there, and the only thing wrong is a NUMBER inside a CHECK.
    // A head count, a column probe and `EXISTS (… WHERE conname = …)` are each true of exactly that broken
    // state — the 00033/00039/00040 lesson again — so court_rules_durable_len_ok() reads the caps out of
    // pg_get_constraintdef and compares the NUMBERS, including the coupling that `description` must stay a
    // fixed margin above `title` (without it, widening `title` alone just moves the 23514 one column along).
    // The margin itself is deliberately NOT restated here. It is an enforced predicate inside 00042 D, this
    // route only reports what that predicate answered, and the number already has three other copies — the
    // SQL, the check script's DESCRIPTION_OVERHEAD_BUDGET and RUNBOOK.md — none of which is compared against
    // any other. A fourth in a comment nothing reads could only ever drift out of step in silence, which is
    // the shape of defect this key exists to catch. Read 00042 D for the value; this key answers only whether
    // the database agrees with it.
    //
    // ⚠️ NARROWER THAN THE OTHER BEHAVIOURAL KEYS, and 00042 says so about itself rather than letting the
    // reader assume otherwise: this is a CATALOGUE probe. It proves the number the constraint carries is
    // large enough, NOT that the constraint is enforced. The honest test is to insert a 1000-character title
    // and watch what the database does, which needs a real tenant and a real case — neither of which this
    // route has. Green here plus a green click-through is what proves the fix; green here alone is a smaller
    // claim than `signup_hardened_00034` or `audit_lockdown_00038` make, and it is recorded, not glossed.
    //
    // Seeded false for the reason spelled out on the 00039/00040 pair above, and because 00042 asked for it
    // in writing — in its STEP 6 and again under "WHO CALLS THIS, AND WHY THE SHAPE OF THE CALL MATTERED",
    // both quoted here by NAME rather than by line number, because this note cited "00042's own lines
    // 416-420" and that file has since grown past them: 416-420 today are the RETURN FALSE arm of
    // court_rules_durable_len_ok(), which says nothing about seeding anything. A line number is a claim about
    // a file that changes without telling you; a heading is one grep away from being checked. The reason
    // itself: a key assigned ONLY inside the try block is ABSENT from the reported
    // body on precisely the call where the DB probe threw, and `.every(Boolean)` iterates the keys that are
    // THERE — so an absent probe is indistinguishable from a passing one. That was finding 10 of this
    // branch's first review. It is not to be reintroduced one key to the right.
    court_rules_durable_len_00042: false,
    // 00044 adds case_deadlines.title_ar / description_ar. It is seeded here for the same reason as the key
    // above, and it is worth saying that this one was ALSO nearly lost the same way: the bilingual fix landed
    // complete in the application — the SELECT, the two write payloads, the renderer — while its migration and
    // this key were both written by nobody, because the decision that required SQL went to agents who did not
    // own any. That is the second time on this branch a fix has been asserted in past tense before its
    // database half existed. The probe is CATALOGUE-READING: true here means the columns and their bound
    // exist, NOT that the app has ever written title_ar. Only attaching a deadline from /en and reading the
    // case on /ar observes that.
    court_rules_bilingual_deadline_00044: false,
    // 00045 — `criminal` in the subject set. Constraint-content, like 00039/00040/00042: the constraint
    // exists and is named identically before and after, and the only difference is one literal inside it.
    court_rules_subject_criminal_00045: false,
  };
  // ── THE MAP AUDITED AGAINST THE WHOLE CHAIN, not just against the migration that prompted this edit.
  // 00042 went missing from here the same way 00019 did, and this is the fourth key in a row to be found by
  // someone reading a MIGRATION rather than reading this map. The header's rule is about EVERY migration a
  // route depends on, so the map was walked end to end against supabase/migrations/. The comparison is
  // written down here so the next reader inherits it instead of redoing it:
  //
  //   COVERED BY A KEY — one line per key, IN THE ORDER THE MAP LITERAL DECLARES THEM, so this list is
  //   checked by reading it down the page beside the literal rather than by re-deriving the comparison. A key
  //   with no line, or a line with no key, IS the defect. The first version of this block was written as a
  //   prose run of migration numbers ending "Nineteen keys": the total was right about the map and the run
  //   beneath it enumerated only eighteen, having silently dropped `court_rules_00031`. A reader reconciling
  //   the map against it would have found an unaccounted-for key and could reasonably have deleted the one
  //   probe that proves 00031's `period_days` → `period_value` rename ran — a comment about completeness that
  //   was itself incomplete, which is this branch's whole failure class in miniature. Hence the shape below:
  //   mechanically comparable, one line at a time, instead of a sentence to be trusted.
  //
  //      1  chunks_00015                   — 00015
  //      2  usage_00016                    — 00016, usage-ledger half
  //      3  audit_00016                    — 00016, audit half
  //      4  email_00018                    — 00018
  //      5  task_source_00019              — 00019
  //      6  email_link_00021_00023         — 00020-00024 (one RPC, defined by 00024)
  //      7  onboarding_00025               — 00025, schema half (the start_date column)
  //      8  onboarding_behaviour_00025     — 00025, behavioural half, AND ONLY 00025's. It is satisfied in
  //                                          full by that one file; key 9 is what covers the follow-ups.
  //      9  onboarding_followups_00027     — 00026 + 00027 (one RPC, owned by 00043). A BODY probe, because
  //                                          both are CREATE OR REPLACE at unchanged signatures and key 8
  //                                          therefore read green over their absence — see the note above
  //                                          the key and 00043's header.
  //     10  profiles_lockdown_00028        — 00028
  //     11  onboarding_readiness_00029     — 00029 + 00030 (one RPC; 00030 REPLACED 00029's body and added
  //                                          the INSERT-bit assertion, so the single key speaks for both)
  //     12  court_rules_00031              — 00031, schema half (the period_unit column, whose presence also
  //                                          proves the period_days → period_value rename ran). THIS IS THE
  //                                          KEY THE PROSE VERSION LOST; it is a different question from 13.
  //     13  court_rules_behaviour_00031    — 00031+00032+00033+00036 (one RPC, owned by 00036, the last file
  //                                          that had to change it — the key name is historical, and
  //                                          RUNBOOK.md says so where it lists the probes)
  //     14  signup_hardened_00034          — 00034
  //     15  documents_lockdown_00035       — 00035
  //     16  court_rule_suppressions_00037  — 00037
  //     17  audit_lockdown_00038           — 00038
  //     18  court_rules_coverage_00039     — 00039
  //     19  court_rules_subject_00040      — 00040
  //     20  court_rules_durable_len_00042  — 00042
  //     21  court_rules_bilingual_deadline_00044 — 00044. Catalogue-reading: it sees the columns and their
  //                                          bound, never a write. The browser gate is what observes the write.
  //     22  court_rules_subject_criminal_00045 — 00045. Its own key rather than a stricter
  //                                          court_rules_subject_ok, because that probe asserts the presence
  //                                          of four values and a five-value constraint satisfies it
  //                                          unchanged — it would stay green on a database 00045 never
  //                                          touched.
  //
  //   COVERED BY THE CRITICAL `db` CHECK, NOT BY THIS MAP — 00001, and 00002 transitively. The head on
  //   `tenants` cannot succeed without 00001, and several keys above select a COLUMN off a table 00002
  //   created (court_rules, ai_email_extractions), so those keys are red without it. Correct as is: a
  //   missing base schema is not a "feature degraded" condition, it is `ok: false`.
  //
  //   OBSERVED ONLY INDIRECTLY, AND SAFELY — 00041. It has no key and needs none: it REWROTE
  //   court_rules_coverage_ok() and court_rules_subject_ok(), and its absence makes those two read FALSE on a
  //   perfectly migrated database (that was 00041's whole bug). Missing 00041 therefore fails RED, which is
  //   the safe direction. A future migration that only rewrites a probe body should be checked for this
  //   property rather than assumed to have it — the unsafe direction is a rewrite that makes a probe read
  //   green more easily.
  //
  //   ✅ WAS THE WORST ENTRY ON THIS LIST, NOW KEY 9 — 00026 and 00027. This block used to record them as
  //   green-over-the-unobserved and stop there: both change FUNCTION BODIES at UNCHANGED SIGNATURES, so key 8
  //   reported them applied when they were not, and migrationsComplete could read true on a database whose
  //   onboarding average-completion KPI still rendered a NEGATIVE number of days. That was a FALSE GREEN and
  //   not a gap, which is why it could not be left as a documented absence the way the entries below are: a
  //   missing key reads red and says so, while this one said the opposite of the truth. 00043 closes it with
  //   onboarding_followups_ok(), asserting the BODIES rather than the signatures. The observation itself was
  //   re-verified against 00025/00026/00027 before the probe was written, not taken from this comment.
  //
  //   ⚠️ NOT OBSERVED, AND NO SQL FUNCTION EXISTS TO OBSERVE THEM — 00003, 00005-00014, 00017.
  //   Named rather than papered over with a probe invented here, because a probe this route made up would be
  //   one more claim that nothing verifies, which is the exact class of defect this round exists to kill.
  //   00003 (tenant-stamp triggers) and 00005-00014/00017 (§6/§7/§8: rate limits, summaries, classification,
  //   pgvector, contract review, AI consent) ship no *_ok() function at all, so there is nothing for this
  //   route to call. `chunks_00015`/`usage_00016`/`audit_00016` head-count tables those migrations' features
  //   sit on, which is coverage of the schema and none of the behaviour. Unlike 00026/00027 above, these are
  //   honest gaps: no key claims them, so nothing here reports them as applied.
  //   The gap is not closable from this file. A probe has to be an SQL function the migration itself defines,
  //   for the reason the 00034/00035 notes give above: a probe written here could only ask questions PostgREST
  //   can answer, and none of these changes is visible to one.
  try {
    const service = createServiceClient();
    const head = (table: string) => service.from(table).select("tenant_id", { head: true, count: "exact" }).limit(1);
    // 00018 is a COLUMN probe, not a table probe: ai_email_extractions has existed since 00002, so its
    // presence proves nothing. Selecting a column 00018 adds (grounding_hash) errors with 42703 until the
    // migration lands. The other half of 00018 — record_ai_audit() — can't be probed the same way, since
    // calling the RPC would write an audit row; the two ship in one migration, so the column stands in.
    // 00019 is a COLUMN probe for the same reason as 00018: `tasks` has existed since 00001, so its presence
    // proves nothing — but source_key is a column only 00019 adds, so selecting it errors (42703) until the
    // migration lands. The index it also creates (tasks_ai_source_unique) is not probeable through PostgREST
    // (pg_catalog is not exposed) and ships in the same migration, so the column stands in for both.
    // email_link_00021_00023 is an RPC probe (00024's email_to_case_migrations_ok), not a table/column head —
    // it returns true only when 00020-00023's fns + triggers exist AND the lockdown held. Missing 00024 (or
    // any of 00020-00023) => error or data!==true => false, which is the correct "not fully migrated" answer.
    const [
      db,
      chunks,
      usage,
      audit,
      email,
      taskSource,
      behavioural,
      onboarding,
      onboardingBehaviour,
      onboardingFollowups,
      profilesLockdown,
      onboardingReadiness,
      courtRules,
      courtRulesBehaviour,
      signupHardened,
      documentsLockdown,
      suppressions,
      auditLockdown,
      coverage,
      subject,
      durableLen,
      bilingualDeadline,
      subjectCriminal,
    ] = await Promise.all([
        service.from("tenants").select("id", { head: true, count: "exact" }).limit(1),
        head("contract_review_chunks"),
        head("ai_usage"),
        head("contract_review_audit"),
        service.from("ai_email_extractions").select("grounding_hash", { head: true, count: "exact" }).limit(1),
        service.from("tasks").select("source_key", { head: true, count: "exact" }).limit(1),
        service.rpc("email_to_case_migrations_ok"),
        // A COLUMN probe, not a table probe: `onboarding` has existed since 00002, so its presence proves
        // nothing — start_date is a column only 00025 adds.
        service.from("onboarding").select("start_date", { head: true, count: "exact" }).limit(1),
        service.rpc("onboarding_migrations_ok"),
        // A FUNCTION-BODY probe, and the first on this route whose subject is a migration that changes
        // NOTHING a catalogue can see — not a column, not a constraint, not a grant, not a trigger's
        // existence. 00026 and 00027 replace three function bodies at unchanged signatures, so the probe
        // immediately above is satisfied by 00025 alone and reports them applied when they are not.
        // 00043's onboarding_followups_ok() reads the deployed source with its comments stripped (a
        // sentence describing a fix is not the fix) and asserts the markers that are the fix.
        service.rpc("onboarding_followups_ok"),
        // A GRANT probe, not a schema probe: `profiles` has existed since 00001 and 00028 adds no column,
        // so nothing about the table's shape reveals whether the lockdown landed.
        service.rpc("profiles_update_locked_down"),
        service.rpc("onboarding_readiness_ok"),
        // A COLUMN probe, not a table probe: `court_rules` has existed since 00002 (unused and empty), so
        // its presence proves nothing — period_unit is a column only 00031 adds.
        service.from("court_rules").select("period_unit", { head: true, count: "exact" }).limit(1),
        service.rpc("court_rules_migrations_ok"),
        // A TRIGGER-BODY probe. There is no column to select and no table to count: the fix is entirely
        // inside handle_new_user(), and the vulnerable and hardened versions have identical outward shape.
        service.rpc("signup_trigger_hardened"),
        // A GRANT probe, like profiles_lockdown_00028 above and for the same reason: 00035's protection is a
        // REVOKE, which changes nothing a head count can observe.
        service.rpc("documents_storage_path_locked_down"),
        // Two more behavioural probes, for the same reason as the two above: a REVOKE and a trigger body are
        // both invisible to a table or column head-count. The suppressions TABLE is new, so a head count on
        // it would return something — but it would return the same something for a table whose UPDATE grant
        // was never revoked, whose guard trigger covers only one verb, and whose policy has no WITH CHECK.
        service.rpc("court_rule_suppressions_ok"),
        service.rpc("court_rules_audit_lockdown_ok"),
        // 00039/00040 — the coverage pass. Both are CONSTRAINT-CONTENT probes rather than existence ones,
        // and the distinction is the entire reason they can fail usefully: `court_rules_jurisdiction_check`
        // and `court_rules_subject_check` both EXIST on a database that has not been migrated, they just
        // list the wrong values. A head count, a column probe and `EXISTS (... WHERE conname = ...)` are all
        // true of exactly the broken state these guard against, which is the 00033 lesson — a probe must
        // assert BEHAVIOUR, and for a CHECK the behaviour is its definition text.
        service.rpc("court_rules_coverage_ok"),
        service.rpc("court_rules_subject_ok"),
        // 00042 — the durable-copy caps. A CONSTRAINT-CONTENT probe for the third time on this branch, and
        // for a sharper reason than the two above: `case_deadlines_len` and `court_rule_calcs_len` exist,
        // are named identically, and constrain the same columns both before and after the migration. The
        // only difference is the integer inside them. Nothing short of reading that integer can tell a
        // database that refuses fourteen rules from one that does not.
        service.rpc("court_rules_durable_len_ok"),
        service.rpc("court_rules_bilingual_deadline_ok"),
        // 00045 — its OWN probe, not a widened `court_rules_subject_ok`. That one asserts the PRESENCE of
        // the four values it knows about, so a five-value constraint satisfies it unchanged and it would
        // stay green on a database where 00045 never ran. A key that cannot go red for its own migration is
        // the defect this branch has now hit ten times.
        service.rpc("court_rules_subject_criminal_ok"),
      ]);
    checks.db = !db.error;
    migrations.chunks_00015 = !chunks.error;
    migrations.usage_00016 = !usage.error;
    migrations.audit_00016 = !audit.error;
    migrations.email_00018 = !email.error;
    migrations.task_source_00019 = !taskSource.error;
    migrations.email_link_00021_00023 = !behavioural.error && behavioural.data === true;
    migrations.onboarding_00025 = !onboarding.error;
    migrations.onboarding_behaviour_00025 = !onboardingBehaviour.error && onboardingBehaviour.data === true;
    // Same shape as every behavioural key: an error means 00043 is not applied, a non-true result means it is
    // applied and reports 00026/00027 are not. Both are "not migrated" and neither reads green — with the one
    // caveat recorded on the key above, that this is the single probe here whose red can also mean a body was
    // reworded out from under its markers.
    migrations.onboarding_followups_00027 = !onboardingFollowups.error && onboardingFollowups.data === true;
    migrations.profiles_lockdown_00028 = !profilesLockdown.error && profilesLockdown.data === true;
    migrations.onboarding_readiness_00029 = !onboardingReadiness.error && onboardingReadiness.data === true;
    migrations.court_rules_00031 = !courtRules.error;
    migrations.court_rules_behaviour_00031 = !courtRulesBehaviour.error && courtRulesBehaviour.data === true;
    // Same shape as every other behavioural probe: an error (the function does not exist yet, so the
    // migration has not been applied) and a non-true result (it exists but reports the protection is NOT in
    // force) are both "not migrated". Neither is allowed to read as green.
    migrations.signup_hardened_00034 = !signupHardened.error && signupHardened.data === true;
    migrations.documents_lockdown_00035 = !documentsLockdown.error && documentsLockdown.data === true;
    // Same shape again, and deliberately so: an error means the function is not there (the migration has not
    // been applied at all), and a false result means it is there and reports the protection is NOT in force.
    // Both are "not migrated", and neither is allowed to read as green. Today both of these are the former.
    migrations.court_rule_suppressions_00037 = !suppressions.error && suppressions.data === true;
    migrations.audit_lockdown_00038 = !auditLockdown.error && auditLockdown.data === true;
    // The pair is reported SEPARATELY rather than ANDed into one flag, because they fail for different
    // reasons and the fix differs: 00039 missing means the UI offers a Ras Al Khaimah tab the database will
    // refuse, and 00040 missing means the subject column is absent and COURT_RULE_COLS degrades the whole
    // firm-rules read. An operator seeing one combined red would have to go and find out which.
    migrations.court_rules_coverage_00039 = !coverage.error && coverage.data === true;
    migrations.court_rules_subject_00040 = !subject.error && subject.data === true;
    // Same shape as every behavioural key above, and the `data === true` half is load-bearing here rather
    // than ceremonial: court_rules_durable_len_ok() returns FALSE (not NULL, not an error) when a cap reads
    // 300, when a constraint is missing entirely, and when its reader cannot parse this Postgres version's
    // rendering of the definition — 00042 collapses all three to false on purpose, because NULL reaching
    // this line would be a third state the map has no column for and `!error && data === true` would then
    // have to answer for it. An error means the function is not there at all (00042 not applied). Both are
    // "not migrated", and neither reads green.
    migrations.court_rules_durable_len_00042 = !durableLen.error && durableLen.data === true;
    migrations.court_rules_bilingual_deadline_00044 =
      !bilingualDeadline.error && bilingualDeadline.data === true;
    // Same shape as every behavioural key: an error means 00045 is not applied at all, a non-true result
    // means the constraint exists but no longer admits `criminal` (or stopped being a closed set). Both are
    // "not migrated"; neither reads green. The UI offers a Criminal filter option the database would refuse
    // on a firm rule, so this red has a concrete user-visible consequence.
    migrations.court_rules_subject_criminal_00045 =
      !subjectCriminal.error && subjectCriminal.data === true;
  } catch {
    checks.db = false;
  }
  const critical = ["openai_key", "supabase_url", "supabase_anon", "supabase_secret", "db"] as const;
  const ok = critical.every((k) => checks[k]);
  const migrationsComplete = Object.values(migrations).every(Boolean);
  return { ok, checks, migrations, migrationsComplete };
}

export async function GET(request: NextRequest) {
  const now = Date.now();
  if (!cache || now - cache.at > CACHE_MS) cache = { at: now, body: await probe() };
  const body = cache.body;
  const status = body.ok ? 200 : 503;

  const secret = process.env.EMBED_CORPUS_SECRET;
  const authed = !!secret && request.headers.get("x-health-secret") === secret;
  // Anonymous callers get only liveness; the detailed posture (incl. migration state) needs the secret.
  return authed ? Response.json(body, { status }) : Response.json({ ok: body.ok }, { status });
}
