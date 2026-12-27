"use client";

import { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/format";
import { useToast } from "@/lib/toast";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/** 숫자가 이전 값에서 새 값으로 0.5초 동안 굴러가듯 바뀐다 (처음엔 0부터) */
export function CountUp({ value, format = formatNumber, duration = 500 }: { value: number; format?: (n: number) => string; duration?: number }) {
  // 굴러가는 중일 때만 값이 있다. 처음엔 0부터 시작
  const [anim, setAnim] = useState<number | null>(() => (reduced() ? null : 0));
  // 지금 화면에 보이는 값 (중간에 값이 또 바뀌면 거기서부터 이어서 굴린다)
  const shown = useRef<number>(reduced() ? value : 0);
  useEffect(() => {
    const start = shown.current;
    if (start === value || reduced()) {
      shown.current = value;
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - t0) / duration, 1);
      shown.current = start + (value - start) * ease(p);
      setAnim(p < 1 ? shown.current : null);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{format(Math.round(anim ?? value))}</>;
}

/** 저장했어요 알림 */
export function Toaster() {
  const t = useToast();
  if (!t) return null;
  return (
    <div
      key={t.id}
      role="status"
      className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-1/2 z-[60] flex -translate-x-1/2 animate-[toast-in_0.28s_cubic-bezier(0.2,0.8,0.2,1)] items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[14px] font-medium whitespace-nowrap text-surface shadow-lg shadow-black/15 lg:bottom-10 lg:left-[calc(50%+7.5rem)]"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="24" className="animate-[check-draw_0.35s_0.1s_ease-out_both]" />
      </svg>
      {t.text}
    </div>
  );
}
