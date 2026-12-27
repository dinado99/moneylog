import { splitEmoji } from "../format";
import type { Kind, MoneyRecord, RecordDraft, SheetSettings } from "../types";
import type { BankRow } from "./table";

/** 시트 'moneylog 규칙' 탭 한 줄. 계좌 규칙은 category에 시트 계좌 이름 */
export interface Rule {
  type: "가맹점" | "분류" | "계좌";
  source: string;
  category: string;
  subcategory: string;
}

type Target = [label: string, sub?: string];

/** 연결표 한 줄: 뱅크샐러드 대분류, 소분류(없으면 전부), 시트 분류, check면 넣되 빨간 줄로 확인 */
type Link = [main: RegExp, sub: RegExp | null, target: Target, check?: true];

// 뱅크샐러드 지출 분류(대분류/소분류) → 시트 지출 분류. 위에서부터 먼저 맞는 줄.
// 자동차·반려동물 등 표에 없는 분류는 비워 두고 빨간 줄로 직접 고르게 한다.
const EXPENSE: Link[] = [
  [/식비/, /식자재|장보기|마트|식재료|반찬|정육|과일/, ["식비", "식자재구입비"]],
  [/식비/, /간식|카페|커피|음료|베이커리|디저트/, ["식비", "간식/카페"]],
  [/식비/, null, ["식비", "외식/배달비"]],
  [/카페|간식/, null, ["식비", "간식/카페"]],
  [/술|유흥/, null, ["식비", "외식/배달비"]],
  [/생활/, /마트/, ["식비", "식자재구입비"]],
  [/생활/, /편의점/, ["식비", "간식/카페"]],
  [/생활/, /세탁/, ["의류비", "세탁수선비"]],
  [/생활/, /목욕/, ["이미용비", "이미용비"]],
  [/생활/, /생활서비스/, ["기타비용", "지급수수료"]],
  [/생활/, /가구|가전/, ["물품구입비", "기타물품구입비"]],
  [/생활/, null, ["물품구입비", "생활용품구입비"]],
  [/온라인쇼핑/, /앱스토어|구독/, ["IT서비스이용료", "기타서비스이용료"]],
  // 페이 머니 충전은 지출이 아니라 내 계좌로 옮기는 것일 때가 많아서 확인 표시
  [/온라인쇼핑/, /결제|충전/, ["물품구입비", "기타물품구입비"], true],
  [/온라인쇼핑/, null, ["물품구입비", "기타물품구입비"]],
  [/패션|쇼핑|의류/, /세탁|수선/, ["의류비", "세탁수선비"]],
  [/패션|쇼핑|의류/, /스포츠/, ["물품구입비", "운동용품구입비"]],
  [/패션|쇼핑|의류/, null, ["의류비", "의복구입비"]],
  [/뷰티|미용/, /화장품|미용용품/, ["이미용비", "화장품구입비"]],
  [/뷰티|미용/, /피부|성형|에스테틱/, ["이미용비", "피부관리비"]],
  [/뷰티|미용/, null, ["이미용비", "이미용비"]],
  [/교통/, /택시/, ["교통비", "택시비"]],
  [/교통/, null, ["교통비", "대중교통"]],
  [/주거|통신/, /통신|휴대폰|핸드폰|인터넷/, ["통신비", "핸드폰요금"]],
  [/주거|통신/, null, ["주거비", "생활비"]],
  [/의료|건강/, /약/, ["의료건강비", "약제비"]],
  [/의료|건강/, /피부과/, ["이미용비", "피부관리비"]],
  [/의료|건강/, /건강식품|영양제/, ["의료건강비", "건강식품구입비"]],
  [/의료|건강/, null, ["의료건강비", "병원비"]],
  [/금융/, /보험/, ["금융비용", "보험료"]],
  [/금융/, /이자|대출/, ["금융비용", "이자비용"]],
  [/금융/, /카드|연회비/, ["금융비용", "연회비"]],
  [/금융/, null, ["기타비용", "지급수수료"]],
  [/문화|여가/, /OTT|스트리밍|넷플릭스|유튜브/i, ["IT서비스이용료", "OTT구독료"]],
  [/문화|여가/, /구독/, ["IT서비스이용료", "기타서비스이용료"]],
  [/문화|여가/, /영화|공연|전시|관람/, ["문화생활비", "영화관람료"]],
  [/문화|여가/, /도서|책/, ["문화생활비", "도서구입비"]],
  [/문화|여가/, /스포츠/, ["자기계발비", "운동시설이용료"]],
  [/문화|여가/, null, ["문화생활비", "취미생활"]],
  [/여행|숙박/, null, ["문화생활비", "여행경비"]],
  [/교육|학습/, null, ["자기계발비", "강의수강료"]],
  [/경조|선물/, /축의/, ["경조사비", "경사비"]],
  [/경조|선물/, /부의/, ["경조사비", "조사비"]],
  [/경조|선물/, /기부|헌금/, ["기타비용", "기부금"]],
  [/경조|선물/, /회비/, ["사회생활비", "모임비"]],
  [/경조|선물/, null, ["사회생활비", "지인선물"]],
];

