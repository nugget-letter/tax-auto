"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ImportSummary } from "@/lib/napbu/import";

const ROSTER_LABEL: Record<string, string> = {
  synced: "명단 반영",
  unchanged: "명단 그대로",
  no_file: "명단 파일 없음",
  needs_mapping: "명단 열 확인 필요(거래처 명단 화면)",
  error: "명단 읽기 실패",
};

export default function NapbuImportForm({ period, dueDate }: { period: string; dueDate: string }) {
  const router = useRouter();
  const [p, setP] = useState(period);
  const [due, setDue] = useState(dueDate);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();

  async function run() {
    setBusy(true);
    setError(null);
    setSummary(null);
    try {
      const response = await fetch("/api/napbu/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: p, dueDate: due }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.message ?? "가져오지 못했어요.");
        return;
      }
      setSummary(data as ImportSummary);
      startRefresh(() => {
        router.push(`/admin/napbu?period=${p}`);
        router.refresh();
      });
    } catch {
      setError("가져오는 중 연결이 끊겼어요. 다시 눌러도 이미 가져온 파일은 중복되지 않아요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="glass-panel space-y-3 p-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-[#4b5563]">
          귀속월
          <input
            type="month"
            value={p}
            onChange={(e) => {
              setP(e.target.value);
              router.push(`/admin/napbu?period=${e.target.value}`);
            }}
            className="glass-field focus-flame mt-1 block px-2.5 py-1.5 text-sm text-[#111827]"
          />
        </label>
        <label className="text-sm text-[#4b5563]">
          납부기한
          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className="glass-field focus-flame mt-1 block px-2.5 py-1.5 text-sm text-[#111827]"
          />
        </label>
        <button
          type="button"
          onClick={run}
          disabled={busy || !p || !due}
          className="btn-flame focus-flame px-4 py-2 text-sm disabled:opacity-50"
        >
          {busy ? "가져오는 중… (몇 분 걸릴 수 있어요)" : refreshing ? "표 갱신 중…" : "드라이브에서 가져오기"}
        </button>
      </div>
      <p className="text-xs text-[#6b7280]">
        명단을 먼저 동기화한 뒤 거래처 폴더의 PDF 가운데 처음 보는 파일만 가져와요. 여러 번 눌러도 중복되지 않아요.
      </p>
      {error && <p className="text-sm text-[#b91c1c]">{error}</p>}
      {summary && (
        <div className="text-sm text-[#111827]">
          <p className="font-medium">
            새 파일 {summary.newFiles}개
            {summary.flaggedNew > 0 && ` (사업자번호 불일치 ${summary.flaggedNew})`} · 링크 {summary.links}개
          </p>
          <ul className="mt-1 text-[#4b5563]">
            {summary.offices.map((o) => (
              <li key={o.officeId}>
                {o.officeName}: {ROSTER_LABEL[o.roster] ?? o.roster}
              </li>
            ))}
          </ul>
          {summary.failures.length > 0 && (
            <details className="mt-1 text-[#b91c1c]">
              <summary className="cursor-pointer">가져오지 못한 파일 {summary.failures.length}개</summary>
              <ul className="mt-1 list-disc pl-5">
                {summary.failures.map((f, i) => (
                  <li key={i}>{f.fileName}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
