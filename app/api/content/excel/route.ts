import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { zipSync } from "fflate";
import { requireAdminSession } from "@/lib/auth/session";
import { contentRowsForOffice, contentWorkbook, safeFileName } from "@/lib/content/excel";
import { attachmentHeader, XLSX_MIME } from "@/lib/excel/workbook";
import { listClients, listOffices } from "@/lib/napbu/repository";
import { getPageById } from "@/lib/pages/repository";
import { todayInSeoul } from "@/lib/customers/trial";

// 콘텐츠 솔라피 엑셀(4-5). office=<id>면 사무소 하나의 xlsx, office=all이면 사무소별 xlsx를 zip 하나로.
// 솔라피에서 사무소마다 다른 카카오 채널로 보내야 해서 엑셀은 사무소별로 따로 만든다.
export async function GET(request: NextRequest) {
  if (!(await requireAdminSession(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const params = request.nextUrl.searchParams;
  const officeParam = params.get("office") ?? "";
  const pageId = params.get("page") ?? "";
  const page = pageId ? await getPageById(pageId).catch(() => null) : null;
  if (!page || !page.publishedAt) return NextResponse.json({ error: "page_not_found" }, { status: 404 });

  const title = (params.get("title") ?? "").trim() || page.title;
  const [offices, clients] = await Promise.all([listOffices(), listClients()]);
  const stamp = todayInSeoul().replace(/-/g, "");

  if (officeParam === "all") {
    const files: Record<string, Uint8Array> = {};
    for (const office of offices) {
      const rows = contentRowsForOffice(office, clients, title, page.slug);
      if (rows.length === 0) continue;
      files[`콘텐츠_${safeFileName(office.name)}_${stamp}.xlsx`] = new Uint8Array(contentWorkbook(rows));
    }
    const zip = zipSync(files);
    return new NextResponse(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": attachmentHeader(`콘텐츠_전체사무소_${stamp}.zip`),
        "Cache-Control": "no-store",
      },
    });
  }

  const office = offices.find((o) => o.id === officeParam);
  if (!office) return NextResponse.json({ error: "office_not_found" }, { status: 404 });
  const body = contentWorkbook(contentRowsForOffice(office, clients, title, page.slug));
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": XLSX_MIME,
      "Content-Disposition": attachmentHeader(`콘텐츠_${safeFileName(office.name)}_${stamp}.xlsx`),
      "Cache-Control": "no-store",
    },
  });
}
