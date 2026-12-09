import { describe, expect, it } from "vitest";
import { planRosterSync, type ExistingClient } from "./sync";
import type { RosterRow } from "./columns";

const row = (n: number, company: string, bizNo: string, phone = "010-1234-5678", ceo = "대표"): RosterRow => ({
  rowNumber: n,
  company,
  ceo,
  phone,
  bizNo,
});
const client = (id: string, bizNo: string, active = true, companyName = `회사${id}`): ExistingClient => ({
  id,
  bizNo,
  companyName,
  ceoName: "대표",
  phone: "010-1234-5678",
  active,
});

describe("planRosterSync", () => {
  it("처음 넣으면 모두 추가", () => {
    const plan = planRosterSync([], [row(2, "A", "1111111111"), row(3, "B", "2222222222")]);
    expect(plan.counts).toEqual({ added: 2, changed: 0, deactivated: 0, errors: 0 });
    expect(plan.inserts.map((i) => i.bizNo)).toEqual(["1111111111", "2222222222"]);
  });

  it("하나 빼고 하나 추가하면 비활성 1·추가 1", () => {
    const existing = [client("a", "1111111111", true, "A"), client("b", "2222222222", true, "B"), client("c", "3333333333", true, "C")];
    const plan = planRosterSync(existing, [row(2, "A", "1111111111"), row(3, "B", "2222222222"), row(4, "D", "4444444444")]);
    expect(plan.counts).toEqual({ added: 1, changed: 0, deactivated: 1, errors: 0 });
    expect(plan.deactivations).toEqual(["c"]);
  });

  it("상호·휴대폰이 바뀌면 변경", () => {
    const plan = planRosterSync([client("a", "1111111111", true, "A")], [row(2, "A2", "111-11-11111", "01099998888")]);
    expect(plan.counts.changed).toBe(1);
    expect(plan.updates[0].fields).toMatchObject({ companyName: "A2", phone: "010-9999-8888" });
  });

  it("비활성 거래처가 다시 들어오면 재활성화하고 추가로 센다", () => {
    const plan = planRosterSync([client("a", "1111111111", false, "A")], [row(2, "A", "1111111111")]);
    expect(plan.updates).toEqual([expect.objectContaining({ id: "a", reactivate: true })]);
    expect(plan.counts.added).toBe(1);
  });

  it("10자리가 아니거나 파일 안에서 중복이면 그 행만 건너뛴다", () => {
    const plan = planRosterSync([], [row(2, "A", "1111111111"), row(3, "A'", "1111111111"), row(4, "X", "12-34"), row(5, "B", "2222222222")]);
    expect(plan.counts).toEqual({ added: 2, changed: 0, deactivated: 0, errors: 2 });
    expect(plan.errors.map((e) => [e.rowNumber, e.reason])).toEqual([
      [3, "biz_no_duplicate"],
      [4, "biz_no_invalid"],
    ]);
    expect(plan.inserts[0].companyName).toBe("A");
  });

  it("새 파일이 기존의 절반 미만이면 비활성화하지 않는다", () => {
    const existing = ["1", "2", "3", "4", "5"].map((d) => client(d, d.repeat(10)));
    const plan = planRosterSync(existing, [row(2, "x", "1111111111"), row(3, "y", "2222222222")]);
    expect(plan.deactivationBlocked).toBe(true);
    expect(plan.deactivations).toEqual([]);
    expect(plan.counts.deactivated).toBe(0);
  });

  it("절반 이상이면 정상 비활성화", () => {
    const existing = ["1", "2", "3", "4"].map((d) => client(d, d.repeat(10)));
    const plan = planRosterSync(existing, [row(2, "x", "1111111111"), row(3, "y", "2222222222")]);
    expect(plan.deactivationBlocked).toBe(false);
    expect(plan.deactivations.sort()).toEqual(["3", "4"]);
  });
});
