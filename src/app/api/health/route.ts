// GET /api/health — readiness probe for the host + post-deploy smoke test.
//
// Reports the PRESENCE (never the value) of the config the app needs, a cheap DB ping, AND whether the
// later migrations (§8: 00015 chunk cache, 00016 usage ledger + audit; §9: 00018 email extractions +
// generalized audit, 00019 task source-dedupe; §5: 00025 onboarding schema + derivation triggers) are
// actually applied — so a partially-migrated deploy (where the daily token cap, usage ledger, re-bill
// protection, audit trail, the duplicate-task guard, or the onboarding status derivation are
// silently inactive) is VISIBLE instead of a false all-clear. Returns 200 only when every CRITICAL check
// passes; the feature migrations are surfaced (migrationsComplete) but do not fail the probe, since the
// routes degrade gracefully until they are applied.
//
// EVERY migration a route depends on must be reflected in migrationsComplete, or the probe is worse than none:
// 00019 was once missing from this map while /apply hard-fails without it, so the one deploy where every
// Create-task click was broken also reported migrationsComplete: true. Two probe techniques are used: a
// table/column HEAD-count for schema migrations (00015/00016/00018/00019), and — because §9's later migrations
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
    // NOTE: 00036/00037/00038 are not applied to the live database yet, so these two read false today and
    // migrationsComplete is false with them. That is the honest answer for a chain that is not fully
    // applied — the alternative (omit the probes until someone remembers to add them) is how 00019 came to
    // be missing from this map while every Create-task click was broken and the body still said true.
    audit_lockdown_00038: false,
  };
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
