import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/session";
import { NAPBU_COLUMNS } from "@/lib/excel/solapiColumns";
import { attachmentHeader, buildSolapiWorkbook, XLSX_MIME } from "@/lib/excel/workbook";
import { PERIOD_RE } from "@/lib/napbu/format";
import { loadPeriodRows, napbuExcelRows } from "@/lib/napbu/periodView";

// 솔라피 납부서 엑셀(4-3). 이번 달 링크가 있고 ⚠️가 없는 활성 거래처만 들어간다.
export async function GET(request: NextRequest) {
  if (!(await requireAdminSession(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const period = request.nextUrl.searchParams.get("period") ?? "";
  if (!PERIOD_RE.test(period)) return NextResponse.json({ error: "invalid_period" }, { status: 400 });

  const rows = napbuExcelRows(await loadPeriodRows(period), period);
  const body = buildSolapiWorkbook(NAPBU_COLUMNS, rows);
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": XLSX_MIME,
      "Content-Disposition": attachmentHeader(`납부서_솔라피_${period}.xlsx`),
      "Cache-Control": "no-store",
    },
  });
}
