import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/session";
import { createFolder } from "@/lib/google/drive";
import { insertOffice } from "@/lib/napbu/repository";
import { officeInputSchema } from "@/lib/napbu/schemas";

const ROSTER_FOLDER_NAME = "거래처 명단";

// 사무소 등록: [코넥트 납부서] 아래에 사무소 폴더와 '거래처 명단' 폴더를 만든다.
// 세무사무소 계정과의 폴더 공유는 너겟이 드라이브에서 직접 한다.
export async function POST(request: NextRequest) {
  if (!(await requireAdminSession(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = officeInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const rootId = process.env.NAPBU_DRIVE_ROOT_FOLDER_ID;
  if (!rootId) {
    return NextResponse.json({ error: "config", message: "NAPBU_DRIVE_ROOT_FOLDER_ID가 없어요." }, { status: 500 });
  }

  try {
    const driveFolderId = await createFolder(parsed.data.name, rootId);
    const rosterFolderId = await createFolder(ROSTER_FOLDER_NAME, driveFolderId);
    const office = await insertOffice({ ...parsed.data, driveFolderId, rosterFolderId });
    return NextResponse.json(office, { status: 201 });
  } catch (error) {
    console.error("[offices] 사무소 등록 실패", error);
    return NextResponse.json(
      { error: "create_failed", message: "드라이브 폴더를 만들지 못했어요. 잠시 후 다시 시도해주세요." },
      { status: 500 }
    );
  }
}
