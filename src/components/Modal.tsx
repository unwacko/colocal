"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Native <dialog> modal: focus trapping, Escape to close and inert background
 * come from the browser. Children mount only while open, so forms inside
 * always start from fresh state.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  width = "640px",
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  width?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      el.showModal();
    }
    if (!open && el.open) el.close();
    // WCAG 2.4.3: return focus to the control that opened the dialog.
    if (!open && returnFocus.current?.isConnected) {
      returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={labelledBy}
      style={{ width: `min(${width}, 94vw)` }}
      className="m-auto rounded-2xl border border-line p-0 backdrop:bg-ink/40"
    >
      {open && children}
    </dialog>
  );
}
