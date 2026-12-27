"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * 아래에서 올라오는 시트 (PC에서는 가운데 대화상자).
 * 닫을 때도 내려가는 움직임이 끝난 뒤에 사라진다 (그동안 마지막 내용을 그대로 보여 줌).
 */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  const [kept, setKept] = useState<ReactNode>(children);
  // 열려 있는 동안의 내용을 기억해 두었다가 닫히는 동안 보여 준다
  if (open && !shown) setShown(true);
  if (open && kept !== children) setKept(children);
  const closing = shown && !open;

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

  if (!shown) return null;
  return (
    <div className={`fixed inset-0 z-50 lg:flex lg:items-center lg:justify-center lg:p-8 ${closing ? "pointer-events-none" : ""}`}>
      <div className={`absolute inset-0 bg-black/40 ${closing ? "animate-fade-out" : "animate-fade"}`} onClick={onClose} />
      <div
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) {
            setShown(false);
            setKept(null);
          }
        }}
        className={`pb-safe absolute inset-x-0 bottom-0 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-[28px] bg-surface lg:relative lg:inset-auto lg:max-h-[88dvh] lg:w-full lg:max-w-lg lg:rounded-[28px] lg:pb-2 ${
          closing ? "animate-sheet-out lg:animate-pop-out" : "animate-sheet lg:animate-pop"
        }`}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-surface pt-3 pb-2 lg:pt-4 lg:pb-1">
          <span className="h-1 w-9 rounded-full bg-line lg:invisible" />
        </div>
        {open ? children : kept}
      </div>
    </div>
  );
}