// 뱅크샐러드 수입 분류: 급여, 상여금, 사업수입, 아르바이트, 용돈, 금융수입, 보험금, 장학금, 부동산, 중고거래, SNS, 앱테크, (더치페이), 기타수입
const INCOME: Link[] = [
  [/퇴직/, null, ["근로소득", "퇴직연금적립액"]],
  [/연말정산/, null, ["근로소득", "연말정산환급금"]],
  [/급여|월급|근로/, /퇴직/, ["근로소득", "퇴직연금적립액"]],
  [/급여|월급|근로/, /연말정산/, ["근로소득", "연말정산환급금"]],
  [/급여|월급|근로/, null, ["근로소득", "급여"]],
  [/상여|성과|보너스|인센티브/, null, ["근로소득", "성과금"]],
  [/아르바이트|알바/, null, ["기타소득", "잡이익"]],
  [/사업|SNS|블로그|유튜브|애드/i, null, ["기타소득", "블로그 수입"]],
  [/용돈/, null, ["기타소득", "용돈"]],
  [/금융|이자|배당|투자/, /배당/, ["금융소득", "배당소득"]],
  [/금융|이자|배당|투자/, /캐시백|포인트|리워드/, ["금융소득", "캐시백"]],
  [/배당/, null, ["금융소득", "배당소득"]],
  [/금융|이자|투자/, null, ["금융소득", "이자소득"]],
  [/앱테크|리워드|포인트|캐시백/, null, ["금융소득", "캐시백"]],
  [/보험/, /해지|만기|환급/, ["기타소득", "해지환급금"]],
  [/보험/, null, ["기타소득", "보험수익"]],
  [/해지/, null, ["기타소득", "해지환급금"]],
  [/장학|부동산|임대|중고/, null, ["기타소득", "잡이익"]],
  [/.*/, /취소|환불/, ["기타소득", "결제 취소"]],
  [/.*/, /환급/, ["기타소득", "카드사환급금"]],
  [/취소|환불/, null, ["기타소득", "결제 취소"]],
  [/환급/, null, ["기타소득", "카드사환급금"]],
  [/.*/, null, ["기타소득", "잡이익"]],
];

/** 뱅크샐러드 수입 '더치페이'(엔빵으로 돌려받은 돈)는 수입이 아니라 지출을 줄이는 −지출로 넣는다 */
const DUTCH = /더치|엔빵|n빵/i;


// 뱅크샐러드 분류가 비어 있을 때 가맹점 이름으로 뱅크샐러드식 분류를 추측
const MERCHANT: [RegExp, string, string?][] = [
  [/스타벅스|투썸|이디야|메가.?커피|빽다방|컴포즈|폴바셋|블루보틀|커피|카페/i, "카페/간식", "커피/음료"],
  [/베이커리|파리바게뜨|뚜레쥬르|배스킨|던킨|브레드/i, "카페/간식", "베이커리"],
  [/배달의민족|배민|요기요|쿠팡이츠/i, "식비", "배달"],
  [/맥도날드|버거킹|롯데리아|맘스터치|김밥|식당|분식|치킨|피자/i, "식비"],
  [/GS25|CU|씨유|세븐일레븐|이마트24|미니스톱|다이소|이마트|홈플러스|롯데마트|코스트코|노브랜드/i, "생활"],
  [/쿠팡|11번가|G마켓|지마켓|옥션|SSG|컬리|오늘의집/i, "온라인쇼핑"],
  [/무신사|29CM|지그재그|에이블리/i, "패션/쇼핑"],
  [/택시|카카오T|카카오모빌리티/i, "교통", "택시"],
  [/지하철|버스|코레일|SRT|티머니|캐시비/i, "교통"],
  [/CGV|메가박스|롯데시네마/i, "문화/여가", "영화"],
  [/넷플릭스|NETFLIX|유튜브|YOUTUBE|멜론|스포티파이|티빙|웨이브|왓챠|디즈니|아이클라우드|iCloud/i, "문화/여가", "OTT"],
  [/SKT|SK텔레콤|KT|LG\s?U\+|유플러스/i, "주거/통신", "휴대폰"],
  [/약국/i, "의료/건강", "약국"],
  [/병원|의원|치과|한의원/i, "의료/건강", "병원"],
  [/올리브영|미용실|헤어|네일/i, "뷰티/미용"],
];

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

