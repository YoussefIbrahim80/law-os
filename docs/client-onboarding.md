# §5 — Client Onboarding

## What

Turn a new client into a tracked intake process: start an onboarding for a real client, work through a
checklist of steps, and see the firm's onboarding load at a glance. Every step is a real row that ticks,
carries an assignee, a due date and notes, and can be added, edited, reordered or removed. A checklist's
status and completion time are **derived from its steps by the database**, so the progress bar, the badge and
the KPI cards cannot disagree with each other.

The checklist comes from a **built-in** standard 12-step UAE onboarding sequence that is always available with
no configuration, or from a **firm-authored template** the firm creates and edits itself. Full EN/AR with RTL.

End-to-end flows: start an onboarding (pick a client by search, pick a template, set a start date and an
owning lawyer) → tick steps as the intake progresses → add, edit, reorder or delete steps → the checklist
reports itself complete when the last step is ticked → delete the onboarding when it is no longer wanted.
Separately: create, rename, delete and set a default template, edit its bilingual steps and their due
offsets, or duplicate the built-in checklist into an editable copy.

## Why

`/onboarding` was one of the most complete-looking mock pages in the app and one of the emptiest. It showed
four hardcoded client records, a stored `progress` percentage that **disagreed with its own step list** (75%
beside a 9-of-12 checklist, 42% beside 5-of-12, because the card read a stored number while the detail bar
computed one), step rows with **no click handler at all** — the checklist could not be ticked — four invented
stat cards, and no way to start an onboarding for a real client.

The tables (`onboarding`, `onboarding_steps`) had existed since `00002` and had never been written to.

## How

- **Persistence:** `onboarding` + `onboarding_steps`, extended by `00025` with an owning lawyer
  (`assigned_to`, an FK to `profiles` — never free text, because `time_entries.lawyer` was free text and the
  same lawyer entered on `/ar` and `/en` split into two people), a `start_date`, per-step assignee/due
  date/notes, Arabic titles, and a completion timestamp. RLS scopes every read and write to the firm; the
  client never sends `tenant_id` or `created_by`.

- **Derived, not stored:** `status` and `completed_at` are computed from the step rows by **two** triggers —
  one on `onboarding_steps` (a step changed) and one on `onboarding` (the parent was written directly). The
  second exists because `authenticated` holds table-wide DML on `onboarding`, so without it a hand-crafted
  write could set `status = 'completed'` on an untouched checklist and it would stick until someone happened
  to touch a step. Progress in the UI is likewise derived in one place (`computeProgress`), which is what
  makes the mock's card-versus-bar disagreement unrepresentable.

- **Atomic create:** `create_onboarding_from_template()` writes the parent and all its steps in one
  transaction, taking **either** a firm template id (its steps are read server-side, so the client cannot
  send steps that do not match the template it named) **or** the built-in step array. A checklist with no
  steps rolls the parent back rather than landing the user on a detail screen for something that was not
  created — the exact partial-save that caused the 12 June revert.

- **The built-in lives in code, not a seed:** `src/lib/onboarding.ts` holds the standard checklist
  bilingually. Seeding it per tenant would cover the firms that exist the day the migration runs and silently
  miss every firm created afterwards, so a new firm would open the feature to an empty picker. The template
  tables are purely additive on top of it, and "Duplicate the standard checklist" is the bridge for a firm
  that wants to customise rather than retype twelve steps.

- **Invariants in the database:** one default template per firm (a partial unique index, kept true by a
  `BEFORE` trigger so "set as default" is one click rather than a clear-then-set pair the client could half
  complete); a step's `completed_at` forced to agree with its `completed` flag; a closed `status` CHECK.
  Two things that must agree is an invariant, and an invariant enforced only by the app is one refactor from
  false.

- **Scale:** per-checklist progress comes from an `onboarding_progress` view (one row per onboarding) rather
  than counting step rows in the browser. Supabase ships PostgREST with `db-max-rows = 1000` and the
  truncation is **silent**, so a firm with ~84 twelve-step checklists would have requested 1,200 step rows,
  received 1,000, and rendered "0 of 0" for the ones that fell off the end — finished work displayed as
  untouched, with no error anywhere. The view is `security_invoker`, without which it would return every
  tenant's rows. Client selection is a server-side search rather than a flat dropdown, for the same
  truncation reason.

- **Trust:** no stat card is hardcoded — the four KPIs are an RLS-scoped aggregate, and an un-loaded number
  renders a dash rather than a fabricated `0` ("no checklist has finished yet" and "finished in zero days"
  are different claims). Deleting a client cascades to their checklist, which is correct but must not be
  silent, so the clients page now counts the affected rows and says so in its confirm.

- **Honest failure:** every failure path maps the Postgres CODE to localized copy through one shared
  `friendlyError` helper — a raw English `column … does not exist` inside an RTL panel is not an error
  message. A mutation failure renders above the list/detail switch rather than in the state that gates the
  list, so a failed delete cannot blank a healthy list or vanish entirely from the detail view. A failed
  read is never rendered as an empty state, a not-yet-loaded number renders a dash, and the 200-row list cap
  is disclosed rather than presented as the whole set.

