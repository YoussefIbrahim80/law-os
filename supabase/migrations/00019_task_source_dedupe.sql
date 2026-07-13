-- E-CASE — 00019: one task per (case, source email, deadline) — enforced by the DATABASE.
--
-- THE BUG THIS CLOSES (found by Mohammed testing live, 13 Jul):
--   §9 stores ONE extraction row per (email, language) so an EN and an AR result can coexist — the same
--   rule §6 established for summaries. But the apply-once ledger (ai_email_extractions.applied_actions)
--   lives ON the row, so the /en row and the /ar row each carried their own independent ledger. Applying
--   the same deadline from each produced the SAME real-world obligation twice on the case: once titled
--   "File eviction claim at the Rental Disputes Centre", once "تقديم دعوى الإخلاء من قبل المكتب القانوني",
--   both due 2026-08-21. A duplicated deadline in a legal practice system is a genuine hazard.
--
-- WHY THE APPLICATION COULD NOT SEE IT: the action key was derived from the deadline's TITLE, which is
--   commentary and therefore differs by language BY DESIGN. So the two ledgers could never have agreed,
--   whatever they compared. The fix is a key built only from SOURCE fields (the due date + the verbatim
--   quote), which are language-invariant — verified against the live rows before choosing them: dueDate was
--   byte-identical across every EN/AR pair, and the quote matched once normalized.
--
-- WHY IT IS ENFORCED HERE AND NOT ONLY IN CODE: the app can now check the sibling row's ledger, and it
--   does. But a check-then-insert is not a guarantee — two tabs, a double submit, a re-analysis, or a
--   relink can all race it. A UNIQUE INDEX cannot be raced. The route catches the resulting 23505 and
--   reports the task as already created, which it is.
--
-- ⚠️ CREATE INDEX is plain, not CONCURRENTLY: `tasks` is small here, and at first apply the three new
--    columns are NULL on every existing row, so the partial index covers nothing. Adding an index to a
--    LIVE large table later needs CREATE INDEX CONCURRENTLY outside a transaction.
SET search_path = public, extensions;

-- Provenance of a task that an AI feature created, so the feature can recognise its own work later.
-- Nullable and unconstrained for hand-made tasks: a task a human typed has no source, and must stay
-- outside the uniqueness rule entirely (two identical manual tasks are the user's business, not ours).
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS source_feature TEXT;  -- e.g. 'email_to_case'
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS source_hash    TEXT;  -- the source email's grounding_hash
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS source_key     TEXT;  -- deadlineSourceKey(): language-invariant

-- The guarantee: for one case, one source document, one deadline — at most one task.
--
-- tenant_id is in the key even though case_id already implies it: it costs nothing, it makes the index
-- usable for a tenant-scoped scan, and it keeps the constraint true on its own terms rather than by
-- relying on a join. The partial WHERE keeps every human-authored task out of the constraint.
CREATE UNIQUE INDEX IF NOT EXISTS tasks_ai_source_unique
  ON public.tasks (tenant_id, case_id, source_feature, source_hash, source_key)
  WHERE source_feature IS NOT NULL;

-- Look up "which deadlines of this email already became tasks on this case" when an extraction is linked,
-- so the UI can show them as already created instead of inviting a click that will only 23505.
CREATE INDEX IF NOT EXISTS idx_tasks_source_lookup
  ON public.tasks (case_id, source_feature, source_hash)
  WHERE source_feature IS NOT NULL;
