import type { CategoryRename } from "./sheet";
import type { Account, Category, MoneyRecord } from "./types";

/** 앱 설정에서 고치는 중인 분류 (orig: 시트에 있던 원래 이름, 새로 만든 것은 없음) */
export interface EditSub {
  id: string;
  orig?: string;
  name: string;
  fixed: boolean;
}
export interface EditCategory {
  id: string;
  orig?: string;
  name: string;
  subs: EditSub[];
}

export const MAX_SUBS = 10;
export const MAX_ACCOUNTS = 70;
/** 시트 템플릿 기본 칸 수 (스크립트가 알려 주지 않을 때) */
export const DEFAULT_SLOTS: Record<Category["kind"], number> = { 자산: 5, 부채: 5, 수입: 5, 지출: 20 };

let seq = 0;
export const newId = () => `n${++seq}`;

export function toEditCategories(categories: Category[], kind: Category["kind"]): EditCategory[] {
  return categories
    .filter((c) => c.kind === kind)
    .map((c) => ({
      id: newId(),
      orig: c.name,
      name: c.name,
      subs: c.subs.map((s) => ({ id: newId(), orig: s.name, name: s.name, fixed: s.fixed })),
    }));
}

export function fromEditCategories(list: EditCategory[]) {
  return list.map((c) => ({
    name: c.name.trim(),
    subs: c.subs.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), fixed: s.fixed })),
  }));
}

/** 원래 있던 대분류·소분류 중 이름이 바뀐 것 → 기록·규칙·계좌에도 같은 이름 바꾸기 */
export function categoryRenames(list: EditCategory[]): CategoryRename[] {
  const out: CategoryRename[] = [];
  for (const c of list) {
    if (!c.orig) continue;
    const to = c.name.trim();
    if (to && to !== c.orig) out.push({ from: c.orig, to });
    for (const s of c.subs) {
      const sto = s.name.trim();
      if (s.orig && sto && sto !== s.orig) out.push({ from: c.orig, to: to || c.orig, sub: { from: s.orig, to: sto } });
    }
  }
  return out;
}

export function categoryProblems(list: EditCategory[], slots: number): string[] {
  const p: string[] = [];
  if (list.length > slots) p.push(`대분류는 ${slots}개까지예요 (지금 ${list.length}개)`);
  const seen = new Set<string>();
  for (const c of list) {
    const n = c.name.trim();
    if (!n) p.push("이름이 빈 대분류가 있어요");
    else if (seen.has(n)) p.push(`'${n}' 대분류가 두 개예요`);
    seen.add(n);
    const subs = c.subs.map((s) => s.name.trim()).filter(Boolean);
    if (subs.length > MAX_SUBS) p.push(`${n || "대분류"}: 소분류는 ${MAX_SUBS}개까지예요`);
    const dup = subs.find((s, i) => subs.indexOf(s) !== i);
    if (dup) p.push(`${n}: '${dup}' 소분류가 두 개예요`);
  }
  return [...new Set(p)];
}

/** 이 분류(소분류)를 쓰는 기록 수 */
export function categoryUsage(records: MoneyRecord[], kind: string, category: string, sub?: string) {
  return records.filter((r) => r.kind === kind && r.category === category && (sub === undefined || r.subcategory === sub)).length;
}

/** 이 분류를 쓰는 계좌 수 (자산·부채 분류) */
export function accountCategoryUsage(accounts: Account[], kind: string, category: string, sub?: string) {
  return accounts.filter((a) => a.kind === kind && a.category === category && (sub === undefined || a.subcategory === sub)).length;
}

// ── 계좌 ──

export interface EditAccount {
  id: string;
  orig?: string;
  kind: "자산" | "부채";
  category: string;
  subcategory: string;
  name: string;
  start: number;
  memo: string;
  hidden: boolean;
}

export function toEditAccounts(accounts: Account[]): EditAccount[] {
  return accounts.map(({ kind, category, subcategory, name, start, memo, hidden }) => ({
    id: newId(),
    orig: name,
    kind,
    category,
    subcategory,
    name,
    start,
    memo,
    hidden,
  }));
}

export function fromEditAccounts(list: EditAccount[]) {
  return list.map(({ kind, category, subcategory, name, start, memo, hidden }) => ({
    kind,
    category,
    subcategory,
    name: name.trim(),
    start: Math.round(start) || 0,
    memo,
    hidden,
  }));
}

/**
 * 이름이 바뀐 계좌 → 기록·규칙의 계좌 이름 바꾸기.
 * 같은 이름 줄이 여러 개(일시불/할부)인데 일부만 바꿨으면 기록이 어느 쪽인지 모르니 바꾸지 않는다.
 */
export function accountRenames(list: EditAccount[]) {
  const map = new Map<string, Set<string>>();
  const kept = new Set(list.map((a) => a.name.trim()));
  for (const a of list) {
    if (!a.orig) continue;
    const to = a.name.trim();
    if (!to || to === a.orig) continue;
    map.set(a.orig, (map.get(a.orig) ?? new Set()).add(to));
  }
  return [...map]
    .filter(([from, tos]) => tos.size === 1 && !kept.has(from))
    .map(([from, tos]) => ({ from, to: [...tos][0] }));
}

export function accountProblems(list: EditAccount[]): string[] {
  const p: string[] = [];
  if (list.length > MAX_ACCOUNTS) p.push(`계좌는 ${MAX_ACCOUNTS}개까지예요 (지금 ${list.length}개)`);
  if (list.some((a) => !a.name.trim())) p.push("이름이 빈 계좌가 있어요");
  if (list.some((a) => !a.category)) p.push("대분류를 고르지 않은 계좌가 있어요");
  return p;
}

/** 이 계좌를 쓰는 기록 수 */
export function accountUsage(records: MoneyRecord[], name: string) {
  return records.filter((r) => r.inAccount === name || r.outAccount === name).length;
}
