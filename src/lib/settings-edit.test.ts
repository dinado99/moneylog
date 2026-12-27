import { describe, expect, it } from "vitest";
import {
  accountProblems,
  accountRenames,
  categoryProblems,
  categoryRenames,
  fromEditCategories,
  toEditAccounts,
  toEditCategories,
} from "./settings-edit";
import type { Account, Category } from "./types";

const cats: Category[] = [
  { kind: "지출", name: "🍚 식비", subs: [{ name: "외식", fixed: false }, { name: "장보기", fixed: false }] },
  { kind: "지출", name: "🏠 주거", subs: [{ name: "월세", fixed: true }] },
  { kind: "수입", name: "💰 월급", subs: [] },
];

describe("분류 고치기", () => {
  it("구분별로 고칠 목록을 만들고 되돌린다", () => {
    const list = toEditCategories(cats, "지출");
    expect(list.map((c) => c.name)).toEqual(["🍚 식비", "🏠 주거"]);
    list[0].subs.push({ id: "x", name: "  ", fixed: false });
    expect(fromEditCategories(list)[0].subs).toHaveLength(2);
    expect(fromEditCategories(list)[1].subs[0]).toEqual({ name: "월세", fixed: true });
  });

  it("대분류·소분류 이름 바꾸기를 찾는다", () => {
    const list = toEditCategories(cats, "지출");
    list[0].name = "🍽️ 식비";
    list[0].subs[0].name = "외식·배달";
    list[1].subs[0].name = "월세"; // 그대로
    list.push({ id: "n", name: "🎮 취미", subs: [{ id: "s", name: "게임", fixed: false }] });
    expect(categoryRenames(list)).toEqual([
      { from: "🍚 식비", to: "🍽️ 식비" },
      { from: "🍚 식비", to: "🍽️ 식비", sub: { from: "외식", to: "외식·배달" } },
    ]);
  });

  it("칸 수·빈 이름·중복을 알려 준다", () => {
    const list = toEditCategories(cats, "지출");
    expect(categoryProblems(list, 20)).toEqual([]);
    expect(categoryProblems(list, 1)[0]).toContain("1개까지");
    list[1].name = "🍚 식비";
    list[0].subs[1].name = "외식";
    const p = categoryProblems(list, 20);
    expect(p.some((x) => x.includes("대분류가 두 개"))).toBe(true);
    expect(p.some((x) => x.includes("'외식' 소분류가 두 개"))).toBe(true);
    list[0].subs = Array.from({ length: 11 }, (_, i) => ({ id: `${i}`, name: `s${i}`, fixed: false }));
    expect(categoryProblems(list, 20).some((x) => x.includes("10개까지"))).toBe(true);
  });
});

const accs: Account[] = [
  { sort: 1, kind: "자산", category: "💳 현금성", subcategory: "", name: "생활비통장", start: 100, memo: "", hidden: false },
  { sort: 2, kind: "부채", category: "💳 카드", subcategory: "", name: "A카드", start: 0, memo: "", hidden: false },
  { sort: 3, kind: "부채", category: "💳 카드", subcategory: "할부", name: "A카드", start: 0, memo: "", hidden: false },
];

describe("계좌 고치기", () => {
  it("이름을 바꾸면 기록도 바꾸고, 같은 이름 줄을 일부만 바꾸면 기록은 그대로", () => {
    const list = toEditAccounts(accs);
    list[0].name = "월급통장";
    list[1].name = "B카드";
    expect(accountRenames(list)).toEqual([{ from: "생활비통장", to: "월급통장" }]);
    list[2].name = "B카드";
    expect(accountRenames(list)).toEqual([
      { from: "생활비통장", to: "월급통장" },
      { from: "A카드", to: "B카드" },
    ]);
  });

  it("빈 이름·대분류를 알려 준다", () => {
    const list = toEditAccounts(accs);
    expect(accountProblems(list)).toEqual([]);
    list[0].name = " ";
    list[1].category = "";
    expect(accountProblems(list)).toHaveLength(2);
  });
});
