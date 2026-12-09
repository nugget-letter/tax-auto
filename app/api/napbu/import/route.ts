import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/session";
import { importNapbu } from "@/lib/napbu/import";
import { napbuImportSchema } from "@/lib/napbu/schemas";

// 거래처 수십~수백 곳의 폴더를 훑으므로 넉넉히 둔다(Vercel Pro).
export const maxDuration = 800;

export async function POST(request: NextRequest) {
  if (!(await requireAdminSession(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const parsed = napbuImportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  try {
    return NextResponse.json(await importNapbu(parsed.data.period, parsed.data.dueDate));
  } catch (error) {
    console.error("[napbu] 가져오기 실패", error);
    return NextResponse.json({ error: "import_failed", message: String(error) }, { status: 500 });
  }
}
