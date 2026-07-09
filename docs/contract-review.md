# §8 — AI Contract Review

## What

Paste or upload (PDF/DOCX) a commercial contract and get a clause-by-clause AI review: each clause gets a
status (No issues flagged / Needs revision / Critical), an annotation grounded in the wording and UAE law,
a suggested edit, and redlines; plus a derived risk score, key actions, and a contract overview. The
feature also surfaces **similar precedent clauses** drawn from the firm's *own* past reviews (clause-level
semantic search), persists per language (EN/AR coexist), and exports an Arabic-capable redline PDF.

End-to-end flows: paste, upload → extract → store, reopen a library document, reopen a recent review,
re-review (supersedes the prior one), delete/erase, optional case-linking, and per-clause precedents.

## Why

Contract review is repetitive, high-volume legal work where an AI first pass — grounded and clearly
disclaimed — saves a lawyer time while keeping them in the loop. The precedent search turns the firm's
review history into an asset ("how did we handle this clause before?"). It is the app's flagship AI
feature and its most expensive call, so cost, correctness, and trust controls are first-class.

## How

- **Model:** `gpt-4.1` with **Structured Outputs** (strict `json_schema`) so the shape can't drift; the
  headline risk score + risk bars are **derived** from clause statuses (never a model number that could
  contradict the clauses). Long contracts are split on paragraph boundaries and reviewed with **bounded
  concurrency** (chunk-and-stitch), with a per-chunk result cache so a transient failure doesn't re-bill
  billed chunks.
- **Precedent search:** each reviewed clause is embedded with `text-embedding-3-small`; a tenant-scoped
  exact pgvector cosine-kNN RPC returns similar clauses, excluding every review of the same contract
  (by `grounding_hash`). The lookup reuses a clause's already-stored embedding when available (no re-bill).
- **Extraction:** client-side `pdf.js` + `mammoth` (dynamically imported), with a Safari `ReadableStream`
  async-iterator polyfill.
- **Storage:** private `contracts` bucket; server-mediated upload/download (service-role writes; RLS read
  authorizes the signed URL, which is tenant-prefix-bound).
- **Persistence:** `contract_reviews` (per-language, idempotency by `grounding_hash`), `clause_embeddings`,
  `contract_review_chunks` (transient-failure cache), `ai_usage` (token ledger), `contract_review_audit`.
- **Cost & abuse:** per-action count rate limit + a per-tenant **daily token cap** (`ai_usage`), an
  idempotency cache, a min-length floor, and a chunk cap. Usage is recorded per call and surfaced to the
  firm (remaining budget) + admin toggle for the AI kill switch.
- **Trust/compliance:** a first-use **data-processing consent** gate (contract text → OpenAI/US),
  `ai_enabled` per-firm kill switch (fail-closed on the consent decision), a persistent "not legal advice"
  disclaimer on the results surface, softened "No issues flagged" wording, honest truncation/risk-
  understatement warnings, a delete/erasure path (review + embeddings + Storage object), and an
  access/export audit trail.
- **Ops:** structured JSON logging, `/api/health`, `.env.example` + `supabase/RUNBOOK.md`, and checked-in
  `scheduled/crons.sql` for the durable workers + prunes.
- **i18n/RTL:** full EN/AR parity, localized error codes, RTL layout + Arabic PDF.

## AI tools used

- OpenAI `gpt-4.1` (Structured Outputs) — the clause review.
- OpenAI `text-embedding-3-small` — clause + case embeddings for precedent search.
- `pdf.js` / `mammoth` — client-side text extraction.
- `@react-pdf/renderer` (+ bundled IBM Plex Sans Arabic) — the redline PDF.

## Data flow / privacy

Client contract text (PII) is sent to OpenAI (US). Before any real firm onboarding: execute an OpenAI
DPA + enable Zero-Data-Retention on the account (ZDR is an org setting), and honor the in-product consent
gate. Data residency and retention are documented in `supabase/RUNBOOK.md`.

## Migrations

`00013` (schema + clause pgvector) → `00014` (documents tenant-prefix constraint) → `00015` (grounding-
aware precedent RPC + chunk cache) → `00016` (usage ledger + audit + per-action limits + retention). Apply
order and the graceful pre-migration fallbacks are in `supabase/RUNBOOK.md`.
