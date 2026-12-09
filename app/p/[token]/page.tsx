import { cache } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { fullDateLabel, periodLabel, withSubjectParticle } from "@/lib/napbu/format";
import { resolvePublicLink } from "@/lib/napbu/publicLink";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

// 거래처가 알림톡 "납부서 받기"로 여는 페이지. 로그인 없이 토큰 하나로 열린다.
// 검색엔진에 잡히지 않게 noindex, 토큰 조회는 IP당 분당 30회로 제한한다.
const load = cache(resolvePublicLink);

export const metadata: Metadata = {
  title: "납부서 받기",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-white px-5 pt-10 pb-16 text-[#111827]">{children}</main>
  );
}

function Notice({ title, officeName, officePhone }: { title: string; officeName?: string; officePhone?: string }) {
  return (
    <Shell>
      <h1 className="text-xl font-bold">{title}</h1>
      {officeName && officePhone ? (
        <p className="mt-4 text-[15px] leading-relaxed text-[#4b5563]">
          납부서가 필요하시면 {officeName}에 문의해 주세요.
          <a href={`tel:${officePhone}`} className="mt-3 block text-lg font-semibold text-[#111827] underline">
            {officePhone}
          </a>
        </p>
      ) : (
        <p className="mt-4 text-[15px] leading-relaxed text-[#4b5563]">
          받으신 알림톡의 링크를 다시 확인하시거나, 담당 세무사무소에 문의해 주세요.
        </p>
      )}
    </Shell>
  );
}

export default async function NapbuPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!rateLimit(`p:${clientIp(await headers())}`)) {
    return <Notice title="잠시 후 다시 열어 주세요" />;
  }

  const state = await load(token);
  if (state.kind === "not_found") return <Notice title="링크를 찾을 수 없어요" />;
  if (state.kind === "expired") {
    return <Notice title="링크가 만료되었어요" officeName={state.office?.name} officePhone={state.office?.phone} />;
  }

  const { link, client, office, files } = state;
  return (
    <Shell>
      <p className="text-sm font-medium text-[#6b7280]">{withSubjectParticle(office.name)} 보낸 납부서</p>
      <h1 className="mt-1 text-2xl font-bold leading-snug">{client.companyName}</h1>

      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-[#f3f4f6] px-4 py-4 text-[15px]">
        <dt className="text-[#6b7280]">귀속월</dt>
        <dd className="font-medium">{periodLabel(link.period)}</dd>
        <dt className="text-[#6b7280]">납부기한</dt>
        <dd className="font-semibold text-[#b91c1c]">{fullDateLabel(link.dueDate)}</dd>
      </dl>

      <p className="mt-5 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[14px] leading-relaxed text-[#92400e]">
        납부서마다 전자납부번호가 달라요. 한 장씩 따로 납부해 주세요.
      </p>

      <ul className="mt-5 space-y-3">
        {files.map((file, index) => (
          <li key={file.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#e5e7eb] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs text-[#6b7280]">납부서 {index + 1}</p>
              <p className="truncate text-[15px] font-medium">{file.originalName}</p>
            </div>
            <a
              href={`/p/${token}/files/${file.id}`}
              className="shrink-0 rounded-lg bg-[#111827] px-4 py-2.5 text-[15px] font-semibold text-white active:opacity-80"
            >
              받기
            </a>
          </li>
        ))}
      </ul>
      {files.length === 0 && (
        <p className="mt-5 text-[15px] text-[#4b5563]">아직 올라온 납부서가 없어요. 세무사무소에 문의해 주세요.</p>
      )}

      <div className="mt-8 border-t border-[#e5e7eb] pt-5 text-[14px] leading-relaxed text-[#4b5563]">
        <p>홈택스·위택스 또는 은행 앱에서 납부하실 수 있어요.</p>
        <p className="mt-3">
          문의 {office.name}{" "}
          <a href={`tel:${office.phone}`} className="font-semibold text-[#111827] underline">
            {office.phone}
          </a>
        </p>
        <p className="mt-1 text-[13px] text-[#9ca3af]">
          이 링크는 {fullDateLabel(link.expiresAt.slice(0, 10))}까지 열 수 있어요.
        </p>
      </div>
    </Shell>
  );
}
