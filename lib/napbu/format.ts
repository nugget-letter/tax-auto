// 거래처 명단·납부서·솔라피 엑셀이 함께 쓰는 값 정규화와 표시 형식.

/** 하이픈·공백 등을 버리고 숫자만 남긴다. 10자리가 아니면 null. */
export function normalizeBizNo(raw: unknown): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  return digits.length === 10 ? digits : null;
}

/** 1234567890 → 123-45-67890 */
export function formatBizNo(bizNo: string): string {
  return bizNo.length === 10 ? `${bizNo.slice(0, 3)}-${bizNo.slice(3, 5)}-${bizNo.slice(5)}` : bizNo;
}

/** 목록 화면용. 앞 3자리와 끝 2자리만 보인다: 123-**-***90 */
export function maskBizNo(bizNo: string): string {
  return bizNo.length === 10 ? `${bizNo.slice(0, 3)}-**-***${bizNo.slice(8)}` : "***";
}

/**
 * 솔라피 엑셀과 같은 하이픈 형식으로 맞춘다. 엑셀이 숫자로 저장해 앞자리 0이 빠진
 * 휴대폰(1012345678)도 되살린다. 형식을 알 수 없으면 숫자만 돌려준다.
 */
export function formatPhone(raw: unknown): string {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("82") && digits.length >= 11) digits = `0${digits.slice(2)}`;
  if (/^1[016789]\d{7,8}$/.test(digits)) digits = `0${digits}`;

  if (/^01\d{9}$/.test(digits)) return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  if (/^01\d{8}$/.test(digits)) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  if (/^02\d{7,8}$/.test(digits)) {
    const mid = digits.length === 9 ? 3 : 4;
    return `02-${digits.slice(2, 2 + mid)}-${digits.slice(2 + mid)}`;
  }
  if (/^0\d{2}\d{7,8}$/.test(digits)) {
    const mid = digits.length === 10 ? 3 : 4;
    return `${digits.slice(0, 3)}-${digits.slice(3, 3 + mid)}-${digits.slice(3 + mid)}`;
  }
  if (/^1\d{7}$/.test(digits)) return `${digits.slice(0, 4)}-${digits.slice(4)}`; // 1588-0000
  return digits;
}

/** 목록 화면용: 010-****-5678 */
export function maskPhone(phone: string): string {
  const parts = phone.split("-");
  if (parts.length === 3) return `${parts[0]}-****-${parts[2]}`;
  return phone.length > 4 ? `${"*".repeat(phone.length - 4)}${phone.slice(-4)}` : phone;
}

/** 거래처 폴더 이름: 상호_사업자번호 뒤 4자리. 드라이브에서 못 쓰는 문자는 없지만 슬래시는 헷갈려 바꾼다. */
export function clientFolderName(companyName: string, bizNo: string): string {
  return `${companyName.replace(/\//g, "∕").trim()}_${bizNo.slice(-4)}`;
}

/**
 * PDF에서 뽑은 텍스트에서 사업자번호 후보를 모두 찾는다.
 * 123-45-67890 형식과, 앞뒤가 숫자가 아닌 10자리 연속 숫자를 인정한다.
 */
export function findBizNosInText(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/(?<!\d)(\d{3})\s*-\s*(\d{2})\s*-\s*(\d{5})(?!\d)/g)) {
    found.add(`${match[1]}${match[2]}${match[3]}`);
  }
  for (const match of text.matchAll(/(?<![\d-])(\d{10})(?![\d-])/g)) {
    found.add(match[1]);
  }
  return [...found];
}

/** "2026-11" → "11월" */
export function periodMonthLabel(period: string): string {
  return `${Number(period.slice(5, 7))}월`;
}

/** "2026-11" → "2026년 11월" */
export function periodLabel(period: string): string {
  return `${period.slice(0, 4)}년 ${Number(period.slice(5, 7))}월`;
}

/** "2026-12-10" → "12월 10일" */
export function dueDateLabel(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
}

/** "2026-12-10" → "2026년 12월 10일" */
export function fullDateLabel(date: string): string {
  return `${date.slice(0, 4)}년 ${dueDateLabel(date)}`;
}

export const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 받침에 맞춰 주격 조사 '이/가'를 붙인다. 한글로 끝나지 않으면 '가'. */
export function withSubjectParticle(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${word}가`;
  return code % 28 === 0 ? `${word}가` : `${word}이`;
}

/** 오늘(서울) 기준 지난달 "YYYY-MM". 원천세는 지급월 다음 달 10일에 내므로 기본 귀속월로 쓴다. */
export function defaultPeriod(today: string): string {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  return `${prevY}-${String(prevM).padStart(2, "0")}`;
}

/** 귀속월 다음 달 10일 "YYYY-MM-DD" (휴일이면 화면에서 고친다). */
export function defaultDueDate(period: string): string {
  const y = Number(period.slice(0, 4));
  const m = Number(period.slice(5, 7));
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  // 기한이 토·일이면 다음 월요일로 미룬다(국세기본법 제5조). 공휴일은 화면에서 직접 고친다.
  const due = new Date(Date.UTC(nextY, nextM - 1, 10));
  const day = due.getUTCDay();
  if (day === 6) due.setUTCDate(12);
  if (day === 0) due.setUTCDate(11);
  return due.toISOString().slice(0, 10);
}
