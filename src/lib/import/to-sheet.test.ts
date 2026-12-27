import { describe, expect, it } from "vitest";
import type { SheetSettings } from "../types";
import { parseDelimited } from "./file";
import { parseTable } from "./table";
import { makeMapper } from "./to-sheet";

// 보내준 엑셀 '가계부 설정' 일부
const settings = {
  startYear: 2025,
  fiscalMonth: 1,
  schedules: [],
  categories: [
    { kind: "지출", name: "🍽️ 식비", subs: ["식자재구입비", "외식/배달비", "간식/카페", "외식비", "회사 식사비", "기타식비"].map((name) => ({ name, fixed: false })) },
    { kind: "지출", name: "💻 IT서비스이용료", subs: ["OTT구독료", "기타서비스이용료"].map((name) => ({ name, fixed: false })) },
    { kind: "수입", name: "💵 금융소득", subs: [{ name: "이자소득", fixed: true }] },
  ],
  accounts: [
    { sort: 1, kind: "자산", category: "💰현금·예금", subcategory: "입출금통장", name: "우리은행", start: 0, memo: "", hidden: false },
    { sort: 2, kind: "자산", category: "💰현금·예금", subcategory: "입출금통장", name: "카카오페이", start: 0, memo: "", hidden: false },
    { sort: 3, kind: "부채", category: "💳 신용카드", subcategory: "일시불", name: "삼성SFC카드", start: 0, memo: "", hidden: false },
    { sort: 4, kind: "부채", category: "💳 신용카드", subcategory: "일시불", name: "현대카드", start: 0, memo: "", hidden: false },
    { sort: 5, kind: "자산", category: "📈 저축·투자", subcategory: "주식", name: "삼성증권 주식", start: 0, memo: "", hidden: false },
  ],
} as SheetSettings;

const SAMPLE = [
  "날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모",
  "2026-10-22\t18:29\t지출\t카페/간식\t베이커리\t스탠다드 브레드\t-12500\tKRW\t신세계이마트 삼성카드 SFC 7\t",
  "2026-10-22\t17:33\t지출\t식비\t일식\t주식회사 츠지한코리아(츠지한 압구정)\t-41000\tKRW\t신세계이마트 삼성카드 SFC 7\t",
  "2026-10-22\t16:40\t이체\t카드대금\t미분류\t삼성카드\t-1331429\tKRW\t우리 드림하이 통장\t",
  "2026-10-22\t15:23\t지출\t카페/간식\t커피/음료\t워커스하이\t-600\tKRW\t네이버 현대카드\t",
  "2026-10-21\t13:00\t이체\t내계좌이체\t미분류\t카카오페이\t-10000\tKRW\t우리 드림하이 통장\t",
  "2026-10-20\t09:00\t지출\t문화/여가\t구독\t아이클라우드\t-1100\tKRW\t네이버 현대카드\t",
].join("\n");

describe("뱅크샐러드 → 시트 분류·계좌", () => {
  const rows = parseTable(parseDelimited(SAMPLE))!.rows;

  it("기본표로 분류하고 결제수단을 시트 계좌로 맞춘다", () => {
    const map = makeMapper(settings, [], []);
    const out = rows.map(map);
    expect(out.map((m) => [m.draft.kind, m.draft.category, m.draft.subcategory, m.draft.outAccount, m.draft.inAccount])).toEqual([
      ["지출", "🍽️ 식비", "간식/카페", "삼성SFC카드", undefined],
      ["지출", "🍽️ 식비", "외식/배달비", "삼성SFC카드", undefined],
      ["이동", undefined, undefined, undefined, "삼성SFC카드"],
      ["지출", "🍽️ 식비", "간식/카페", "현대카드", undefined],
      ["이동", undefined, undefined, undefined, "카카오페이"],
      ["지출", "💻 IT서비스이용료", "기타서비스이용료", "현대카드", undefined],
    ]);
    // "우리 드림하이 통장"은 이름만으로는 우리은행인지 모름 → 확인 필요
    expect(out[2].needsAccount).toBe(true);
  });

  it("규칙과 예전 기록이 기본표보다 먼저", () => {
    const map = makeMapper(
      settings,
      [{ id: "x", key: "x", date: "2026-09-01", kind: "지출", category: "🍽️ 식비", subcategory: "회사 식사비", content: "주식회사 츠지한코리아(츠지한 압구정)", amount: 1 }],
      [
        { type: "가맹점", source: "브레드", category: "🍽️ 식비", subcategory: "기타식비" },
        { type: "계좌", source: "우리 드림하이 통장", category: "우리은행", subcategory: "" },
      ],
    );
    const out = rows.map(map);
    expect([out[0].draft.subcategory, out[0].how]).toEqual(["기타식비", "규칙"]);
    expect([out[1].draft.subcategory, out[1].how]).toEqual(["회사 식사비", "예전 기록"]);
    expect(out[2].draft.outAccount).toBe("우리은행");
  });
});

