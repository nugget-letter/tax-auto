import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth/session";
import { getOffice, updateOffice } from "@/lib/napbu/repository";
import { officeInputSchema } from "@/lib/napbu/schemas";

// 사무소 정보(이름·세무사 이름·직통번호) 수정. 드라이브 폴더 이름은 바꾸지 않는다(ID로 연결).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminSession(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const parsed = officeInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  if (!(await getOffice(id))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  await updateOffice(id, parsed.data);
  return NextResponse.json({ ok: true });
}
