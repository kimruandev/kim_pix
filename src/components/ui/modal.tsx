"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/texts/provider";

/** The open dialogs, the newest last: Escape closes only that one, and what was typed in the one behind stays. */
const openDialogs: object[] = [];

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const self = {};
    openDialogs.push(self);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openDialogs.at(-1) === self && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      openDialogs.splice(openDialogs.indexOf(self), 1);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (typeof document === "undefined") return null;
  // In a portal, so a dialog opened from inside a <label> or a <form> does not interact with them.
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <motion.div
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md rounded-2xl border border-white/10 bg-ink-900 p-6 shadow-2xl shadow-black/60"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-ink-400 hover:bg-white/5 hover:text-white"
              aria-label={t("components.ui.modal.fechar")}
            >
              <X className="size-4" />
            </button>
            <h2 className="pr-8 font-display text-xl font-bold text-white">{title}</h2>
            {description && <p className="mt-1.5 text-sm text-ink-400">{description}</p>}
            <div className="mt-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