// 카드사·은행 이름 (긴 것부터)
const BRANDS = ["카카오뱅크", "토스뱅크", "케이뱅크", "농협", "nh", "kb", "국민", "신한", "삼성", "현대", "롯데", "하나", "우리", "비씨", "bc", "씨티", "카카오", "토스", "네이버"];

/** 이동은 대분류 없음. 뱅크샐러드 타입 → 시트 구분 */
const KIND: Record<BankRow["type"], Kind> = { expense: "지출", income: "수입", transfer: "이동" };

export interface Mapped {
  draft: RecordDraft;
  /** 어떻게 분류했는지 (확인 화면 표시용) */
  how: "그대로" | "규칙" | "예전 기록" | "자동" | "미분류";
  needsCategory: boolean;
  needsAccount: boolean;
  /** 규칙·같은 이름이 아니라 비슷한 이름으로 짐작해 맞춘 계좌 (확인 화면에서 보여 주고 바꿀 수 있게) */
  guessedAccount: boolean;
  /**
   * 뱅크샐러드 값이 시트 '가계부 설정'과 그대로 맞지 않은 것 (확인 화면에서 빨간색).
   * 내가 만든 규칙으로 맞춘 건 맞는 걸로 본다.
   */
  mismatch: { category?: string; account?: string; counter?: string; fx?: string };
  /** 원래 결제수단 이름 (계좌 규칙 저장용) */
  rawAccount?: string;
  raw: BankRow;
}