describe("시트 설정과 안 맞는 것 표시", () => {
  const H = "날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모\n";
  const one = (line: string, rules: Parameters<typeof makeMapper>[2] = []) => makeMapper(settings, [], rules)(parseTable(parseDelimited(H + line))!.rows[0]);

  it("뱅크샐러드를 시트 분류·계좌 이름 그대로 맞추면 표시 없음", () => {
    const m = one("2026-10-22\t12:00\t지출\t식비\t외식비\t점심\t-9000\tKRW\t현대카드\t");
    expect([m.draft.category, m.draft.subcategory, m.how]).toEqual(["🍽️ 식비", "외식비", "그대로"]);
    expect(m.mismatch).toEqual({});
  });

  it("다르면 짐작은 하되 무엇이 안 맞는지 남긴다", () => {
    // 연결표의 소분류(외식/배달비)가 시트에 없으면 대분류만 짐작
    const noSub = {
      ...settings,
      categories: settings.categories.map((c) => (c.name === "🍽️ 식비" ? { ...c, subs: c.subs.filter((x) => x.name !== "외식/배달비") } : c)),
    };
    const m = makeMapper(noSub, [], [])(parseTable(parseDelimited(H + "2026-10-22\t12:00\t지출\t식비\t한식\t점심\t-9000\tKRW\t네이버 현대카드\t"))!.rows[0]);
    expect(m.draft.category).toBe("🍽️ 식비");
    expect(m.mismatch).toEqual({ category: "분류 '식비 › 한식' 시트에 없음", account: "결제수단 '네이버 현대카드' 시트에 없음" });
  });

  it("시트에 같은 이름 계좌가 있으면 예전 규칙보다 그 계좌가 먼저 (띄어쓰기 무시)", () => {
    const withMoney = { ...settings, accounts: [...settings.accounts, { ...settings.accounts[0], name: "네이버페이 머니" }] };
    const rules = [{ type: "계좌" as const, source: "네이버페이머니", category: "현대카드", subcategory: "" }];
    const m = makeMapper(withMoney, [], rules)(parseTable(parseDelimited(H + "2026-10-22\t12:00\t지출\t식비\t외식비\t점심\t-20000\tKRW\t네이버페이머니\t"))!.rows[0]);
    expect([m.draft.outAccount, m.mismatch]).toEqual(["네이버페이 머니", {}]);
  });

  it("내가 만든 규칙으로 맞춘 건 맞는 걸로", () => {
    const m = one("2026-10-22\t12:00\t지출\t식비\t한식\t점심\t-9000\tKRW\t네이버 현대카드\t", [
      { type: "분류", source: "식비>한식", category: "🍽️ 식비", subcategory: "외식비" },
      { type: "계좌", source: "네이버 현대카드", category: "현대카드", subcategory: "" },
    ]);
    expect(m.mismatch).toEqual({});
  });
});

describe("음수(차감)", () => {
  it("뱅크샐러드 지출 +금액은 지출 차감, 들어온 이체는 입금계좌로", () => {
    const text = [
      "날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모",
      "2026-10-10\t20:00\t지출\t식비\t외식\t고깃집\t-100000\tKRW\t네이버 현대카드\t",
      "2026-10-10\t21:00\t지출\t식비\t외식\t친구 엔빵\t50000\tKRW\t카카오페이\t",
      "2026-10-11\t09:00\t이체\t내계좌이체\t미분류\t카카오페이\t30000\tKRW\t우리은행\t",
    ].join("\n");
    const out = parseTable(parseDelimited(text))!.rows.map(makeMapper(settings, [], []));
    expect(out.map((m) => [m.draft.kind, m.draft.amount])).toEqual([
      ["지출", 100000],
      ["지출", -50000],
      ["이동", 30000],
    ]);
    expect([out[2].draft.inAccount, out[2].draft.outAccount]).toEqual(["우리은행", "카카오페이"]);
  });
});

