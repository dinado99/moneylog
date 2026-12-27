"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useConnection } from "@/lib/connection";
import { currentMonth } from "@/lib/format";
import { ConnectForm } from "./connect-form";
import { Toaster } from "./motion";
import { TabBar } from "./tab-bar";

const MonthContext = createContext<{ month: string; setMonth: (m: string) => void } | null>(null);

export function useMonth() {
  const ctx = useContext(MonthContext);
  if (!ctx) throw new Error("useMonth must be used inside AppShell");
  return ctx;
}

const noop = () => () => {};

function useMounted() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/** 오늘 날짜는 브라우저에서만 읽는다 (미리 그리는 단계에서 읽으면 안 됨) */
function MonthProvider({ children }: { children: ReactNode }) {
  const [month, setMonth] = useState(currentMonth);
  return <MonthContext.Provider value={{ month, setMonth }}>{children}</MonthContext.Provider>;
}

/**
 * 탭을 옮길 때 화면이 살짝 떠오르듯 나타난다. 안의 화면은 다시 만들지 않는다(탭 상태 유지).
 * transform은 안쪽 고정(fixed) 버튼·시트 위치를 바꾸므로 투명도만 쓴다.
 */
function PageFade({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  }, [pathname]);
  return (
    <div ref={ref} className="lg:mx-auto lg:max-w-5xl lg:px-4 lg:pt-6">
      {children}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  const conn = useConnection();
  if (!mounted) return null;
  if (!conn) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center py-10">
        <div className="px-6 pb-6">
          <p className="text-[26px] leading-snug font-bold">
            머니로그
            <span className="block text-[16px] font-medium text-ink-3">낼나 가계부를 휴대폰에서</span>
          </p>
        </div>
        <ConnectForm />
      </div>
    );
  }
  return (
    <MonthProvider>
      <main className="pb-28 lg:pb-16 lg:pl-60">
        <PageFade>{children}</PageFade>
      </main>
      <TabBar />
      <Toaster />
    </MonthProvider>
  );
}
