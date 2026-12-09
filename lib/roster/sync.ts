import { formatPhone, normalizeBizNo } from "@/lib/napbu/format";
import type { RosterRow } from "./columns";

export type ExistingClient = {
  id: string;
  bizNo: string;
  companyName: string;
  ceoName: string;
  phone: string;
  active: boolean;
};

export type ClientFields = { companyName: string; ceoName: string; phone: string; bizNo: string };

export type RosterError = { rowNumber: number; reason: "biz_no_invalid" | "biz_no_duplicate"; value: string };

export type SyncPlan = {
  inserts: ClientFields[];
  updates: { id: string; fields: ClientFields; reactivate: boolean }[];
  deactivations: string[]; // client id
  errors: RosterError[];
  /** 새 파일의 거래처가 기존 활성 거래처의 절반 미만이라 비활성화를 보류했다. */
  deactivationBlocked: boolean;
  counts: { added: number; changed: number; deactivated: number; errors: number };
};

/**
 * 사업자번호 기준 동기화 계획(순수 함수). 실제 DB·드라이브 반영은 호출하는 쪽이 한다.
 * - 새 사업자번호 → 추가 (비활성이던 거래처가 다시 들어오면 재활성화, '추가'로 센다)
 * - 있는 사업자번호 → 상호·대표자명·휴대폰 갱신 (바뀐 게 있을 때만 '변경')
 * - 새 파일에 없는 활성 거래처 → 비활성화만
 * - 사업자번호가 10자리가 아니거나 파일 안에서 중복 → 그 행만 건너뛰고 오류로 센다(중복은 첫 행을 쓴다)
 * - 새 파일의 거래처가 기존 활성 거래처의 절반 미만이면 잘못된 파일로 의심해 비활성화를 하지 않는다
 */
export function planRosterSync(existing: ExistingClient[], rows: RosterRow[]): SyncPlan {
  const errors: RosterError[] = [];
  const seen = new Map<string, ClientFields>();

  for (const row of rows) {
    const bizNo = normalizeBizNo(row.bizNo);
    if (!bizNo) {
      errors.push({ rowNumber: row.rowNumber, reason: "biz_no_invalid", value: row.bizNo });
      continue;
    }
    if (seen.has(bizNo)) {
      errors.push({ rowNumber: row.rowNumber, reason: "biz_no_duplicate", value: row.bizNo });
      continue;
    }
    seen.set(bizNo, {
      bizNo,
      companyName: row.company,
      ceoName: row.ceo,
      phone: formatPhone(row.phone),
    });
  }

  const byBizNo = new Map(existing.map((c) => [c.bizNo, c]));
  const inserts: ClientFields[] = [];
  const updates: SyncPlan["updates"] = [];
  let added = 0;
  let changed = 0;

  for (const fields of seen.values()) {
    const current = byBizNo.get(fields.bizNo);
    if (!current) {
      inserts.push(fields);
      added++;
      continue;
    }
    const differs =
      current.companyName !== fields.companyName ||
      current.ceoName !== fields.ceoName ||
      current.phone !== fields.phone;
    if (!current.active) {
      updates.push({ id: current.id, fields, reactivate: true });
      added++;
    } else if (differs) {
      updates.push({ id: current.id, fields, reactivate: false });
      changed++;
    }
  }

  const activeExisting = existing.filter((c) => c.active);
  const missing = activeExisting.filter((c) => !seen.has(c.bizNo)).map((c) => c.id);
  const deactivationBlocked = missing.length > 0 && seen.size < activeExisting.length / 2;
  const deactivations = deactivationBlocked ? [] : missing;

  return {
    inserts,
    updates,
    deactivations,
    errors,
    deactivationBlocked,
    counts: { added, changed, deactivated: deactivations.length, errors: errors.length },
  };
}
