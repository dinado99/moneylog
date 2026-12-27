import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`animate-rise mx-4 rounded-3xl bg-surface ${className}`}>{children}</section>;
}

export function PageHeader({ title, right }: { title?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex h-14 items-center justify-between px-5 pb-1">
      <div className="text-[20px] font-bold">{title}</div>
      {right}
    </header>
  );
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  const styles = {
    primary: "bg-ink text-surface",
    secondary: "bg-surface-2 text-ink",
    danger: "bg-surface-2 text-danger",
  }[variant];
  return (
    <button
      {...props}
      className={`h-13 rounded-2xl px-5 text-[16px] font-semibold transition active:scale-[0.97] active:brightness-95 disabled:opacity-40 disabled:active:scale-100 ${styles} ${className}`}
    />
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const i = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <div className="relative flex rounded-xl bg-surface-2 p-1">
      {/* 고른 칸 뒤의 흰 바탕이 미끄러지듯 옮겨 간다 */}
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${i * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`relative h-8 flex-1 rounded-lg text-[14px] font-medium transition-colors ${value === o.value ? "text-ink" : "text-ink-3"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LoadError() {
  return <p className="py-16 text-center text-[15px] text-ink-3">내역을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>;
}

export function BackHeader({ title, href, right }: { title: string; href: string; right?: ReactNode }) {
  return (
    <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center px-2">
      <Link href={href} aria-label="뒤로" className="grid size-10 place-items-center rounded-full text-ink-2 active:bg-surface-2">
        <ChevronLeft size={24} />
      </Link>
      <h1 className="text-[17px] font-semibold">{title}</h1>
      <div className="flex justify-end pr-2">{right}</div>
    </header>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`h-12 min-w-0 rounded-2xl bg-surface-2 px-4 outline-none placeholder:text-ink-3 ${props.className ?? "w-full"}`}
    />
  );
}
