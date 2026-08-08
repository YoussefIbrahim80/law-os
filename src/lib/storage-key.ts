// The one and only rule for what a §8 contract Storage key may look like — shared by the single WRITER
// (upload/route.ts) and every READER (document/route.ts POST + DELETE, delete/route.ts) so the two can
// never drift apart.
//
// WHY THIS MODULE EXISTS AT ALL. `documents.storage_path` is a plain text column on a table that
// `authenticated` holds Supabase's default table-wide DML grant on, so its value has to be treated as
// ATTACKER-CONTROLLED even though the product only ever writes it from the service-role upload route: a
// tenant member can plant or rewrite a row through PostgREST directly. Every read path then hands the
// stored value to the SERVICE-ROLE Storage client, which bypasses both RLS and Storage policies, so that
// one string is the entire authorization decision for "which object do we hand out".
//
// The guard this replaces was `objectKey.split("/")[0] !== rowTenantId` — a PREFIX check. It asks only
// "does the key START in your tenant's folder", which a traversal segment walks straight back out of:
// `contracts/<yours>/../<theirs>/<uuid>.pdf` has the caller's own tenant as its first segment and so
// passed. It was not caught by the DB either, because 00014's backstop CHECK was
// `storage_path LIKE 'contracts/' || tenant_id::text || '/%'`, and `%` is a wildcard that a `..` payload
// satisfies just as happily.
//
// AND THE LIBRARY DOES NOT SAVE US. @supabase/storage-js interpolates the key RAW into the request URL
// (`${url}/object/sign/${bucketId}/${path}` — no encodeURIComponent anywhere), and the WHATWG URL parser
// then normalises dot segments away BEFORE the request is sent. Verified empirically:
// `new URL("https://h/object/sign/contracts/<A>/../../otherbucket/x.pdf").pathname` collapses to
// `/object/sign/otherbucket/x.pdf`. The traversal escapes the tenant folder AND the bucket. So the key
// must be validated as a whole, here, before it is ever passed to the client.
//
// THE APPROACH IS AN ALLOW-LIST OF THE COMPLETE SHAPE, not a blacklist of dangerous sequences. A
// blacklist has to enumerate `..`, `%2e%2e`, `%252e`, backslashes, empty segments, NUL, newlines, and
// whatever encoding someone thinks of next; an allow-list whose alphabet is `[0-9a-f]`, `-`, `/`, `.`
// and two literal extensions, with a FIXED segment count of three, makes all of them structurally
// unrepresentable and cannot go stale. `%` is not in the alphabet, so every percent-encoded form dies on
// its first character regardless of how many times it was encoded; `.` appears only in the final
// extension, so a dot segment cannot match; the fixed segment count is what stops a bucket escape.
//
// A deliberate non-goal: this module NEVER normalises, decodes, trims or otherwise repairs its input
// before matching. Normalisation is where traversal bugs are born — a canonicaliser that disagrees with
// the consumer's canonicaliser by one step is exactly the class of bug being fixed. Reject and return.
//
// This is defence in depth, not the only defence: migration 00035 adds a strict CHECK constraint of the
// same shape (`documents_contracts_path_shape`), which no role can bypass, so a future regression that
// drops these calls is still not exploitable. Both ends are fixed on purpose.

/** The private Supabase Storage bucket §8 contracts live in. */
export const CONTRACTS_BUCKET = "contracts";

/** The only extensions upload/route.ts accepts (its EXT_CONTENT_TYPE keys), and so the only ones a key
 *  can legitimately end in. */
export const CONTRACT_EXTENSIONS = ["pdf", "docx"] as const;
export type ContractExt = (typeof CONTRACT_EXTENSIONS)[number];

// Canonical lowercase 8-4-4-4-12. Both segments are machine-generated — the tenant folder is a Postgres
// `uuid` rendered by PostgREST and the filename is `crypto.randomUUID()` — and both render lowercase, so
// the pattern is deliberately case-SENSITIVE. An uppercase variant is not a legitimate key this product
// ever wrote, and accepting one would widen the alphabet to letters for no gain.
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

// Anchored at both ends against the WHOLE stored path, bucket segment included. In JavaScript `$` means
// end-of-input outright (unlike Postgres/Python, where it also matches before a trailing newline), so a
// smuggled `"…/x.pdf\n…"` cannot match — no `\n` special-casing is needed here.
const CONTRACT_KEY_RE = new RegExp(`^${CONTRACTS_BUCKET}/(${UUID})/${UUID}\\.(${CONTRACT_EXTENSIONS.join("|")})$`);

const BUCKET_PREFIX = `${CONTRACTS_BUCKET}/`;

