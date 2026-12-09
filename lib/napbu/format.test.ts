import { describe, expect, it } from "vitest";
import {
  clientFolderName,
  defaultDueDate,
  defaultPeriod,
  dueDateLabel,
  findBizNosInText,
  formatPhone,
  maskBizNo,
  maskPhone,
  normalizeBizNo,
  periodMonthLabel,
  withSubjectParticle,
} from "./format";

describe("normalizeBizNo", () => {
  it("하이픈·공백을 지우고 10자리만 인정한다", () => {
    expect(normalizeBizNo("123-45-67890")).toBe("1234567890");
    expect(normalizeBizNo(" 123 45 67890 ")).toBe("1234567890");
    expect(normalizeBizNo(1234567890)).toBe("1234567890");
    expect(normalizeBizNo("123-45-6789")).toBeNull();
    expect(normalizeBizNo("")).toBeNull();
  });
});

describe("formatPhone", () => {
  it("휴대폰을 하이픈 형식으로 맞춘다", () => {
    expect(formatPhone("01012345678")).toBe("010-1234-5678");
    expect(formatPhone("010-1234-5678")).toBe("010-1234-5678");
    expect(formatPhone("010 1234 5678")).toBe("010-1234-5678");
  });
  it("엑셀이 숫자로 저장해 빠진 앞자리 0을 되살린다", () => {
    expect(formatPhone(1012345678)).toBe("010-1234-5678");
    expect(formatPhone("1012345678")).toBe("010-1234-5678");
  });
  it("+82 국가번호를 지운다", () => {
    expect(formatPhone("+82 10-1234-5678")).toBe("010-1234-5678");
  });
  it("유선번호도 맞춘다", () => {
    expect(formatPhone("0212345678")).toBe("02-1234-5678");
    expect(formatPhone("021235678")).toBe("02-123-5678");
    expect(formatPhone("0311234567")).toBe("031-123-4567");
  });
  it("빈 값은 빈 문자열", () => {
    expect(formatPhone("")).toBe("");
    expect(formatPhone(undefined)).toBe("");
  });
});

describe("가림 표시", () => {
  it("휴대폰과 사업자번호 일부를 가린다", () => {
    expect(maskPhone("010-1234-5678")).toBe("010-****-5678");
    expect(maskBizNo("1234567890")).toBe("123-**-***90");
  });
});

describe("findBizNosInText", () => {
  it("하이픈 형식과 10자리 숫자를 찾는다", () => {
    const text = "납세자 사업자등록번호 123-45-67890 전자납부번호 0126123456789012 기타 2208112345";
    expect(findBizNosInText(text).sort()).toEqual(["1234567890", "2208112345"]);
  });
  it("더 긴 숫자의 일부는 잡지 않는다", () => {
    expect(findBizNosInText("01234567890123")).toEqual([]);
  });
});

describe("라벨", () => {
  it("엑셀용 월·기한 라벨", () => {
    expect(periodMonthLabel("2026-11")).toBe("11월");
    expect(periodMonthLabel("2026-01")).toBe("1월");
    expect(dueDateLabel("2026-12-10")).toBe("12월 10일");
    expect(dueDateLabel("2027-01-11")).toBe("1월 11일");
  });
  it("기본 귀속월과 납부기한", () => {
    expect(defaultPeriod("2026-12-10")).toBe("2026-11");
    expect(defaultPeriod("2027-01-05")).toBe("2026-12");
    expect(defaultDueDate("2026-12")).toBe("2027-01-11"); // 1/10 일요일
    expect(defaultDueDate("2027-03")).toBe("2027-04-12"); // 4/10 토요일
    expect(defaultDueDate("2026-11")).toBe("2026-12-10");
  });
  it("거래처 폴더 이름", () => {
    expect(clientFolderName("(주)한빛상사", "1234562381")).toBe("(주)한빛상사_2381");
  });
  it("주격 조사", () => {
    expect(withSubjectParticle("하늘세무회계")).toBe("하늘세무회계가");
    expect(withSubjectParticle("세무법인 한결")).toBe("세무법인 한결이");
  });
});
