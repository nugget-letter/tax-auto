import type { NapbuRow } from "@/lib/excel/solapiColumns";
import { dueDateLabel, periodMonthLabel } from "./format";
import {
  listClients,
  listLinksForPeriod,
  listNapbuFilesForPeriod,
  listOffices,
  type Client,
  type NapbuLink,
  type Office,
} from "./repository";

export type ClientPeriodStatus = "ready" | "mismatch" | "no_files" | "no_phone";

export type PeriodRow = {
  office: Office;
  client: Client;
  fileCount: number;
  status: ClientPeriodStatus;
  link: NapbuLink | null;
};

/** 납부서 링크의 공개 주소(https:// 제외). 솔라피 버튼이 https://#{납부서링크} 로 연다. */
export function publicHost(): string {
  return (process.env.NAPBU_PUBLIC_HOST || "tax-auto.vercel.app").replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** 귀속월 기준 활성 거래처별 상태. 사무소·상호 순. */
export async function loadPeriodRows(period: string): Promise<PeriodRow[]> {
  const [offices, clients, files, links] = await Promise.all([
    listOffices(),
    listClients(),
    listNapbuFilesForPeriod(period),
    listLinksForPeriod(period),
  ]);
  const officeById = new Map(offices.map((o) => [o.id, o]));
  const linkByClient = new Map(links.map((l) => [l.clientId, l]));

  const rows: PeriodRow[] = [];
  for (const client of clients) {
    if (!client.active) continue;
    const office = officeById.get(client.officeId);
    if (!office) continue;
    const mine = files.filter((f) => f.clientId === client.id);
    const status: ClientPeriodStatus =
      mine.length === 0
        ? "no_files"
        : mine.some((f) => f.flag === "biz_no_mismatch")
          ? "mismatch"
          : client.phone
            ? "ready"
            : "no_phone";
    rows.push({ office, client, fileCount: mine.length, status, link: linkByClient.get(client.id) ?? null });
  }

  const officeOrder = new Map(offices.map((o, i) => [o.id, i]));
  rows.sort(
    (a, b) =>
      officeOrder.get(a.office.id)! - officeOrder.get(b.office.id)! ||
      a.client.companyName.localeCompare(b.client.companyName, "ko")
  );
  return rows;
}

/** 솔라피 납부서 엑셀(4-3): 이번 달 링크가 있고 ⚠️가 없는 활성 거래처만. */
export function napbuExcelRows(rows: PeriodRow[], period: string): NapbuRow[] {
  const host = publicHost();
  return rows
    .filter((r) => r.status === "ready" && r.link)
    .map((r) => ({
      phone: r.client.phone,
      companyName: r.client.companyName,
      ceoName: r.client.ceoName,
      officeName: r.office.name,
      monthLabel: periodMonthLabel(period),
      dueLabel: dueDateLabel(r.link!.dueDate),
      officePhone: r.office.phone,
      link: `${host}/p/${r.link!.token}`,
    }));
}
