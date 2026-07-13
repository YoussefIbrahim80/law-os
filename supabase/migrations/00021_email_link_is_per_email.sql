-- E-CASE — 00021: an email's CASE LINK belongs to the email, not to the language it was read in.
--
-- THE BUG (found by Mohammed testing live, 13 Jul):
--   §9 stores one ai_email_extractions row per (email, language) so an EN and an AR result can coexist.
--   matched_case_id lived on the ROW, so linking the /en row left the /ar row unlinked: process the same
--   email on the other locale and the product asks you to link it again, having already been told.
--
--   It is the SAME reasoning error 00019 fixed one layer down, and it is worth naming precisely, because it
--   is the trap this whole feature keeps walking into. §9 splits every field into SOURCE (a fact about the
--   email) and COMMENTARY (a fact about the reader). The right question for any piece of state is which side
--   it falls on. A deadline's TITLE is commentary. Its OBLIGATION is source. And which case an email belongs
--   to is source: it is a property of the correspondence, not of who is looking at it. So it must be shared
--   by every language row of that email — and it was not.
--
--   Worse than the nuisance: two rows could DISAGREE. Link the English row to case A and the Arabic row to
--   case B and the firm's file has one email in two matters, with nothing to reconcile them.
--
-- WHY IN THE DATABASE: the app could keep the rows in step, and it now does (the confirm route propagates,
--   and reconciles each sibling's apply-once ledger against the tasks that actually exist on the new case).
--   But "two rows that must agree" is an invariant, and an invariant enforced only by the code that happens
--   to write it is one refactor away from being false. Here it holds for every writer, including a hand-run
--   UPDATE in the SQL editor.
--
-- Rows are siblings when they share (tenant_id, grounding_hash) — the hash of the capped email text, so it
-- is the same for both language runs by construction.
SET search_path = public, extensions;

-- ============================================================
-- 1. A new row INHERITS the link a sibling already has.
--    Covers the ordinary case: /en is linked, the user then runs the same email on /ar. The AR row is born
--    linked, so the product does not ask a question it has already been answered.
-- ============================================================
CREATE OR REPLACE FUNCTION public.inherit_email_link()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  -- Only when the caller did not assert a link itself, and only when we have a hash to match siblings on.
  IF NEW.matched_case_id IS NULL AND NEW.grounding_hash IS NOT NULL THEN
    SELECT e.matched_case_id INTO NEW.matched_case_id
    FROM public.ai_email_extractions e
    WHERE e.tenant_id = NEW.tenant_id
      AND e.grounding_hash = NEW.grounding_hash
      AND e.matched_case_id IS NOT NULL
    ORDER BY e.created_at DESC
    LIMIT 1;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.inherit_email_link() FROM PUBLIC;

DROP TRIGGER IF EXISTS inherit_email_link ON public.ai_email_extractions;
CREATE TRIGGER inherit_email_link
  BEFORE INSERT ON public.ai_email_extractions
  FOR EACH ROW EXECUTE FUNCTION public.inherit_email_link();

-- ============================================================
-- 2. A link CHANGE PROPAGATES to the siblings.
--    Covers linking, relinking and unlinking from either locale: whichever row the human confirmed on, all
--    rows for that email agree afterwards. NULL propagates too — an unlink is equally an assertion.
--
--    pg_trigger_depth() is the recursion fence: the UPDATE below fires this same trigger on each sibling,
--    which would otherwise chase its own tail. At depth > 1 we are inside our own propagation, so stop.
-- ============================================================
CREATE OR REPLACE FUNCTION public.propagate_email_link()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NULL;
  END IF;
  IF NEW.grounding_hash IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.ai_email_extractions e
     SET matched_case_id = NEW.matched_case_id
   WHERE e.tenant_id = NEW.tenant_id
     AND e.grounding_hash = NEW.grounding_hash
     AND e.id <> NEW.id
     AND e.matched_case_id IS DISTINCT FROM NEW.matched_case_id;

  RETURN NULL;
END; $$;
REVOKE ALL ON FUNCTION public.propagate_email_link() FROM PUBLIC;

DROP TRIGGER IF EXISTS propagate_email_link ON public.ai_email_extractions;
CREATE TRIGGER propagate_email_link
  AFTER UPDATE OF matched_case_id ON public.ai_email_extractions
  FOR EACH ROW
  WHEN (OLD.matched_case_id IS DISTINCT FROM NEW.matched_case_id)
  EXECUTE FUNCTION public.propagate_email_link();

-- ============================================================
-- 3. Back-fill the rows that already diverged (yours have: an /en row linked, its /ar twin not).
--    Give every unlinked row the link its newest linked sibling holds. This cannot invent a link — it only
--    copies one a human already confirmed for that exact email.
-- ============================================================
UPDATE public.ai_email_extractions target
   SET matched_case_id = src.matched_case_id
  FROM (
    SELECT DISTINCT ON (tenant_id, grounding_hash)
           tenant_id, grounding_hash, matched_case_id
      FROM public.ai_email_extractions
     WHERE matched_case_id IS NOT NULL
       AND grounding_hash IS NOT NULL
     ORDER BY tenant_id, grounding_hash, created_at DESC
  ) src
 WHERE target.tenant_id = src.tenant_id
   AND target.grounding_hash = src.grounding_hash
   AND target.matched_case_id IS NULL;

-- NOTE on the apply-once ledger: applied_actions is NOT propagated here, and deliberately. Its keys embed the
-- deadline TITLE, which is commentary and therefore language-specific by design, so an EN key is meaningless
-- in an AR row. The confirm route reconciles each sibling's ledger against the tasks that ACTUALLY EXIST on
-- the linked case (matching on tasks.source_hash + the language-invariant deadlineSourceKeys), which is the
-- only correct way to answer "has this obligation already become a task?" — and 00019's unique index is the
-- backstop if anything still slips through.
