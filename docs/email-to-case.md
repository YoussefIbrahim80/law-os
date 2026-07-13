# §9 — AI Email-to-Case

## What

Paste a raw email and get structured fields extracted — sender, sender type, subject, intent, quoted
**deadlines**, and attachment names — plus a **proposed case** to file it under. The lawyer **confirms the
link** (at any confidence, including a manual case search when the AI shortlist misses), and each extracted
deadline can then be turned into a real **task** on the linked case. Persists per language (EN/AR coexist),
with a recent-emails history, firm-wide stats, a consent/audit/erasure surface, and full RTL.

End-to-end flows: paste → extract → propose + confirm-link → apply a deadline as a task, reopen a recent
email, relink/unlink, erase (removes every language row of the email), and process the same email in the
other locale (it is born-linked and its deadlines are already applied — no duplicate work).

## Why

Correspondence triage is high-volume, low-margin legal work: filing an email to the right matter and diarising
its deadlines is exactly the kind of routine step an AI first pass — kept firmly in the loop with a human
confirm — accelerates. It is a routine-extraction feature (the cheapest model), but the *rules* around it are
not cheap: a misfiled email or a missed filing date is a real professional risk, so matching, cross-language
consistency, and the deadline→task guarantee are first-class.

## How

- **Model:** `gpt-4.1-nano` with **Structured Outputs** (strict `json_schema`) so the shape can't drift.
  The model *classifies and extracts*; the app supplies the facts — the matched cases, the client
  derivation, and the deadline→task write are grounded in the DB and re-derived server-side.
- **Matching (three signals, gated):** a file number quoted in the text, the sender's client record
  (`case_parties`), and a tenant-scoped **pgvector** cosine similarity probe (`text-embedding-3-small`,
  reusing §7's engine). The billed similarity probe is skipped when the deterministic facts already fill the
  shortlist. Below a confidence bar nothing is auto-selected; a manual case search reaches any case.
- **The link belongs to the email, not the language it was read in.** One row is stored per `(email,
  language)`; DB triggers make a new sibling **inherit** the case link and **propagate** a relink/unlink
  across the siblings, so confirming on `/en` carries to `/ar`.
- **One task per (case, email, deadline).** Each deadline carries a language-invariant identity
  (`source_key = date#quoteToken`) so the `/en` and `/ar` rows compute the same key; a partial unique index
  makes the duplicate insert impossible. The apply route re-derives the task from the stored row (the client
  sends only an action key), so a caller can't smuggle a title, case, or tenant. A deadline requires a linked
  case (a case-less task would be invisible in-product).
- **Persistence:** `ai_email_extractions` (per-language, idempotency by `grounding_hash`); tasks gain
  `source_feature`/`source_hash`/`source_key`; a generalized `contract_review_audit` (view/apply/link/delete);
  `ai_usage` (token ledger) + `user_ai_consent`.
- **Cost & abuse:** per-action count rate limit (fail-closed) + the per-tenant **daily token cap**, an
  idempotency cache (fails closed, not into a paid call), a min-length floor, and a per-request nonce fence
  (a pasted email is attacker-controllable text).
- **Trust/compliance:** a first-use data-processing **consent** notice naming the cross-border (US) transfer,
  the `ai_enabled` per-firm kill switch (the sole hard gate; the per-user consent row is evidence), a "not
  legal advice" disclaimer, a human confirm before any link, **erase-all-siblings** deletion (with PII-free
  task provenance), opt-in retention, and an access/apply/link/delete audit trail.
- **Ops:** structured JSON logging with a per-request id, `/api/health` (now verifying the behavioural
  migrations + a DPA/ZDR acknowledgment flag), `.env.example` + `supabase/RUNBOOK.md`, and the §9 maintenance
  jobs in `scheduled/crons.sql`.
- **i18n/RTL:** full EN/AR parity; direction **and** language (`contentDir` + `contentLang`) decided per block
  by the content's own script, so an email in one language reads correctly on the other locale's page.

## AI tools used

- OpenAI `gpt-4.1-nano` (Structured Outputs) — the field + deadline extraction and the case proposal.
- OpenAI `text-embedding-3-small` — the similarity match signal (reuses §7's case-embedding corpus).

## Data flow / privacy

The pasted email text (PII — sender/opposing-party names, addresses, their words) and the candidate case
metadata used for matching are sent to OpenAI (US). Before any real firm onboarding: execute an OpenAI DPA +
enable Zero-Data-Retention (an org setting; surfaced at runtime via `OPENAI_DPA_ACK` in `/api/health`), and
honor the in-product consent gate. Erasure removes every language row of an email; the tasks it spawned survive
as work product and carry no free-standing PII. Retention/data residency are documented in `supabase/RUNBOOK.md`.

## Migrations

`00018` (email columns + generalized audit + cap-excludes-embeddings) → `00019` (task source-dedupe columns +
partial unique index) → `00020` (retention prune) → `00021` (per-email link triggers) → `00022` (grant lockdown
+ trigger tenant-resolve fix) → `00023` (finish the lockdown) → `00024` (orphaned-task sweep, audit prune,
behavioural-migration health probe, firm-wide stats RPC + index). Apply order and the graceful pre-migration
fallbacks are in `supabase/RUNBOOK.md`.
