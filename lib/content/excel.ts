import { CONTENT_COLUMNS, type ContentRow } from "@/lib/excel/solapiColumns";
import { buildSolapiWorkbook } from "@/lib/excel/workbook";
import type { Client, Office } from "@/lib/napbu/repository";

/** 콘텐츠 링크는 c/ 뒤 경로까지만 넣는다. 도메인은 솔라피 템플릿 버튼에 고정돼 있다. */
export function contentPath(slug: string): string {
  return `c/${slug}`;
}

/** 사무소 하나의 콘텐츠 솔라피 엑셀(4-5). 활성 거래처 전체, 휴대폰이 없는 거래처는 뺀다. */
export function contentRowsForOffice(office: Office, clients: Client[], title: string, slug: string): ContentRow[] {
  return clients
    .filter((c) => c.officeId === office.id && c.active && c.phone)
    .map((c) => ({
      phone: c.phone,
      ceoName: c.ceoName,
      accountantName: office.accountantName,
      officeName: office.name,
      contentTitle: title,
      contentPath: contentPath(slug),
    }));
}

export function contentWorkbook(rows: ContentRow[]): Buffer {
  return buildSolapiWorkbook(CONTENT_COLUMNS, rows);
}

export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "_").trim();
}
