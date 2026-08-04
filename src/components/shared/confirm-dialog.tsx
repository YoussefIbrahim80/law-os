"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface ConfirmRequest {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/**
 * The gate in front of anything irreversible (or billable).
 *
 * Built on the shared AlertDialog primitive rather than hand-rolled, because a hand-rolled confirm — a fixed
 * div with `role="dialog"` — has no focus trap, no Escape, no focus return and no RTL-aware close, so a
 * keyboard user can tab straight past it into the page behind and never be told it was there. That was
 * written up in §9 and then duplicated into §5's two pages before being hoisted here.
 *
 * Mount it only when there is something to ask (`state && <ConfirmDialog … />`), so it opens focused.
 *
 * Copy conventions: `title` is a QUESTION naming the object ("Delete this onboarding?"); `body` is the
 * CONSEQUENCE, including what is NOT affected ("The client record itself is not deleted."); `confirmLabel`
 * is the VERB, never "OK".
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction size="sm" variant="destructive" onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