- **Ops:** every §5 write goes browser → PostgREST, so nothing in the feature passes through a server route
  and a failed write used to produce a banner for the user and no signal at all for whoever operates the app.
  `POST /api/log/client-error` is the missing half: an authenticated, allow-listed sink that puts a
  browser-side failure into the same JSON-line log and `ERROR_WEBHOOK_URL` as every route. The tenant is
  resolved server-side from the session (never the body), `feature`/`action` are matched against fixed sets
  and `code` against a strict pattern so the fields an alert groups on cannot be filled with free text, and
  the message is truncated — it carries an error's own text, never anything the user typed.
  `/api/health` gained a column probe (`onboarding_00025`) and a behavioural probe
  (`onboarding_behaviour_00025` → `onboarding_migrations_ok()`) that verifies the triggers are attached, the
  RPCs exist, the unique index is present, the view is `security_invoker`, and the grant lockdown held in
  both directions, plus `onboarding_readiness_00029` for the readiness triggers and constraints. Apply order
  and the graceful pre-migration fallbacks are in `supabase/RUNBOOK.md`. No new env var, and nothing to add
  to `scheduled/crons.sql` — both foreign keys cascade, so §5 has no orphan class.

- **i18n/RTL:** a new `onboarding` namespace in both message files at full parity, including ICU plurals with
  Arabic's dual/few/many forms. Firm-authored content (step titles, template names) is bilingual **by column**
  rather than by message file, because it cannot be re-translated after the fact; it renders with
  `contentDir`/`contentLang` so an Arabic step title reads correctly on `/en` and an English one on `/ar`,
  while page-locale commentary inherits the page direction. Directional icons flip by locale, dates use a
  month-name format and are never forced to `dir="ltr"`, and a date-only value is formatted in UTC so a due
  date never renders a day early.

## AI tools used

None at runtime — §5 makes no model call, and is the first feature on this stack for which the token-cap,
consent and DPA machinery is irrelevant.

During development: Claude Code and Cursor, both disclosed. The migration and the application code were each
put through a multi-lens adversarial review before shipping.

The SQL review found ten defects, including a lost update on the derived status under concurrent step ticks
and the silent progress truncation described above; all were fixed before the application code was written
against the final schema. The application review then found more, across six lenses — the highest-severity
being a failed delete that was invisible from the detail view and replaced the whole list from the list view.
Also fixed from it: an in-flight step write that could land in a different checklist's rows after navigation,
KPI cards that fabricated `0` while loading, a detail bar that read "0 of 0" for a 9-of-12 checklist during
load, reorder buttons that blurred themselves mid-write and dropped keyboard focus to the document body, a
failed client search rendered as "no matching clients", a delete confirm that said "and 0 steps" when the
count had failed, and — the one a code reviewer would not have caught from the diff alone — the Arabic
translation calling a client عميل where the rest of the app calls the same record موكل.

## Data flow / privacy

Nothing leaves the firm's Supabase project. Client names, step text and notes are read and written by the
browser client under RLS; there is no server route, no third-party call and no file storage. A client's
deletion removes their checklist and its steps by cascade, so a right-to-erasure request needs no separate
sweep for this feature.

## Migrations

`00025` (onboarding columns + template tables + derivation/default triggers + create/stats RPCs + progress
view + health probe + indexes) → `00026` (code-review follow-ups: a no-change guard on the derivation
trigger, one due-offset bound across both create paths, `created_by ON DELETE SET NULL`, and dropping two
indexes `00025` made redundant) → `00027` (the "Avg. time" KPI could report a negative duration; each row's
elapsed time is now floored at zero inside the average) → `00029` (readiness: one step cap across both
insert paths, length limits in the database, an atomic reorder, and the admin-only firm default) → `00030` (that guard, on INSERT too). Apply order
and the graceful pre-migration fallbacks are in `supabase/RUNBOOK.md`.

## Product-readiness decisions

Two gaps the readiness review raised are DECISIONS, recorded here rather than silently left open.

**Authorization inside a firm.** Only one thing in §5 is restricted: which template is the firm DEFAULT,
because that decides what every colleague gets when they start a checklist — firm configuration, the same
class as the AI kill switch, and `00029` D + `00030` enforce it in the database — on INSERT as well as
UPDATE, because the first attempt guarded only the button and a member could still create a template that
arrived already flagged default. Everything else — creating, renaming,
editing and deleting templates, and deleting a checklist — remains open to any member of the firm. That is
deliberate on two grounds: gating template *deletion* while leaving step deletion open would be theatre (you
can empty a template one step at a time), and per-checklist deletion is the same class of action as deleting
a case or a client, which this app already lets any member do. Tightening THAT is an app-wide change to how
`profiles.role` and `profiles.permissions` are used — worth doing, but not something §5 should decide alone.

**Retention.** Completed onboardings and their steps are kept indefinitely. There is no scheduled prune, and
that is intentional: an onboarding record is evidence of how an engagement began, which a firm has reason to
keep for as long as it keeps the client. The erasure path is the client's — deleting a client cascades their
checklist and every step, which is why the compliance note above can say a right-to-erasure request needs no
separate sweep. If a firm ever wants time-based pruning it belongs next to §9's `00020`, keyed on
`completed_at`, and it must not run before someone decides what the retention period actually is.

## What the live click-through found

Static review and scripted DB checks both passed before the feature was ever loaded in a browser, and both
missed the one user-visible defect: the "Avg. time" card read **-0.1 days** on `/en` and **‎-0.1 يوم** on
`/ar`. `completed_at - start_date` has no constrained sign — `start_date` is a user-chosen DATE defaulting to
today in LOCAL calendar parts, so a checklist created and finished in the first hours of a Gulf day measures
slightly negative, and an ordinary future start date measures about -30 (one such row pulled the firm-wide
average to -14.6). Fixed in `00027`. Everything else held up: the twelve built-in steps render their Arabic
titles on `/ar`, the checkbox and progress bar mirror, an English-authored note keeps `dir="ltr"` inside the
RTL page while the step title around it stays Arabic, and a due date edited on `/en` reads back as
"15 سبتمبر 2026".