export type ContractObjectKey = {
  ok: true;
  /** Always "contracts" — the bucket segment, stripped off so the remainder can be handed to the client. */
  bucket: typeof CONTRACTS_BUCKET;
  /** The tenant folder, proven byte-for-byte equal to the row's own tenant_id. */
  tenantId: string;
  /** "<tenant-uuid>/<file-uuid>.<ext>" — exactly what @supabase/storage-js should be given. */
  objectKey: string;
  ext: ContractExt;
};

export type ContractKeyReason =
  /** No stored path at all (NULL / empty column). */
  | "empty"
  /** Not a §8 upload: a legacy or seeded row (the demo `demo/…` paths) with no object in this bucket. */
  | "not_contracts"
  /** Claims to be a §8 upload but is not the canonical three-segment key — traversal, extra segments,
   *  a wrong extension, an encoded payload, anything at all that is not the exact shape. */
  | "bad_shape"
  /** Well-formed, but its tenant folder is not the folder of the row that carries it. */
  | "tenant_mismatch";

export type ContractKeyError = { ok: false; reason: ContractKeyReason };

export type ContractKeyResult = ContractObjectKey | ContractKeyError;

/**
 * Validate a stored `documents.storage_path` and, only if it is beyond question, return the object key
 * to hand to Supabase Storage.
 *
 * Returns a DISCRIMINATED UNION rather than throwing. The three call sites have no try/catch around this
 * logic and each does something different with a failure — the download route answers 404 `no_file` for a
 * legacy path but 404 `not_found` for a malformed one, and the review-delete path silently skips the
 * Storage removal — so a union lets every site keep its existing control flow and status codes exactly.
 * A throw would force new try/catch scaffolding into all three and invite one of them to swallow an
 * unrelated error along with this one.
 *
 * `rowTenantId` must be the tenant_id of the SAME row the path was read from. A missing or empty tenant
 * is a `tenant_mismatch`, never a pass: an unknown tenant is not a matching tenant.
 */
export function parseContractObjectKey(
  storagePath: string | null | undefined,
  rowTenantId: string | null | undefined
): ContractKeyResult {
  if (typeof storagePath !== "string" || storagePath.length === 0) {
    return { ok: false, reason: "empty" };
  }

  // Checked before the shape so a legacy/seeded row stays distinguishable from an attack. The three live
  // seed rows point at `demo/…` and have no object in this bucket at all; the product's answer for them
  // is "this document has no downloadable file", which is a different thing to say than "not found".
  if (!storagePath.startsWith(BUCKET_PREFIX)) {
    return { ok: false, reason: "not_contracts" };
  }

  const match = CONTRACT_KEY_RE.exec(storagePath);
  if (!match) {
    return { ok: false, reason: "bad_shape" };
  }

  // Exact, case-sensitive equality against the row's own tenant. This is the half of the check that the
  // shape alone cannot do: a perfectly canonical key belonging to ANOTHER firm is still not ours to sign.
  // RLS already proved the ROW is the caller's, so binding the object to the row's tenant binds it to the
  // caller.
  const tenantId = match[1];
  if (typeof rowTenantId !== "string" || rowTenantId.length === 0 || tenantId !== rowTenantId) {
    return { ok: false, reason: "tenant_mismatch" };
  }

  // Built by slicing the MATCHED string, not the raw input. The two are identical here because the
  // pattern is anchored at both ends, and that is precisely the point: there is no leftover of the input
  // that the regex did not account for, so nothing unvalidated can survive into the key we hand out.
  return {
    ok: true,
    bucket: CONTRACTS_BUCKET,
    tenantId,
    objectKey: match[0].slice(BUCKET_PREFIX.length),
    ext: match[2] as ContractExt,
  };
}

/**
 * Mint the storage path for a NEW upload — the single writer's counterpart to the readers' validator.
 *
 * It composes the key and then runs it back through `parseContractObjectKey`, so the writer is held to
 * the byte-identical rule the readers enforce and the DB CHECK will accept. That round trip is what makes
 * this one rule with one enforcement point instead of two definitions that agree today: if the shape ever
 * changes, a writer that forgot to follow suit fails here, at upload time, in the developer's face —
 * rather than silently producing rows that every reader refuses to serve.
 *
 * Returns the same union so the caller can fail its request cleanly; a malformed tenant id from the
 * `get_user_tenant_id()` RPC is the only realistic way it can fail.
 */
export function buildContractStoragePath(tenantId: string, ext: string): ContractKeyResult {
  const candidate = `${CONTRACTS_BUCKET}/${tenantId}/${crypto.randomUUID()}.${ext}`;
  return parseContractObjectKey(candidate, tenantId);
}

/** The full value to persist in `documents.storage_path` for a validated key (bucket segment included).
 *  Readers are handed `objectKey`; the column stores the bucket too, and has since the feature shipped. */
export function contractStoragePath(key: ContractObjectKey): string {
  return `${key.bucket}/${key.objectKey}`;
}
