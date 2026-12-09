import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { CONTENT_COLUMNS, NAPBU_COLUMNS } from "./solapiColumns";
import { attachmentHeader, buildSolapiWorkbook, readFirstSheet } from "./workbook";

describe("콘텐츠 솔라피 엑셀", () => {
  const buffer = buildSolapiWorkbook(CONTENT_COLUMNS, [
    {
      phone: "010-0000-0000",
      ceoName: "김한빛",
      accountantName: "정우철",
      officeName: "이정세무회계",
      contentTitle: "2026 연말정산, 달라지는 점 총정리 📝",
      contentPath: "c/l2sj32mb",
    },
  ]);
  const book = XLSX.read(buffer);
  const sheet = book.Sheets[book.SheetNames[0]];

  it("시트 1개, 지금 쓰는 양식과 같은 머리글 순서", () => {
    expect(book.SheetNames).toHaveLength(1);
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 });
    expect(rows[0]).toEqual(["전화번호", "대표자명", "세무사명", "세무사무소명", "콘텐츠제목", "콘텐츠링크"]);
    expect(rows[1]).toEqual(["010-0000-0000", "김한빛", "정우철", "이정세무회계", "2026 연말정산, 달라지는 점 총정리 📝", "c/l2sj32mb"]);
  });

  it("전화번호는 텍스트 셀", () => {
    expect(sheet["A2"].t).toBe("s");
  });
});

describe("납부서 솔라피 엑셀", () => {
  it("8열 순서", () => {
    expect(NAPBU_COLUMNS.map((c) => c.header)).toEqual([
      "전화번호",
      "회사명",
      "대표자명",
      "세무사명",
      "지급월",
      "기한",
      "직통번호",
      "납부서링크",
    ]);
  });
});

describe("readFirstSheet", () => {
  it("xlsx를 문자열 배열로 읽는다", () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["상호", "사업자등록번호", "휴대폰"],
      ["한빛", "123-45-67890", "010-1111-2222"],
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Sheet1");
    const bytes = new Uint8Array(XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
    expect(readFirstSheet(bytes, "명단.xlsx")[1]).toEqual(["한빛", "123-45-67890", "010-1111-2222"]);
  });
  it("UTF-8 CSV", () => {
    const bytes = new TextEncoder().encode("﻿상호,사업자번호\n한빛,1234567890\n");
    expect(readFirstSheet(bytes, "명단.csv")).toEqual([
      ["상호", "사업자번호"],
      ["한빛", "1234567890"],
    ]);
  });
});

describe("attachmentHeader", () => {
  it("한글 파일명을 filename*로 넣는다", () => {
    expect(attachmentHeader("납부서.pdf")).toBe(`attachment; filename="___.pdf"; filename*=UTF-8''%EB%82%A9%EB%B6%80%EC%84%9C.pdf`);
  });
});
