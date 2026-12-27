"use client";

import { useEffect, type ReactNode } from "react";

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:flex lg:items-center lg:justify-center lg:p-8">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="animate-sheet pb-safe absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-[28px] bg-surface lg:animate-pop lg:relative lg:inset-auto lg:max-h-[88dvh] lg:w-full lg:max-w-lg lg:rounded-[28px] lg:pb-2">
        <div className="sticky top-0 z-10 flex justify-center bg-surface pt-3 pb-2 lg:pt-4 lg:pb-1">
          <span className="h-1 w-9 rounded-full bg-line lg:invisible" />
        </div>
        {children}
      </div>
    </div>
  );
}