export function makeMapper(
  settings: SheetSettings,
  history: MoneyRecord[],
  rules: Rule[],
  /** 통화 1단위가 몇 원인지 (외화 내역 원화 계산용) */
  rates?: Record<string, number>,
) {
  const accounts = [...new Set(settings.accounts.filter((a) => !a.hidden).map((a) => a.name))];
  const cats = (kind: Kind) => settings.categories.filter((c) => c.kind === kind);
  const merchantRules = rules.filter((r) => r.type === "가맹점").sort((a, b) => b.source.length - a.source.length);
  const catRules = new Map(rules.filter((r) => r.type === "분류").map((r) => [r.source, r]));
  const accountRules = new Map(rules.filter((r) => r.type === "계좌").map((r) => [r.source, r.category]));

  // 같은 가게를 예전에 어떤 분류로 넣었는지 (가장 최근 것)
  const learned = new Map<string, RecordDraft>();
  for (const r of [...history].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (r.kind !== "이동" && r.category && r.content) learned.set(`${r.kind}|${norm(r.content)}`, r);
  }

  /** 시트 분류로 맞추기: 라벨(이모지 뺀 이름)이 같은 대분류, 있는 소분류만 */
  function resolve(kind: Kind, label: string, sub?: string) {
    const c = cats(kind).find((x) => splitEmoji(x.name).label === label || x.name === label);
    if (!c) return null;
    return { category: c.name, subcategory: sub && c.subs.some((s) => s.name === sub) ? sub : undefined };
  }

  function validCategory(kind: Kind, category?: string, sub?: string) {
    const c = cats(kind).find((x) => x.name === category);
    if (!c) return null;
    return { category: c.name, subcategory: sub && c.subs.some((s) => s.name === sub) ? sub : undefined };
  }

  // 시트 계좌 이름 (숨긴 계좌도 이름이 같으면 그 계좌)
  const allNames = [...new Set(settings.accounts.map((a) => a.name))];

  /**
   * 확실히 맞는 계좌: 시트에 같은 이름(띄어쓰기 무시)이 있으면 무조건 그 계좌, 없을 때만 내가 만든 계좌 규칙.
   * (예전에 '네이버페이 머니 → 네이버페이' 규칙이 있어도 시트에 '네이버페이 머니'가 있으면 그쪽)
   */
  function sureAccount(raw?: string): string | undefined {
    if (!raw) return undefined;
    if (allNames.includes(raw)) return raw;
    const same = allNames.find((a) => norm(a) === norm(raw));
    if (same) return same;
    const ruled = accountRules.get(raw);
    if (ruled && allNames.includes(ruled)) return ruled;
    return undefined;
  }

  /** brand: 카드사 이름만 같아도 맞추기 (현황으로 예전 계좌를 찾을 때만. 내역에서는 다른 카드일 때가 많아 새 카드로) */
  function account(raw?: string, brandMatch = true): string | undefined {
    if (!raw) return undefined;
    const sure = sureAccount(raw);
    if (sure) return sure;
    if (accountRules.has(raw)) return accountRules.get(raw);
    // "신세계이마트 삼성카드 SFC 7" ↔ "삼성SFC카드": 계좌 이름(카드 뺀)의 글자가 순서대로 다 들어 있으면 같은 걸로 본다
    // 반대로 짧은 이름("삼성카드")이 계좌 이름("삼성SFC카드") 안에 순서대로 들어 있어도 같은 걸로 본다
    const target = norm(raw);
    const within = (small: string, big: string) => {
      let i = 0;
      for (const ch of big) if (ch === small[i]) i++;
      return i === small.length;
    };
    let best: string | undefined;
    let bestLen = 0;
    for (const a of accounts) {
      const core = norm(a).replace(/카드$/, "");
      if (core.length >= 2 && within(core, target) && core.length > bestLen) {
        best = a;
        bestLen = core.length;
      }
    }
    if (best) return best;
    const rawCore = target.replace(/카드$/, "");
    if (rawCore.length >= 2) {
      let hits = accounts.filter((a) => within(rawCore, norm(a)));
      // "삼성카드"면 삼성증권 말고 카드 계좌만
      if (hits.length > 1 && /카드/.test(raw)) hits = hits.filter((a) => /카드/.test(a));
      if (hits.length === 1) return hits[0];
    }
    // 마지막으로 카드는 카드사 이름이 같은 카드가 하나뿐이면 같은 것 ("신세계이마트 삼성카드" ↔ "삼성SFC카드").
    // 통장·증권은 같은 은행에 여러 개일 수 있어 이렇게 맞추지 않는다
    const brand = brandMatch && /카드/.test(raw) && BRANDS.find((b) => target.includes(b));
    if (brand) {
      const hits = accounts.filter((a) => /카드/.test(a) && norm(a).includes(brand));
      if (hits.length === 1) return hits[0];
    }
    return undefined;
  }

  function map(row: BankRow): Mapped {
    // 더치페이: 무슨 지출을 나눈 건지 모르니 가맹점·분류 규칙만 쓰고, 나머지는 직접 고르게 둔다
    const dutch = row.type === "income" && DUTCH.test(row.category ?? "");
    const kind: Kind = dutch ? "지출" : KIND[row.type];
    const content = row.merchant === "(내용 없음)" ? "" : row.merchant;
    let how: Mapped["how"] = kind === "이동" ? "자동" : "미분류";
    let cat: { category: string; subcategory?: string } | null = null;

    if (kind !== "이동") {
      const mr = merchantRules.find((r) => norm(content).includes(norm(r.source)));
      if (mr) {
        cat = validCategory(kind, mr.category, mr.subcategory);
        if (cat) how = "규칙";
      }
      // 뱅크샐러드 분류를 시트 분류 이름 그대로 맞춰 뒀으면 (대분류 같고, 소분류도 있으면 시트에 있는 것) 그대로
      if (!cat && row.category && !dutch) {
        const exact = resolve(kind, row.category, row.subcategory);
        if (exact && (!row.subcategory || exact.subcategory)) {
          cat = exact;
          how = "그대로";
        }
      }
      if (!cat && !dutch) {
        const prev = learned.get(`${kind}|${norm(content)}`);
        if (prev) {
          cat = validCategory(kind, prev.category, prev.subcategory);
          if (cat) how = "예전 기록";
        }
      }
      let bsCat = row.category;
      let bsSub = row.subcategory ?? "";
      if (!bsCat && kind === "지출") {
        const g = MERCHANT.find(([re]) => re.test(content));
        if (g) [bsCat, bsSub] = [g[1], g[2] ?? ""];
      }
      if (!cat && bsCat) {
        const cr = catRules.get(`${bsCat}>${bsSub}`) ?? catRules.get(bsCat);
        if (cr) {
          cat = validCategory(kind, cr.category, cr.subcategory);
          if (cat) how = "규칙";
        }
      }
      if (!cat && bsCat && !dutch) {
        // 뱅크샐러드 분류 이름이 시트 분류와 같고 소분류도 맞으면 그대로, 아니면 기본표, 그래도 없으면 대분류만
        const direct = resolve(kind, bsCat, bsSub);
        if (direct && (!bsSub || direct.subcategory)) cat = direct;
        // 정해 둔 연결표로 소분류까지 맞으면 맞는 걸로 (빨간 표시 없음)
        let confirmed = false;
        if (!cat) {
          const table = kind === "수입" ? INCOME : EXPENSE;
          for (const [i, [main, sub, [label, s], check]] of table.entries()) {
            if (main.test(bsCat) && (!sub || sub.test(bsSub))) {
              cat = resolve(kind, label, s);
              if (cat) {
                // 수입 맨 끝 줄은 '그 밖은 잡이익'이라 확인 표시
                const fallback = kind === "수입" && i === table.length - 1;
                confirmed = !check && !fallback && (!s || cat.subcategory === s);
                break;
              }
            }
          }
        }
        cat ??= direct;
        if (cat) how = confirmed ? "규칙" : "자동";
      }
    }

    // 결제수단: 지출은 출금계좌, 수입은 입금계좌, 이동은 출금계좌 + (카드대금·내계좌이체면 내용으로) 입금계좌
    // 이체가 들어온 것(+)이면 결제수단이 입금계좌, 내용(상대 계좌)이 출금계좌
    const acc = account(row.method, false);
    const other = kind === "이동" ? account(content, false) : undefined;
    // 외화: 금액은 그 통화 금액 → 원화는 오늘 환율로 계산해 두고 확인 화면에서 실제 결제 원화로 고치게 한다
    const rate = row.currency ? rates?.[row.currency] : undefined;
    // 더치페이로 받은 돈(+)은 지출에서 빼는 −금액
    const sign = dutch ? -1 : 1;
    const draft: RecordDraft = {
      date: row.date,
      kind,
      category: cat?.category,
      subcategory: cat?.subcategory,
      content,
      amount: sign * (row.currency ? (rate ? Math.round(row.amount * rate) : 0) : row.amount),
      ...(row.currency ? { fx: { currency: row.currency, amount: sign * row.amount } } : {}),
      inAccount: kind === "수입" ? acc : kind === "이동" ? (row.incoming ? acc : other) : undefined,
      outAccount: kind === "수입" ? undefined : kind === "이동" ? (row.incoming ? other : acc) : acc,
    };
    const mismatch: Mapped["mismatch"] = {};
    if (dutch && how !== "규칙") {
      mismatch.category = "더치페이 → 지출에서 빼는 −금액으로 넣어요. 무슨 지출을 나눈 건지 대분류를 골라 주세요";
    } else if (kind !== "이동" && how !== "그대로" && how !== "규칙") {
      mismatch.category = row.category ? `분류 '${[row.category, row.subcategory].filter(Boolean).join(" › ")}' 시트에 없음` : "뱅크샐러드 분류 없음";
    }
    if (row.method && !sureAccount(row.method)) mismatch.account = `결제수단 '${row.method}' 시트에 없음`;
    if (row.currency) {
      mismatch.fx = rate
        ? `외화 ${row.currency} ${row.amount} → 오늘 환율 ${Math.round(rate * 100) / 100}원으로 계산했어요. 실제 결제 원화로 고쳐 주세요`
        : `외화 ${row.currency} ${row.amount} → 환율을 몰라서 원화를 직접 넣어 주세요`;
    }
    if (kind === "이동" && content && !sureAccount(content)) mismatch.counter = `${row.incoming ? "보낸" : "받는"} 계좌 '${content}' 시트에 없음`;
    return {
      draft,
      how,
      mismatch,
      needsCategory: kind !== "이동" && !draft.category,
      needsAccount: !!row.method && !acc,
      guessedAccount: !!acc && !sureAccount(row.method),
      rawAccount: row.method,
      raw: row,
    };
  }

  return Object.assign(map, { account: (raw?: string) => account(raw) });
}

/** 중복 판단: 날짜·구분·금액·내용 (분류·계좌가 달라도 같은 거래) */
export function dedupeKey(r: Pick<RecordDraft, "date" | "kind" | "amount" | "content">): string {
  return [r.date, r.kind, Math.round(r.amount), norm(r.content)].join("|");
}
