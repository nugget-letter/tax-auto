import GlassPanel from "@/components/ui/GlassPanel";
import Badge from "@/components/napbu/Badge";
import NapbuImportForm from "@/components/napbu/NapbuImportForm";
import { todayInSeoul } from "@/lib/customers/trial";
import { defaultDueDate, defaultPeriod, periodLabel, PERIOD_RE } from "@/lib/napbu/format";
import { loadPeriodRows, type ClientPeriodStatus } from "@/lib/napbu/periodView";
import type { Tone } from "@/lib/ui/tones";

export const dynamic = "force-dynamic";

const STATUS: Record<ClientPeriodStatus, { label: string; tone: Tone }> = {
  ready: { label: "발송 준비", tone: "green" },
  mismatch: { label: "⚠️ 사업자번호 불일치", tone: "red" },
  no_files: { label: "파일 없음", tone: "gray" },
  no_phone: { label: "휴대폰 없음", tone: "amber" },
};

export default async function NapbuPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period: raw } = await searchParams;
  const period = raw && PERIOD_RE.test(raw) ? raw : defaultPeriod(todayInSeoul());
  const rows = await loadPeriodRows(period);
  const dueDate = rows.find((r) => r.link)?.link?.dueDate ?? defaultDueDate(period);

  const mismatches = rows.filter((r) => r.status === "mismatch");
  const ready = rows.filter((r) => r.status === "ready" && r.link);
  const withFiles = rows.filter((r) => r.fileCount > 0);

  return (
    <div className="mx-auto max-w-[1160px] p-8">
      <h1 className="font-display text-2xl font-extrabold text-[#111827]">납부서 발송</h1>
      <p className="mt-2 mb-6 max-w-[75ch] text-sm text-[#4b5563]">
        너겟은 전달만 해요. 납부서 내용(금액·세목·장수)은 세무사무소 책임이라 열어 보지 않고, 국세 납부서의 사업자번호만
        폴더 거래처와 맞는지 확인해요.
      </p>

      <NapbuImportForm key={period} period={period} dueDate={dueDate} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#111827]">
          <strong>{periodLabel(period)}</strong> · 파일 있는 거래처 {withFiles.length}곳 · 발송 대상 {ready.length}곳
        </p>
        <a
          href={`/api/napbu/excel?period=${period}`}
          aria-disabled={ready.length === 0}
          className={`btn-flame focus-flame px-4 py-2 text-sm ${ready.length === 0 ? "pointer-events-none opacity-40" : ""}`}
        >
          솔라피 엑셀 내려받기 ({ready.length})
        </a>
      </div>

      {mismatches.length > 0 && (
        <GlassPanel tone="warning" className="mt-4 p-4 text-sm text-[#92400e]">
          <p className="font-semibold">사업자번호 불일치 {mismatches.length}곳 — 발송 엑셀에서 자동으로 빠졌어요.</p>
          <p className="mt-1">
            세무사무소에 해당 거래처 폴더의 파일을 확인하고 다시 넣어 달라고 전달해 주세요:{" "}
            {mismatches.map((r) => `${r.office.name} ${r.client.companyName}`).join(", ")}
          </p>
        </GlassPanel>
      )}

      <GlassPanel className="mt-4 overflow-x-auto p-2">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-[#6b7280]">
            <tr>
              <th className="px-3 py-2 font-medium">사무소</th>
              <th className="px-3 py-2 font-medium">거래처</th>
              <th className="px-3 py-2 font-medium">이번 달 파일 수</th>
              <th className="px-3 py-2 font-medium">상태</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.client.id} className="border-t border-black/5">
                <td className="px-3 py-2">{r.office.name}</td>
                <td className="px-3 py-2">{r.client.companyName}</td>
                <td className="font-num px-3 py-2">{r.fileCount}</td>
                <td className="px-3 py-2">
                  <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-[#6b7280]">
                  활성 거래처가 없어요. 거래처 명단 화면에서 사무소를 등록하고 명단을 가져와 주세요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </GlassPanel>
    </div>
  );
}
