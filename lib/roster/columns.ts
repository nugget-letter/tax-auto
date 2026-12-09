// 세무사무소가 평소 쓰는 거래처 엑셀을 양식 변환 없이 읽기 위한 열 추정.
// 머리글 이름으로 상호·대표자명·휴대폰·사업자번호 열을 고르고, 사무소별 첫 회에만
// 너겟이 확인·수정해 offices.column_map에 머리글 이름으로 저장한다(열 순서가 바뀌어도 안전).

export const ROSTER_FIELDS = ["company", "ceo", "phone", "bizNo"] as const;
export type RosterField = (typeof ROSTER_FIELDS)[number];
export type ColumnMap = Record<RosterField, string>;

export const ROSTER_FIELD_LABELS: Record<RosterField, string> = {
  company: "상호",
  ceo: "대표자명",
  phone: "휴대폰",
  bizNo: "사업자번호",
};

// 앞에 있을수록 우선한다. 비교는 공백·괄호·점을 지운 소문자로 한다.
const CANDIDATES: Record<RosterField, string[]> = {
  company: ["상호", "상호명", "거래처명", "회사명", "업체명", "법인명", "사업장명", "거래처", "회사", "업체"],
  ceo: ["대표자명", "대표자", "대표자성명", "대표", "대표이사", "성명", "이름"],
  phone: [
    "휴대폰",
    "휴대폰번호",
    "핸드폰",
    "핸드폰번호",
    "휴대전화",
    "휴대전화번호",
    "대표자휴대폰",
    "hp",
    "모바일",
    "연락처",
    "전화번호",
    "전화",
  ],
  bizNo: ["사업자등록번호", "사업자번호", "사업자등록", "등록번호", "사업자"],
};

export function normalizeHeader(header: string): string {
  return header.replace(/[\s().·_\-[\]]/g, "").toLowerCase();
}

function score(field: RosterField, header: string): number {
  const h = normalizeHeader(header);
  if (!h) return 0;
  const list = CANDIDATES[field];
  const exact = list.indexOf(h);
  if (exact >= 0) return 1000 - exact;
  // "대표자 휴대폰"처럼 후보를 포함하는 머리글. 짧은 후보("전화")가 엉뚱한 열에 붙지 않도록 낮게 친다.
  for (let i = 0; i < list.length; i++) {
    if (list[i].length >= 2 && h.includes(list[i])) return 500 - i;
  }
  return 0;
}

/** 머리글 목록에서 필드별로 가장 그럴듯한 머리글을 고른다. 한 머리글은 한 필드에만 쓴다. */
export function guessColumnMap(headers: string[]): Partial<ColumnMap> {
  const pairs: { field: RosterField; header: string; s: number }[] = [];
  for (const field of ROSTER_FIELDS) {
    for (const header of headers) {
      const s = score(field, header);
      if (s > 0) pairs.push({ field, header, s });
    }
  }
  pairs.sort((a, b) => b.s - a.s);

  const map: Partial<ColumnMap> = {};
  const usedHeaders = new Set<string>();
  for (const { field, header } of pairs) {
    if (map[field] || usedHeaders.has(header)) continue;
    map[field] = header;
    usedHeaders.add(header);
  }
  return map;
}

export function isCompleteColumnMap(map: Partial<ColumnMap> | null | undefined): map is ColumnMap {
  return !!map && ROSTER_FIELDS.every((field) => typeof map[field] === "string" && map[field] !== "");
}

/**
 * 시트의 앞쪽 몇 행 가운데 머리글 행을 찾는다. 사무소 엑셀은 제목·빈 줄이 위에 붙어 있는 경우가 많다.
 * 저장된 매핑이 있으면 그 머리글이 모두 있는 첫 행, 없으면 추정이 가장 많이 맞는 행(2개 이상)을 고른다.
 */
export function findHeaderRow(rows: string[][], savedMap?: ColumnMap | null, scanRows = 15): number {
  const limit = Math.min(rows.length, scanRows);
  if (savedMap) {
    const wanted = ROSTER_FIELDS.map((f) => normalizeHeader(savedMap[f]));
    for (let i = 0; i < limit; i++) {
      const have = new Set(rows[i].map(normalizeHeader));
      if (wanted.every((w) => have.has(w))) return i;
    }
    return -1;
  }

  let best = -1;
  let bestHits = 1;
  for (let i = 0; i < limit; i++) {
    const hits = Object.keys(guessColumnMap(rows[i])).length;
    if (hits > bestHits) {
      best = i;
      bestHits = hits;
    }
  }
  return best;
}

export type RosterRow = {
  rowNumber: number; // 엑셀 화면 기준 행 번호(1부터)
  company: string;
  ceo: string;
  phone: string;
  bizNo: string; // 원본 그대로. 정규화는 동기화 단계에서 한다.
};

/** 머리글 행 아래의 데이터 행을 매핑대로 뽑는다. 네 칸이 모두 빈 행은 버린다. */
export function extractRosterRows(rows: string[][], headerRow: number, map: ColumnMap): RosterRow[] {
  const headers = rows[headerRow].map(normalizeHeader);
  const index = Object.fromEntries(
    ROSTER_FIELDS.map((f) => [f, headers.indexOf(normalizeHeader(map[f]))])
  ) as Record<RosterField, number>;

  const result: RosterRow[] = [];
  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    const get = (f: RosterField) => (index[f] >= 0 ? String(row[index[f]] ?? "").trim() : "");
    const item = { rowNumber: r + 1, company: get("company"), ceo: get("ceo"), phone: get("phone"), bizNo: get("bizNo") };
    if (!item.company && !item.ceo && !item.phone && !item.bizNo) continue;
    result.push(item);
  }
  return result;
}
