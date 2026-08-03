"use client";

import { useCallback, useRef, useState } from "react";

/**
 * A screen-reader announcer for a persistent `aria-live` region.
 *
 * The subtlety this exists for: React does not mutate a DOM text node when the new string equals the old
 * one, so a REPEATED identical message ("Step completed" for a second step, "Deleted" for a second row) is
 * never re-announced — silent at exactly the moment the per-item confirmation matters. Appending an
 * alternating zero-width space keeps the text always-changing without changing what is read aloud.
 *
 * Written three times across §9 and §5 before being hoisted here.
 *
 * Usage: render `<div className="sr-only" role="status" aria-live="polite">{announce}</div>` as a
 * PERSISTENT node — outside every conditional branch, so it cannot unmount at the moment it has something
 * to say — and call `announce(msg)` from handlers.
 */
export function useAnnouncer(): { message: string; announce: (msg: string) => void; clear: () => void } {
  const [message, setMessage] = useState("");
  const seqRef = useRef(0);

  const announce = useCallback((msg: string) => {
    seqRef.current += 1;
    setMessage(msg + "​".repeat(seqRef.current % 2));
  }, []);

  const clear = useCallback(() => setMessage(""), []);

  return { message, announce, clear };
}
