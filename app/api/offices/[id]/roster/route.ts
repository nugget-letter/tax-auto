import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/session";
import { getOffice } from "@/lib/napbu/repository";
import { rosterSyncSchema } from "@/lib/napbu/schemas";
import { syncRoster } from "@/lib/roster/service";

export const maxDuration = 300;

// "명단 새로고침": 납부서 가져오기와 별개로 명단만 동기화한다(콘텐츠는 매주 나가므로).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminSession(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const parsed = rosterSyncSchema.safeParse((await request.json().catch(() => ({}))) ?? {});
  if (!parsed.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const office = await getOffice(id);
  if (!office) return NextResponse.json({ error: "not_found" }, { status: 404 });

  try {
    return NextResponse.json(await syncRoster(office, parsed.data));
  } catch (error) {
    console.error("[roster] 동기화 실패", id, error);
    return NextResponse.json(
      { error: "sync_failed", message: "명단을 읽지 못했어요. 파일 형식(xlsx/xls/csv)을 확인해주세요." },
      { status: 500 }
    );
  }
}