describe("계좌 이름 맞추기", () => {
  it("카드사 이름이 같은 카드가 하나면 같은 계좌", () => {
    const map = makeMapper(settings, [], []);
    expect(map.account("신세계이마트 삼성카드")).toBe("삼성SFC카드");
    expect(map.account("네이버 현대카드")).toBe("현대카드");
    expect(map.account("삼성증권 CMA")).toBe(undefined);
  });

  it("내역에서는 카드사 이름만 같은 카드는 다른 카드로 (새 부채 계좌 후보)", () => {
    const map = makeMapper(settings, [], []);
    const [m] = parseTable(
      parseDelimited("날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모\n2026-10-30\t12:00\t지출\t식비\t한식\t점심\t-9000\tKRW\t신세계 삼성카드 taptap\t"),
    )!.rows.map(map);
    expect(m.needsAccount).toBe(true);
    const [n] = parseTable(
      parseDelimited("날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모\n2026-10-30\t12:00\t지출\t식비\t한식\t점심\t-9000\tKRW\t네이버 현대카드\t"),
    )!.rows.map(map);
    expect([n.draft.outAccount, n.guessedAccount]).toEqual(["현대카드", true]);
  });
});

describe("외화 가져오기", () => {
  it("오늘 환율로 원화를 계산하고 외화 금액을 남긴다", () => {
    const row = parseTable(parseDelimited("날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모\n2026-11-12\t12:00\t지출\t식비\t외식비\t점심\t-12.5\tUSD\t현대카드\t"))!.rows[0];
    const m = makeMapper(settings, [], [], { USD: 1400 })(row);
    expect([m.draft.amount, m.draft.fx]).toEqual([17500, { currency: "USD", amount: 12.5 }]);
    expect(m.mismatch.fx).toContain("오늘 환율");
    expect(makeMapper(settings, [], [])(row).draft.amount).toBe(0);
  });
});

describe("뱅크샐러드 수입 분류 → 근로·금융·기타소득", () => {
  const s = {
    ...settings,
    categories: [
      { kind: "지출", name: "🍽️ 식비", subs: [{ name: "외식비", fixed: false }] },
      { kind: "수입", name: "👷 근로소득", subs: ["급여", "성과금", "퇴직연금적립액", "연말정산환급금"].map((name) => ({ name, fixed: false })) },
      { kind: "수입", name: "💵 금융소득", subs: ["이자소득", "배당소득", "캐시백"].map((name) => ({ name, fixed: false })) },
      {
        kind: "수입",
        name: "💰 기타소득",
        subs: ["해지환급금", "카드사환급금", "보험수익", "용돈", "잡이익", "결제 취소", "블로그 수입"].map((name) => ({ name, fixed: false })),
      },
    ],
  } as SheetSettings;
  const row = (cat: string, sub = "", amount = "100000") => `2026-12-01\t12:00\t수입\t${cat}\t${sub}\t입금\t${amount}\tKRW\t우리은행\t`;
  const cases: [string, string, string][] = [
    ["급여", "", "👷 근로소득 › 급여"],
    ["상여금", "", "👷 근로소득 › 성과금"],
    ["사업수입", "", "💰 기타소득 › 블로그 수입"],
    ["아르바이트", "", "💰 기타소득 › 잡이익"],
    ["용돈", "", "💰 기타소득 › 용돈"],
    ["금융수입", "", "💵 금융소득 › 이자소득"],
    ["금융수입", "배당", "💵 금융소득 › 배당소득"],
    ["보험금", "", "💰 기타소득 › 보험수익"],
    ["장학금", "", "💰 기타소득 › 잡이익"],
    ["부동산", "", "💰 기타소득 › 잡이익"],
    ["중고거래", "", "💰 기타소득 › 잡이익"],
    ["SNS", "", "💰 기타소득 › 블로그 수입"],
    ["앱테크", "", "💵 금융소득 › 캐시백"],
    ["기타수입", "", "💰 기타소득 › 잡이익"],
    ["기타수입", "환불", "💰 기타소득 › 결제 취소"],
    ["연말정산", "", "👷 근로소득 › 연말정산환급금"],
  ];
  const head = "날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모";
  const rows = parseTable(parseDelimited([head, ...cases.map(([c, sub]) => row(c, sub))].join("\n")))!.rows;
  const map = makeMapper(s, [], []);

  it.each(cases.map((c, i) => [...c, i] as const))("%s %s → %s", (_c, _s, want, i) => {
    const m = map(rows[i]);
    expect(m.draft.kind).toBe("수입");
    expect([m.draft.category, m.draft.subcategory].filter(Boolean).join(" › ")).toBe(want);
    expect(m.draft.inAccount).toBe("우리은행");
    // 정해 둔 연결이면 빨간 표시 없음, '그 밖'(기타수입 → 잡이익)만 확인 표시
    expect(!!m.mismatch.category).toBe(_c === "기타수입" && !_s);
  });

  it("더치페이는 −지출로, 대분류는 직접 고르게 빨간 줄", () => {
    const [r] = parseTable(parseDelimited([head, row("더치페이", "", "25000")].join("\n")))!.rows;
    const m = map(r);
    expect(m.draft).toMatchObject({ kind: "지출", amount: -25000, outAccount: "우리은행", category: undefined });
    expect(m.draft.inAccount).toBeUndefined();
    expect(m.needsCategory).toBe(true);
    expect(m.mismatch.category).toContain("더치페이");
  });

  it("더치페이도 분류 규칙을 만들어 두면 그 지출 분류로", () => {
    const [r] = parseTable(parseDelimited([head, row("더치페이", "", "25000")].join("\n")))!.rows;
    const m = makeMapper(s, [], [{ type: "분류", source: "더치페이", category: "🍽️ 식비", subcategory: "외식비" }])(r);
    expect(m.draft).toMatchObject({ kind: "지출", amount: -25000, category: "🍽️ 식비", subcategory: "외식비" });
    expect(m.how).toBe("규칙");
  });
});

