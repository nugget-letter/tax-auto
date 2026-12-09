import { describe, expect, it } from "vitest";
import { extractRosterRows, findHeaderRow, guessColumnMap } from "./columns";

describe("guessColumnMap", () => {
  it("흔한 머리글을 알아본다", () => {
    expect(guessColumnMap(["No", "거래처명", "대표자", "사업자등록번호", "휴대폰번호", "이메일"])).toEqual({
      company: "거래처명",
      ceo: "대표자",
      bizNo: "사업자등록번호",
      phone: "휴대폰번호",
    });
  });
  it("휴대폰 열이 있으면 연락처·전화번호보다 우선한다", () => {
    expect(guessColumnMap(["상호", "대표자명", "전화번호", "핸드폰", "사업자번호"]).phone).toBe("핸드폰");
  });
  it("공백·괄호가 섞인 머리글", () => {
    const map = guessColumnMap(["상 호", "대표자 성명", "사업자 번호", "연락처(HP)"]);
    expect(map.company).toBe("상 호");
    expect(map.ceo).toBe("대표자 성명");
    expect(map.bizNo).toBe("사업자 번호");
    expect(map.phone).toBe("연락처(HP)");
  });
  it("한 머리글을 두 필드에 쓰지 않는다", () => {
    const map = guessColumnMap(["상호", "대표", "사업자"]);
    expect(new Set(Object.values(map)).size).toBe(Object.values(map).length);
  });
});

describe("findHeaderRow / extractRosterRows", () => {
  const rows = [
    ["2026년 거래처 현황", "", "", ""],
    ["", "", "", ""],
    ["상호", "대표자", "사업자등록번호", "휴대폰"],
    ["(주)한빛상사", "김한빛", "123-45-62381", "010-1111-2222"],
    ["", "", "", ""],
    ["온새미로 카페", "이온새", "2208117720", "1033334444"],
  ];
  const map = { company: "상호", ceo: "대표자", bizNo: "사업자등록번호", phone: "휴대폰" };

  it("제목 줄 아래의 머리글 행을 찾는다", () => {
    expect(findHeaderRow(rows)).toBe(2);
    expect(findHeaderRow(rows, map)).toBe(2);
  });
  it("저장된 머리글이 없으면 -1", () => {
    expect(findHeaderRow(rows, { ...map, phone: "핸드폰" })).toBe(-1);
  });
  it("빈 행을 건너뛰고 행 번호를 엑셀 기준으로 매긴다", () => {
    const out = extractRosterRows(rows, 2, map);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ rowNumber: 4, company: "(주)한빛상사", ceo: "김한빛", phone: "010-1111-2222", bizNo: "123-45-62381" });
    expect(out[1].rowNumber).toBe(6);
  });
});
