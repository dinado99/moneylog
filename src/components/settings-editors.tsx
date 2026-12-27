"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus, X } from "lucide-react";
import { useConnection } from "@/lib/connection";
import { formatNumber, splitEmoji } from "@/lib/format";
import {
  DEFAULT_SLOTS,
  MAX_SUBS,
  accountCategoryUsage,
  accountProblems,
  accountRenames,
  accountUsage,
  categoryProblems,
  categoryRenames,
  categoryUsage,
  fromEditAccounts,
  fromEditCategories,
  newId,
  toEditAccounts,
  toEditCategories,
  type EditAccount,
  type EditCategory,
} from "@/lib/settings-edit";
import { saveAccountList, saveCategoryList } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { Category, MoneyRecord, SheetSettings } from "@/lib/types";
import { Sheet } from "./sheet";
import { Button, Segmented, TextInput } from "./ui";

type Kind = Category["kind"];

/** 고친 게 있으면 닫기 전에 물어본다 */
function confirmLeave(dirty: boolean) {
  return !dirty || confirm("저장하지 않은 변경이 있어요. 닫을까요?");
}

function errorText(e: unknown) {
  return e instanceof Error ? e.message : "저장하지 못했어요";
}

function Head({ title, sub, onBack }: { title: string; sub?: ReactNode; onBack?: () => void }) {
  return (
    <div className="flex items-center gap-1 px-3 pb-3">
      {onBack ? (
        <button onClick={onBack} aria-label="뒤로" className="grid size-10 place-items-center rounded-full text-ink-2 active:bg-surface-2">
          <ChevronLeft size={22} />
        </button>
      ) : (
        <span className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[18px] font-bold">{title}</p>
        {sub && <p className="text-[12px] text-ink-3">{sub}</p>}
      </div>
    </div>
  );
}

function SaveBar({
  problems,
  error,
  dirty,
  busy,
  onSave,
}: {
  problems: string[];
  error: string | null;
  dirty: boolean;
  busy: boolean;
  onSave: () => void;
}) {
  return (
    <div className="sticky bottom-0 border-t border-line bg-surface px-5 pt-3 pb-4">
      {[...problems, ...(error ? [error] : [])].map((p) => (
        <p key={p} className="mb-1 text-[13px] text-danger">
          {p}
        </p>
      ))}
      <Button className="w-full" disabled={!dirty || busy || problems.length > 0} onClick={onSave}>
        {busy ? "시트에 저장하는 중" : dirty ? "시트에 저장" : "바뀐 게 없어요"}
      </Button>
    </div>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 active:bg-surface-2 disabled:opacity-25"
    >
      {children}
    </button>
  );
}

function move<T>(list: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

// ── 분류 ──

export function CategoryEditor({
  open,
  kind,
  settings,
  records,
  onClose,
}: {
  open: boolean;
  kind: Kind;
  settings: SheetSettings;
  records: MoneyRecord[];
  onClose: () => void;
}) {
  const [dirty, setDirty] = useState(false);
  const close = () => confirmLeave(dirty) && (setDirty(false), onClose());
  return (
    <Sheet open={open} onClose={close}>
      {open && <CategoryForm key={kind} kind={kind} settings={settings} records={records} onDirty={setDirty} onDone={() => (setDirty(false), onClose())} />}
    </Sheet>
  );
}

function CategoryForm({
  kind,
  settings,
  records,
  onDirty,
  onDone,
}: {
  kind: Kind;
  settings: SheetSettings;
  records: MoneyRecord[];
  onDirty: (d: boolean) => void;
  onDone: () => void;
}) {
  const conn = useConnection()!;
  const [list, setListRaw] = useState(() => toEditCategories(settings.categories, kind));
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slots = settings.categorySlots?.[kind] ?? DEFAULT_SLOTS[kind];
  const flow = kind === "수입" || kind === "지출";
  const problems = categoryProblems(list, slots);
  const setList = (f: (l: EditCategory[]) => EditCategory[]) => {
    setListRaw(f);
    setDirty(true);
    onDirty(true);
    setError(null);
  };
  const usage = (cat: string, sub?: string) =>
    flow ? categoryUsage(records, kind, cat, sub) : accountCategoryUsage(settings.accounts, kind, cat, sub);
  const unit = flow ? "기록" : "계좌";

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveCategoryList(conn, kind, fromEditCategories(list), categoryRenames(list));
      toast("시트에 저장했어요");
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const cur = list.find((c) => c.id === editing);
  if (cur) {
    const update = (patch: Partial<EditCategory>) => setList((l) => l.map((c) => (c.id === cur.id ? { ...c, ...patch } : c)));
    const subs = cur.subs;
    const used = cur.orig ? usage(cur.orig) : 0;
    return (
      <>
        <Head title={cur.orig ? "대분류 고치기" : "새 대분류"} sub={`${kind} 분류`} onBack={() => setEditing(null)} />
        <div className="px-5 pb-4">
          <label className="block">
            <span className="text-[13px] text-ink-3">이름</span>
            <TextInput
              className="mt-1 w-full text-[16px]"
              value={cur.name}
              placeholder={flow ? "🍚 식비" : "🏦 예금"}
              autoFocus={!cur.orig}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <p className="mt-1.5 text-[12px] text-ink-3">
            앞에 이모지를 붙이면 아이콘으로 보여요.
            {cur.orig && cur.name.trim() && cur.name.trim() !== cur.orig && used > 0 && ` 저장하면 ${unit} ${formatNumber(used)}건의 이름도 같이 바뀌어요.`}
          </p>

          <div className="mt-6 flex items-baseline justify-between">
            <span className="text-[15px] font-semibold">소분류</span>
            <span className="text-[12px] text-ink-3">
              {subs.filter((s) => s.name.trim()).length}/{MAX_SUBS}
              {flow && " · 고정은 고정지출·고정수입"}
            </span>
          </div>
          <div className="mt-2 space-y-2">
            {subs.map((s, i) => (
              <div key={s.id} className="flex items-center gap-1.5">
                <TextInput
                  className="flex-1 text-[16px]"
                  value={s.name}
                  placeholder="소분류 이름"
                  autoFocus={!s.orig && !s.name}
                  onChange={(e) => update({ subs: subs.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)) })}
                />
                {flow && (
                  <button
                    aria-pressed={s.fixed}
                    onClick={() => update({ subs: subs.map((x) => (x.id === s.id ? { ...x, fixed: !x.fixed } : x)) })}
                    className={`h-12 shrink-0 rounded-2xl px-3 text-[13px] font-medium ${s.fixed ? "bg-ink text-surface" : "bg-surface-2 text-ink-3"}`}
                  >
                    고정
                  </button>
                )}
                <IconButton label="위로" disabled={i === 0} onClick={() => update({ subs: move(subs, i, -1) })}>
                  <ChevronUp size={18} />
                </IconButton>
                <IconButton
                  label="소분류 삭제"
                  onClick={() => {
                    const n = s.orig && cur.orig ? usage(cur.orig, s.orig) : 0;
                    if (n && !confirm(`'${s.orig}'을 쓰는 ${unit}이 ${formatNumber(n)}건 있어요. 지워도 ${unit}은 그대로 남아요. 지울까요?`)) return;
                    update({ subs: subs.filter((x) => x.id !== s.id) });
                  }}
                >
                  <X size={18} />
                </IconButton>
              </div>
            ))}
          </div>
          <button
            disabled={subs.length >= MAX_SUBS}
            onClick={() => update({ subs: [...subs, { id: newId(), name: "", fixed: false }] })}
            className="mt-2 flex h-11 w-full items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-[14px] text-ink-2 disabled:opacity-40"
          >
            <Plus size={16} /> 소분류 추가
          </button>

          <button
            onClick={() => {
              if (cur.orig && used && !confirm(`'${cur.orig}'을 쓰는 ${unit}이 ${formatNumber(used)}건 있어요. 지워도 ${unit}은 그대로 남아요. 지울까요?`)) return;
              setList((l) => l.filter((c) => c.id !== cur.id));
              setEditing(null);
            }}
            className="mt-8 h-12 w-full rounded-2xl bg-surface-2 text-[15px] text-danger"
          >
            이 대분류 삭제
          </button>
        </div>
        <SaveBar problems={problems} error={error} dirty={dirty} busy={busy} onSave={save} />
      </>
    );
  }

  return (
    <>
      <Head title={`${kind} 분류`} sub={`대분류 ${list.length}/${slots}개 · 시트 '가계부 설정'에 저장돼요`} />
      <ul className="border-t border-line">
        {list.map((c, i) => {
          const { emoji, label } = splitEmoji(c.name);
          return (
            <li key={c.id} className="flex items-center border-b border-line pr-2">
              <button onClick={() => setEditing(c.id)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-5 text-left active:bg-surface-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-[18px]">{emoji ?? label.slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{label || <span className="text-ink-3">이름 없음</span>}</span>
                  <span className="block truncate text-[12px] text-ink-3">
                    {c.subs.length ? c.subs.map((s) => s.name + (s.fixed ? " (고정)" : "")).join(", ") : "소분류 없음"}
                  </span>
                </span>
              </button>
              <IconButton label="위로" disabled={i === 0} onClick={() => setList((l) => move(l, i, -1))}>
                <ChevronUp size={18} />
              </IconButton>
              <IconButton label="아래로" disabled={i === list.length - 1} onClick={() => setList((l) => move(l, i, 1))}>
                <ChevronDown size={18} />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <div className="px-5 py-4">
        <button
          disabled={list.length >= slots}
          onClick={() => {
            const c = { id: newId(), name: "", subs: [] };
            setList((l) => [...l, c]);
            setEditing(c.id);
          }}
          className="flex h-12 w-full items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-[15px] text-ink-2 disabled:opacity-40"
        >
          <Plus size={18} /> 대분류 추가
        </button>
        {list.length >= slots && <p className="mt-2 text-center text-[12px] text-ink-3">시트 분류표 칸이 다 찼어요</p>}
      </div>
      <SaveBar problems={problems} error={error} dirty={dirty} busy={busy} onSave={save} />
    </>
  );
}

// ── 계좌 ──

export function AccountEditor({
  open,
  settings,
  records,
  onClose,
}: {
  open: boolean;
  settings: SheetSettings;
  records: MoneyRecord[];
  onClose: () => void;
}) {
  const [dirty, setDirty] = useState(false);
  const close = () => confirmLeave(dirty) && (setDirty(false), onClose());
  return (
    <Sheet open={open} onClose={close}>
      {open && <AccountForm settings={settings} records={records} onDirty={setDirty} onDone={() => (setDirty(false), onClose())} />}
    </Sheet>
  );
}

function AccountForm({
  settings,
  records,
  onDirty,
  onDone,
}: {
  settings: SheetSettings;
  records: MoneyRecord[];
  onDirty: (d: boolean) => void;
  onDone: () => void;
}) {
  const conn = useConnection()!;
  const [list, setListRaw] = useState(() => toEditAccounts(settings.accounts));
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problems = accountProblems(list);
  const setList = (f: (l: EditAccount[]) => EditAccount[]) => {
    setListRaw(f);
    setDirty(true);
    onDirty(true);
    setError(null);
  };
  const catsOf = (k: "자산" | "부채") => settings.categories.filter((c) => c.kind === k);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveAccountList(conn, fromEditAccounts(list), accountRenames(list));
      toast("시트에 저장했어요");
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    const out: { kind: "자산" | "부채"; category: string; items: EditAccount[] }[] = [];
    for (const k of ["자산", "부채"] as const) {
      const order = catsOf(k).map((c) => c.name);
      const names = [...new Set([...order, ...list.filter((a) => a.kind === k).map((a) => a.category)])];
      for (const category of names) {
        const items = list.filter((a) => a.kind === k && a.category === category);
        if (items.length) out.push({ kind: k, category, items });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, settings.categories]);

  const cur = list.find((a) => a.id === editing);
  if (cur) {
    const update = (patch: Partial<EditAccount>) => setList((l) => l.map((a) => (a.id === cur.id ? { ...a, ...patch } : a)));
    const cats = catsOf(cur.kind);
    const cat = cats.find((c) => c.name === cur.category);
    const used = cur.orig ? accountUsage(records, cur.orig) : 0;
    const others = list.filter((a) => a.id !== cur.id && a.orig === cur.orig).length;
    return (
      <>
        <Head title={cur.orig ? "계좌 고치기" : "새 계좌"} onBack={() => setEditing(null)} />
        <div className="space-y-5 px-5 pb-4">
          <Segmented
            value={cur.kind}
            options={[
              { value: "자산", label: "자산" },
              { value: "부채", label: "부채" },
            ]}
            onChange={(kind) => update({ kind, category: catsOf(kind)[0]?.name ?? "", subcategory: "" })}
          />
          <Field label="이름">
            <TextInput
              className="w-full text-[16px]"
              value={cur.name}
              placeholder={cur.kind === "자산" ? "생활비 통장" : "○○카드"}
              autoFocus={!cur.orig}
              onChange={(e) => update({ name: e.target.value })}
            />
            {cur.orig && cur.name.trim() && cur.name.trim() !== cur.orig && used > 0 && (
              <p className="mt-1.5 text-[12px] text-ink-3">
                {others
                  ? `이름이 같은 줄이 ${others}개 더 있어서, 그 줄도 같이 바꿔야 기록 ${formatNumber(used)}건의 계좌 이름이 바뀌어요.`
                  : `저장하면 기록 ${formatNumber(used)}건의 계좌 이름도 같이 바뀌어요.`}
              </p>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="대분류">
              <SelectBox value={cur.category} onChange={(v) => update({ category: v, subcategory: "" })}>
                <option value="">선택</option>
                {cats.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {cur.category && !cat && <option value={cur.category}>{cur.category}</option>}
              </SelectBox>
            </Field>
            <Field label="소분류">
              <SelectBox value={cur.subcategory} onChange={(v) => update({ subcategory: v })}>
                <option value="">없음</option>
                {cat?.subs.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
                {cur.subcategory && !cat?.subs.some((s) => s.name === cur.subcategory) && (
                  <option value={cur.subcategory}>{cur.subcategory}</option>
                )}
              </SelectBox>
            </Field>
          </div>
          <Field label={cur.kind === "부채" ? "시작금액 (갚을 돈)" : "시작금액"}>
            <AmountInput value={cur.start} onChange={(start) => update({ start })} />
            <p className="mt-1.5 text-[12px] text-ink-3">가계부를 시작한 날의 잔액이에요. 지금 잔액은 이 금액에 기록을 더해서 계산해요.</p>
          </Field>
          <Field label="메모">
            <TextInput className="w-full text-[16px]" value={cur.memo} placeholder="없음" onChange={(e) => update({ memo: e.target.value })} />
          </Field>
          <button
            aria-pressed={cur.hidden}
            onClick={() => update({ hidden: !cur.hidden })}
            className="flex h-12 w-full items-center justify-between rounded-2xl bg-surface-2 px-4 text-[15px]"
          >
            <span>
              숨기기 <span className="text-[12px] text-ink-3">기록 입력 목록에서 빼요</span>
            </span>
            <span className={`relative h-6 w-10 rounded-full transition ${cur.hidden ? "bg-ink" : "bg-line"}`}>
              <span className={`absolute top-0.5 size-5 rounded-full bg-surface transition-all ${cur.hidden ? "left-[18px]" : "left-0.5"}`} />
            </span>
          </button>
          <button
            onClick={() => {
              if (cur.orig && used && !others && !confirm(`'${cur.orig}' 계좌를 쓰는 기록이 ${formatNumber(used)}건 있어요. 지워도 기록은 남지만 잔고에서 빠져요. 지울까요?`)) return;
              setList((l) => l.filter((a) => a.id !== cur.id));
              setEditing(null);
            }}
            className="h-12 w-full rounded-2xl bg-surface-2 text-[15px] text-danger"
          >
            이 계좌 삭제
          </button>
        </div>
        <SaveBar problems={problems} error={error} dirty={dirty} busy={busy} onSave={save} />
      </>
    );
  }

  return (
    <>
      <Head title="계좌 · 자산" sub={`${list.length}/70줄 · 시트 '가계부 설정' 계좌표에 저장돼요`} />
      <div className="border-t border-line">
        {groups.map((g) => (
          <div key={g.kind + g.category}>
            <p className="bg-bg px-5 py-1.5 text-[12px] text-ink-3">
              {g.kind} · {g.category || "대분류 없음"}
            </p>
            {g.items.map((a) => (
              <button key={a.id} onClick={() => setEditing(a.id)} className="flex w-full items-center gap-3 border-b border-line px-5 py-3 text-left active:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[15px] ${a.hidden ? "text-ink-3" : ""}`}>
                    {a.name || <span className="text-ink-3">이름 없음</span>}
                    {a.hidden && <span className="ml-1.5 text-[11px]">숨김</span>}
                  </span>
                  {a.subcategory && <span className="block truncate text-[12px] text-ink-3">{a.subcategory}</span>}
                </span>
                <span className="num shrink-0 text-[14px] text-ink-2">{formatNumber(a.start)}</span>
                <ChevronRight size={16} className="shrink-0 text-ink-3" />
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="px-5 py-4">
        <button
          disabled={list.length >= 70}
          onClick={() => {
            const a: EditAccount = { id: newId(), kind: "자산", category: catsOf("자산")[0]?.name ?? "", subcategory: "", name: "", start: 0, memo: "", hidden: false };
            setList((l) => [...l, a]);
            setEditing(a.id);
          }}
          className="flex h-12 w-full items-center justify-center gap-1 rounded-2xl border border-dashed border-line text-[15px] text-ink-2 disabled:opacity-40"
        >
          <Plus size={18} /> 계좌 추가
        </button>
      </div>
      <SaveBar problems={problems} error={error} dirty={dirty} busy={busy} onSave={save} />
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] text-ink-3">{label}</span>
      {children}
    </label>
  );
}

function SelectBox({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-12 w-full appearance-none truncate rounded-2xl bg-surface-2 pr-8 pl-4 text-[16px] outline-none ${value ? "" : "text-ink-3"}`}
      >
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3" />
    </div>
  );
}

/** 음수도 되는 금액 칸 (쉼표 표시) */
function AmountInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(() => (value ? formatNumber(value) : ""));
  return (
    <TextInput
      className="num w-full text-[16px]"
      inputMode="text"
      value={text}
      placeholder="0"
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d-]/g, "").replace(/(?!^)-/g, "");
        const n = Number(raw) || 0;
        setText(raw === "-" ? "-" : raw ? formatNumber(n) : "");
        onChange(n);
      }}
    />
  );
}