describe("뱅크샐러드 지출 분류 → 시트 지출 분류", () => {
  const sub = (names: string[]) => names.map((name) => ({ name, fixed: false }));
  const s = {
    ...settings,
    categories: [
      { kind: "지출", name: "👗 의류비", subs: sub(["의복구입비", "세탁수선비"]) },
      { kind: "지출", name: "🍽️ 식비", subs: sub(["식자재구입비", "외식/배달비", "간식/카페"]) },
      { kind: "지출", name: "🚌 교통비", subs: sub(["대중교통", "택시비"]) },
      { kind: "지출", name: "🏠 주거비", subs: sub(["생활비"]) },
      { kind: "지출", name: "💈 이미용비", subs: sub(["이미용비", "화장품구입비", "피부관리비"]) },
      { kind: "지출", name: "🛍️ 물품구입비", subs: sub(["생활용품구입비", "운동용품구입비", "기타물품구입비"]) },
      { kind: "지출", name: "📞 통신비", subs: sub(["핸드폰요금"]) },
      { kind: "지출", name: "💻 IT서비스이용료", subs: sub(["OTT구독료", "기타서비스이용료"]) },
      { kind: "지출", name: "🎪 문화생활비", subs: sub(["도서구입비", "영화관람료", "여행경비", "취미생활"]) },
      { kind: "지출", name: "🏥 의료건강비", subs: sub(["병원비", "약제비", "건강식품구입비", "기타건강비"]) },
      { kind: "지출", name: "📚 자기계발비", subs: sub(["강의수강료", "운동시설이용료"]) },
      { kind: "지출", name: "🍻 사회생활비", subs: sub(["모임비", "지인선물", "기타비용"]) },
      { kind: "지출", name: "👪 가족 지출", subs: sub(["선물", "용돈"]) },
      { kind: "지출", name: "💸 금융비용", subs: sub(["보험료", "이자비용", "연회비"]) },
      { kind: "지출", name: "💵 기타비용", subs: sub(["잡손실", "지급수수료", "기부금"]) },
      { kind: "지출", name: "💌 경조사비", subs: sub(["경사비", "조사비"]) },
    ],
  } as SheetSettings;
  const head = "날짜\t시간\t타입\t대분류\t소분류\t내용\t금액\t화폐\t결제수단\t메모";
  const cases: [string, string, string][] = [
    ["식비", "외식/배달비", "🍽️ 식비 › 외식/배달비"],
    ["식비", "식자재구입비", "🍽️ 식비 › 식자재구입비"],
    ["카페/간식", "아이스크림/빙수", "🍽️ 식비 › 간식/카페"],
    ["술/유흥", "이자카야", "🍽️ 식비 › 외식/배달비"],
    ["생활", "마트", "🍽️ 식비 › 식자재구입비"],
    ["생활", "편의점", "🍽️ 식비 › 간식/카페"],
    ["생활", "생필품", "🛍️ 물품구입비 › 생활용품구입비"],
    ["생활", "세탁", "👗 의류비 › 세탁수선비"],
    ["생활", "목욕", "💈 이미용비 › 이미용비"],
    ["생활", "생활서비스", "💵 기타비용 › 지급수수료"],
    ["생활", "가구/가전", "🛍️ 물품구입비 › 기타물품구입비"],
    ["온라인쇼핑", "인터넷쇼핑", "🛍️ 물품구입비 › 기타물품구입비"],
    ["온라인쇼핑", "서비스구독", "💻 IT서비스이용료 › 기타서비스이용료"],
    ["온라인쇼핑", "앱스토어", "💻 IT서비스이용료 › 기타서비스이용료"],
    ["패션/쇼핑", "아울렛/몰", "👗 의류비 › 의복구입비"],
    ["패션/쇼핑", "스포츠의류", "🛍️ 물품구입비 › 운동용품구입비"],
    ["뷰티/미용", "화장품", "💈 이미용비 › 화장품구입비"],
    ["뷰티/미용", "네일", "💈 이미용비 › 이미용비"],
    ["뷰티/미용", "피부과", "💈 이미용비 › 피부관리비"],
    ["교통", "택시", "🚌 교통비 › 택시비"],
    ["교통", "철도", "🚌 교통비 › 대중교통"],
    ["주거/통신", "휴대폰", "📞 통신비 › 핸드폰요금"],
    ["주거/통신", "인터넷", "📞 통신비 › 핸드폰요금"],
    ["주거/통신", "관리비", "🏠 주거비 › 생활비"],
    ["의료/건강", "약국", "🏥 의료건강비 › 약제비"],
    ["의료/건강", "피부과", "💈 이미용비 › 피부관리비"],
    ["의료/건강", "안과", "🏥 의료건강비 › 병원비"],
    ["금융", "보험", "💸 금융비용 › 보험료"],
    ["금융", "이자/대출", "💸 금융비용 › 이자비용"],
    ["금융", "카드", "💸 금융비용 › 연회비"],
    ["금융", "세금/과태료", "💵 기타비용 › 지급수수료"],
    ["문화/여가", "공연", "🎪 문화생활비 › 영화관람료"],
    ["문화/여가", "도서", "🎪 문화생활비 › 도서구입비"],
    ["문화/여가", "스포츠", "📚 자기계발비 › 운동시설이용료"],
    ["문화/여가", "게임", "🎪 문화생활비 › 취미생활"],
    ["여행/숙박", "항공권", "🎪 문화생활비 › 여행경비"],
    ["교육/학습", "시험료", "📚 자기계발비 › 강의수강료"],
    ["경조/선물", "축의금", "💌 경조사비 › 경사비"],
    ["경조/선물", "부의금", "💌 경조사비 › 조사비"],
    ["경조/선물", "기부/헌금", "💵 기타비용 › 기부금"],
    ["경조/선물", "선물", "🍻 사회생활비 › 지인선물"],
    ["경조/선물", "회비", "🍻 사회생활비 › 모임비"],
  ];
  const line = (c: string, sb: string) => `2026-12-01\t12:00\t지출\t${c}\t${sb}\t가게\t-10000\tKRW\t현대카드\t`;
  const rows = parseTable(parseDelimited([head, ...cases.map(([c, sb]) => line(c, sb))].join("\n")))!.rows;
  const map = makeMapper(s, [], []);

  it.each(cases.map((c, i) => [...c, i] as const))("%s › %s → %s", (_c, _s, want, i) => {
    const m = map(rows[i]);
    expect([m.draft.category, m.draft.subcategory].filter(Boolean).join(" › ")).toBe(want);
    expect(m.mismatch.category).toBeUndefined();
  });

  it("결제/충전은 넣되 빨간 줄, 자동차·반려동물은 비워 두고 직접 고르기", () => {
    const [charge, car, pet] = parseTable(
      parseDelimited([head, line("온라인쇼핑", "결제/충전"), line("자동차", "주유"), line("반려동물", "사료/간식")].join("\n")),
    )!.rows.map(map);
    expect([charge.draft.subcategory, !!charge.mismatch.category]).toEqual(["기타물품구입비", true]);
    for (const m of [car, pet]) expect([m.draft.category, m.needsCategory]).toEqual([undefined, true]);
  });
});
