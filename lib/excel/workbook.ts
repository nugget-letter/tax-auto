import * as XLSX from "xlsx";
import type { SolapiColumn } from "./solapiColumns";

/** 시트 1개, 1행 머리글인 솔라피 업로드용 xlsx를 만든다. */
export function buildSolapiWorkbook<Row>(columns: SolapiColumn<Row>[], rows: Row[]): Buffer {
  const aoa: string[][] = [columns.map((c) => c.header), ...rows.map((row) => columns.map((c) => c.value(row)))];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);

  // 텍스트 서식(@) 열: 전화번호가 숫자로 바뀌어 앞자리 0이 빠지지 않게 한다.
  columns.forEach((column, c) => {
    if (!column.text) return;
    for (let r = 0; r < aoa.length; r++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (cell) {
        cell.t = "s";
        cell.z = "@";
      }
    }
  });
  sheet["!cols"] = columns.map((c) => ({ wch: c.width }));

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "시트1");
  return XLSX.write(book, { type: "buffer", bookType: "xlsx", cellStyles: true }) as Buffer;
}

/**
 * xlsx·xls·csv 바이트를 첫 시트의 문자열 2차원 배열로 읽는다. 셀은 엑셀 화면에 보이는
 * 형식 그대로(raw:false) 읽어 사업자번호·전화번호가 지수 표기로 망가지지 않게 한다.
 */
export function readFirstSheet(bytes: Uint8Array, fileName: string): string[][] {
  const isCsv = /\.csv$/i.test(fileName);
  const book = isCsv
    ? XLSX.read(decodeCsv(bytes), { type: "string", raw: true })
    : XLSX.read(bytes, { type: "array", cellDates: false });
  const first = book.SheetNames[0];
  if (!first) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[first], {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  });
  return rows.map((row) => row.map((cell) => String(cell ?? "").trim()));
}

// 한국 사무소 CSV는 엑셀에서 저장하면 CP949(EUC-KR)인 경우가 많다. UTF-8로 깨지면 EUC-KR로 다시 읽는다.
function decodeCsv(bytes: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "");
  if (!utf8.includes("�")) return utf8;
  try {
    return new TextDecoder("euc-kr").decode(bytes);
  } catch {
    return utf8;
  }
}

/** Content-Disposition: 한글 파일명을 RFC 5987 방식으로 넣는다. */
export function attachmentHeader(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
