"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ROSTER_FIELDS, ROSTER_FIELD_LABELS, type ColumnMap } from "@/lib/roster/columns";
import type { RosterSyncResult } from "@/lib/roster/service";

const ERROR_REASON = { biz_no_invalid: "사업자번호가 10자리가 아님", biz_no_duplicate: "파일 안에서 중복" };

// "명단 새로고침". 사무소 첫 회(또는 머리글이 바뀐 파일)에는 열 매핑을 확인받은 뒤 반영한다.
export default function RosterSyncButton({ officeId, label = "명단 새로고침" }: { officeId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RosterSyncResult | null>(null);
  const [map, setMap] = useState<Partial<ColumnMap>>({});
  const [error, setError] = useState<string | null>(null);
  // 반영 뒤 화면 다시 읽기(드라이브 확인 포함)는 몇 초 걸린다. 그동안 멈춘 것처럼 보이지 않게 표시한다.
  const [refreshing, startRefresh] = useTransition();

  async function run(body: { columnMap?: ColumnMap; force?: boolean }) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/offices/${officeId}/roster`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.message ?? "명단을 읽지 못했어요.");
        return;
      }
      setResult(data as RosterSyncResult);
      if (data.status === "needs_mapping") setMap(data.guess ?? {});
      else startRefresh(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  const complete = ROSTER_FIELDS.every((f) => map[f]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run({})}
          className="btn-flame focus-flame px-3.5 py-1.5 text-sm disabled:opacity-50"
        >
          {busy ? "읽는 중…" : refreshing ? "화면 갱신 중…" : label}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run({ force: true })}
          title="같은 파일이어도 다시 읽어요"
          className="btn-quiet focus-flame px-3.5 py-1.5 text-sm disabled:opacity-50"
        >
          다시 읽기
        </button>
      </div>

      {error && <p className="text-sm text-[#b91c1c]">{error}</p>}

      {result?.status === "no_file" && (
        <p className="text-sm text-[#92400e]">&lsquo;거래처 명단&rsquo; 폴더에 엑셀(xlsx/xls/csv)이 아직 없어요.</p>
      )}
      {result?.status === "unchanged" && (
        <p className="text-sm text-[#4b5563]">지난번과 같은 파일({result.file.name})이라 건너뛰었어요.</p>
      )}
      {result?.status === "synced" && (
        <div className="text-sm text-[#111827]">
          <p className="font-medium">
            추가 {result.counts.added} · 변경 {result.counts.changed} · 비활성 {result.counts.deactivated} · 오류{" "}
            {result.counts.errors}
          </p>
          {result.deactivationBlocked && (
            <p className="mt-1 text-[#b91c1c]">
              ⚠️ 새 파일의 거래처가 기존의 절반 미만이라 잘못된 파일일 수 있어요. 비활성화는 적용하지 않았어요.
            </p>
          )}
          {result.folderFailures > 0 && (
            <p className="mt-1 text-[#92400e]">
              거래처 폴더 {result.folderFailures}곳을 만들지 못했어요. 다음 새로고침 때 다시 만들어요.
            </p>
          )}
          {result.errors.length > 0 && (
            <details className="mt-1 text-[#4b5563]">
              <summary className="cursor-pointer">명단 오류 {result.errors.length}건 보기</summary>
              <ul className="mt-1 list-disc pl-5">
                {result.errors.map((e) => (
                  <li key={e.rowNumber}>
                    {e.rowNumber}행: {ERROR_REASON[e.reason]} ({e.value || "빈칸"})
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {result?.status === "needs_mapping" && (
        <div className="glass-panel glass-panel-warn space-y-3 p-4 text-sm">
          <p className="font-medium text-[#111827]">
            {result.mappingBroken
              ? "새 엑셀에서 저장해 둔 머리글을 찾지 못했어요. 열을 다시 골라주세요."
              : "이 사무소의 첫 명단이에요. 엑셀의 어느 열을 쓸지 확인해주세요."}
          </p>
          <p className="text-[#4b5563]">파일: {result.file.name}</p>
          <div className="flex flex-wrap gap-3">
            {ROSTER_FIELDS.map((field) => (
              <label key={field} className="text-[#4b5563]">
                {ROSTER_FIELD_LABELS[field]}
                <select
                  value={map[field] ?? ""}
                  onChange={(e) => setMap({ ...map, [field]: e.target.value })}
                  className="glass-field focus-flame mt-1 block w-40 px-2 py-1.5 text-[#111827]"
                >
                  <option value="">선택</option>
                  {result.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={!complete || busy}
            onClick={() => run({ columnMap: map as ColumnMap })}
            className="btn-flame focus-flame px-4 py-1.5 disabled:opacity-50"
          >
            이 열로 저장하고 반영
          </button>
        </div>
      )}
    </div>
  );
}
