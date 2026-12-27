"use client";

import { useState } from "react";
import { setConnection } from "@/lib/connection";
import { ChevronRight } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { useConnection } from "@/lib/connection";
import type { Rule } from "@/lib/import/to-sheet";
import { SCRIPT_VERSION } from "@/lib/sheet";
import { clearCache, removeRule, useData, useSheet } from "@/lib/store";
import type { Category, SheetSettings } from "@/lib/types";
import { ConnectForm } from "../connect-form";
import { AccountEditor, CategoryEditor } from "../settings-editors";
import { Card, PageHeader } from "../ui";

export function SettingsScreen() {
  const { data, isValidating, error, mutate } = useSheet();
  return (
    <>
      <PageHeader title="설정" />
      {data && data.version < SCRIPT_VERSION && (
        <Card className="mb-3 border border-accent/30 p-5">
          <p className="text-[15px] font-semibold text-accent">시트 스크립트를 업데이트해 주세요</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
            앱에서 분류·계좌를 고치려면 새 스크립트가 필요해요. 아래 &apos;스크립트 복사&apos; → Apps Script에 붙여넣고 비밀번호를 다시 적은 뒤 저장 → 배포 › 배포 관리 › 연필 › 버전: 새 버전 › 배포. URL은 그대로예요.
          </p>
        </Card>
      )}
      <div className="pc-cols">
      <ConnectForm />
      <Card className="mt-3 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4">
          <div className="min-w-0">
            <p className="text-[15px] font-medium">시트에서 새로 받기</p>
            <p className={`mt-0.5 text-[12px] ${error ? "text-danger" : "text-ink-3"}`}>
              {error
                ? error.message
                : data
                  ? `마지막으로 받음 ${new Date(data.fetchedAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" })} · 기록 ${formatNumber(data.rows.length)}줄`
                  : "아직 받지 않았어요"}
            </p>
          </div>
          <button
            disabled={isValidating}
            onClick={() => mutate()}
            className="h-9 shrink-0 rounded-full bg-surface-2 px-4 text-[14px] font-medium disabled:opacity-50"
          >
            {isValidating ? "받는 중" : "새로 받기"}
          </button>
        </div>
      </Card>
      {data && <SheetData settings={data.settings} />}
      {data && <Rules rules={data.rules} />}
      <Card className="mt-3 overflow-hidden">
        <button
          onClick={() => {
            if (!confirm("이 휴대폰에서 시트 연결을 끊을까요? 시트의 내용은 그대로 남아요.")) return;
            clearCache();
            setConnection(null);
          }}
          className="h-14 w-full px-5 text-left text-[15px] text-danger active:bg-surface-2"
        >
          이 휴대폰에서 연결 끊기
        </button>
      </Card>
      </div>
    </>
  );
}

function SheetData({ settings }: { settings: SheetSettings }) {
  const { records } = useData();
  const [open, setOpen] = useState<Category["kind"] | "acc" | null>(null);
  const count = (k: Category["kind"]) => settings.categories.filter((c) => c.kind === k).length;
  const rows: { key: Category["kind"] | "acc"; title: string; n: number }[] = [
    { key: "지출", title: "지출 분류", n: count("지출") },
    { key: "수입", title: "수입 분류", n: count("수입") },
    { key: "acc", title: "계좌 · 자산", n: new Set(settings.accounts.map((a) => a.name)).size },
    { key: "자산", title: "자산 분류", n: count("자산") },
    { key: "부채", title: "부채 분류", n: count("부채") },
  ];
  return (
    <Card className="mt-3 overflow-hidden">
      <div className="px-5 pt-5 pb-2">
        <p className="text-[16px] font-semibold">분류 · 계좌</p>
        <p className="mt-1 text-[13px] text-ink-3">
          여기서 고치면 시트 &apos;가계부 설정&apos;에 저장돼요. 이름을 바꾸면 예전 기록도 같이 바뀌어요.
          {settings.startYear ? ` 시작 ${settings.startYear}년 · 회계기준월 ${settings.fiscalMonth}월` : ""}
        </p>
      </div>
      {rows.map((r) => (
        <button
          key={r.key}
          onClick={() => setOpen(r.key)}
          className="flex h-13 w-full items-center justify-between border-t border-line px-5 text-[15px] active:bg-surface-2"
        >
          {r.title}
          <span className="flex items-center gap-1 text-[13px] text-ink-3">
            {r.n}개 <ChevronRight size={16} />
          </span>
        </button>
      ))}
      <AccountEditor open={open === "acc"} settings={settings} records={records ?? []} onClose={() => setOpen(null)} />
      <CategoryEditor
        open={!!open && open !== "acc"}
        kind={open && open !== "acc" ? open : "지출"}
        settings={settings}
        records={records ?? []}
        onClose={() => setOpen(null)}
      />
    </Card>
  );
}

function Rules({ rules }: { rules: Rule[] }) {
  const conn = useConnection()!;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card className="mt-3 overflow-hidden">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-5 py-4 text-left">
        <span>
          <span className="block text-[15px] font-medium">가져오기 규칙</span>
          <span className="block text-[12px] text-ink-3">시트 &apos;moneylog 규칙&apos; 탭 · 가져오기에서 고치면 자동으로 쌓여요</span>
        </span>
        <span className="text-[13px] text-ink-3">{rules.length}개</span>
      </button>
      {open && (
        <div className="border-t border-line py-2">
          {rules.length === 0 && <p className="px-5 py-4 text-center text-[13px] text-ink-3">아직 규칙이 없어요</p>}
          {rules.map((r) => (
            <div key={`${r.type}|${r.source}`} className="flex items-center gap-2 px-5 py-2 text-[13px]">
              <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-ink-2">{r.type}</span>
              <span className="min-w-0 flex-1 truncate">
                {r.source} <span className="text-ink-3">→ {[r.category, r.subcategory].filter(Boolean).join(" › ")}</span>
              </span>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await removeRule(conn, r);
                  } catch (e) {
                    alert(e instanceof Error ? e.message : "지우지 못했어요");
                  } finally {
                    setBusy(false);
                  }
                }}
                className="shrink-0 text-[12px] text-danger disabled:opacity-40"
              >
                삭제
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
