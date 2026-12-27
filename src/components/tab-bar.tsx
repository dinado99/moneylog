"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartPie, ListOrdered, Settings, WalletCards } from "lucide-react";

const TABS = [
  { href: "/", label: "내역", icon: ListOrdered },
  { href: "/calendar", label: "달력", icon: CalendarDays },
  { href: "/reports", label: "보고서", icon: ChartPie },
  { href: "/assets", label: "자산", icon: WalletCards },
  { href: "/settings", label: "설정", icon: Settings },
] as const;

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-xl lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:bg-surface lg:px-3 lg:pt-6">
      <p className="hidden px-3 pb-6 text-[20px] font-bold lg:block">
        <span className="mr-1.5">👛</span>머니로그
      </p>
      <ul className="mx-auto grid max-w-md grid-cols-(--tabs) lg:max-w-none lg:grid-cols-1 lg:gap-1" style={{ "--tabs": `repeat(${TABS.length}, 1fr)` } as CSSProperties}>
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`flex h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium lg:h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3 lg:text-[15px] ${active ? "text-ink lg:bg-surface-2" : "text-ink-3 lg:hover:bg-surface-2 lg:hover:text-ink-2"}`}
              >
                <Icon key={String(active)} size={22} strokeWidth={active ? 2.2 : 1.8} className={`transition-colors ${active ? "animate-tab-pop" : ""}`} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
