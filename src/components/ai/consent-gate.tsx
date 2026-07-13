"use client";

/**
 * The "your text is sent to OpenAI" notice, shared by every AI feature that sends the user's own content.
 *
 * Extracted from §8's contract-review page in §9, where it was inline JSX. Two things it fixes on the way
 * out: the amber palette had no dark: variants (the readiness review's dark-mode pass missed this block, so
 * the notice was unreadable on a dark theme), and each feature would otherwise have re-implemented the
 * localStorage + server-record dance and drifted.
 *
 * The division of labour is the important part, and it is easy to get wrong:
 *   - localStorage is the UX GATE. It decides whether the banner shows and whether the primary button is
 *     enabled. It is per-browser and a user can clear it; that is fine, because it is not evidence.
 *   - user_ai_consent is the RECORD. A row written by a SECURITY DEFINER RPC that derives identity from the
 *     session, so it cannot be forged or back-dated. This is what the firm shows an auditor.
 *   - Neither is the load-bearing SECURITY boundary. That is the fail-closed, firm-level tenants.ai_enabled
 *     check inside each AI route. A banner is not a permission.
 *
 * They are independent in what they PROVE but not in what they may claim: the gate is only allowed to
 * remember "acknowledged" once the record exists. So the flag is persisted after a successful POST, never
 * before it — otherwise a failed write silently retires the banner forever on that browser and the firm ends
 * up with an acknowledged user and no acceptance row. Within the session the click alone is enough (see
 * sessionAcked): the user must never be blocked on, or re-nagged by, our bookkeeping.
 */

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * localStorage is an EXTERNAL STORE, so it is read with useSyncExternalStore rather than with a
 * setState inside an effect (which React's set-state-in-effect rule rejects, and which costs a
 * cascading render). It is also the SSR-correct choice: the server has no localStorage, and a lazy
 * useState initializer that reads it would hydrate to a different value than it prerendered. The
 * server snapshot below says "acknowledged", so the banner is never in the prerendered HTML and
 * never flashes at a user who accepted it long ago; after hydration the real flag takes over.
 */
const listeners = new Set<() => void>();

/** Keys acknowledged in THIS session. Covers private mode, where setItem throws: the user clicked
 *  accept, so the banner must not immediately reappear even though nothing could be persisted. */
const sessionAcked = new Set<string>();

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  // A `storage` event fires in the OTHER tabs: accept the notice once, and every open tab agrees.
  window.addEventListener("storage", onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function emit() {
  for (const onStoreChange of listeners) onStoreChange();
}

function readAck(storageKey: string): boolean {
  if (sessionAcked.has(storageKey)) return true;
  try {
    return localStorage.getItem(storageKey) === "1";
  } catch {
    return false; // private mode / storage disabled: show the notice rather than assume consent
  }
}

interface ConsentGateProps {
  /** Feature key stored on the consent record, e.g. "email_to_case". */
  feature: string;
  /** Per-browser localStorage key, e.g. "e2c_ai_consent_ack_v1". Distinct per feature and per notice text. */
  storageKey: string;
  title: string;
  notice: string;
  ackLabel: string;
  /** Called with the current acknowledgement state on mount and on acceptance, so the parent can gate its
   *  primary action (`disabled={!canRun || !consentAck}`). */
  onChange: (acknowledged: boolean) => void;
}

export function ConsentGate({
  feature,
  storageKey,
  title,
  notice,
  ackLabel,
  onChange,
}: ConsentGateProps) {
  const acknowledged = useSyncExternalStore(
    subscribe,
    () => readAck(storageKey),
    () => true // server snapshot: see the note above the store
  );

  // Held in a ref because parents pass an inline setter: making onChange a dependency would re-run the
  // notify effect on every parent render, and it is the VALUE, not the callback identity, that matters.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Report the acknowledgement state to the parent so it can gate its primary action. Fires on mount
  // (with the hydrated value) and on every change, which is exactly the old contract.
  useEffect(() => {
    onChangeRef.current(acknowledged);
  }, [acknowledged]);

  const acknowledge = () => {
    // The user clicked, so they are acknowledged RIGHT NOW: banner unmounts, primary action unlocks, and they
    // never wait on the network. sessionAcked (not localStorage) carries that, exactly as it already does in
    // private mode where setItem throws.
    sessionAcked.add(storageKey);
    emit(); // re-read the store -> banner unmounts, parent is notified through the effect above

    // The localStorage flag is written ONLY once the server confirms the record. Writing it first is what let
    // the UX gate and the compliance record diverge: if record_ai_consent failed, the banner still never came
    // back on this browser, so the POST was never retried and the acceptance row an auditor would be shown
    // simply did not exist. Failing to persist is the safe direction — the user is un-nagged for this session,
    // and the next visit re-attempts the record.
    void (async () => {
      try {
        const res = await fetch("/api/ai/consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ feature }),
        });
        if (!res.ok) return; // 502 consent_failed / 401 / 400: leave it unpersisted so it retries next visit
        localStorage.setItem(storageKey, "1");
      } catch {
        /* offline, or private mode rejecting setItem: session ack stands, persistence retries next visit */
      }
    })();
  };

  if (acknowledged) return null;

  return (
    <div
      role="region"
      aria-label={title}
      className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-700 dark:bg-amber-950"
    >
      <div className="flex items-start gap-2">
        <Info
          className="w-4 h-4 text-amber-700 dark:text-amber-300 mt-0.5 flex-shrink-0"
          aria-hidden="true"
        />
        <div className="flex-1">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">{title}</p>
          <p className="text-xs text-amber-800 dark:text-amber-200 mt-1">{notice}</p>
          <Button
            size="sm"
            className="mt-2 bg-amber-600 hover:bg-amber-700 text-white"
            onClick={acknowledge}
          >
            {ackLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ConsentGate;
