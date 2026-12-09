import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { attachmentHeader } from "@/lib/excel/workbook";
import { resolvePublicLink } from "@/lib/napbu/publicLink";
import { signedNapbuUrl } from "@/lib/napbu/repository";
import { clientIp, rateLimit } from "@/lib/rateLimit";

// 납부서 PDF 받기. 비공개 버킷 객체를 2분짜리 서명 URL로 서버에서만 꺼내 그대로 흘려보낸다 —
// 영구 파일 주소는 HTML에도 응답에도 나가지 않는다. 다른 토큰·만료 토큰이면 404.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string; fileId: string }> }
) {
  if (!rateLimit(`p:${clientIp(request.headers)}`)) {
    return new NextResponse("요청이 너무 많아요. 잠시 후 다시 시도해주세요.", { status: 429 });
  }
  const { token, fileId } = await params;
  const state = await resolvePublicLink(token);
  if (state.kind !== "ok") return new NextResponse("만료되었거나 없는 링크예요.", { status: 404 });

  const file = state.files.find((f) => f.id === fileId);
  if (!file) return new NextResponse("파일을 찾을 수 없어요.", { status: 404 });

  const upstream = await fetch(await signedNapbuUrl(file.blobKey, 120));
  if (!upstream.ok || !upstream.body) {
    console.error("[p] 스토리지 읽기 실패", file.id, upstream.status);
    return new NextResponse("파일을 불러오지 못했어요. 잠시 후 다시 시도해주세요.", { status: 502 });
  }

  const name = /\.pdf$/i.test(file.originalName) ? file.originalName : `${file.originalName}.pdf`;
  return new NextResponse(upstream.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": attachmentHeader(name),
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
