import GlassPanel from "@/components/ui/GlassPanel";
import Badge from "@/components/napbu/Badge";
import OfficeCreateForm from "@/components/napbu/OfficeCreateForm";
import RosterSyncButton from "@/components/napbu/RosterSyncButton";
import { formatDate } from "@/lib/format";
import { maskBizNo, maskPhone } from "@/lib/napbu/format";
import { listClients, listOffices } from "@/lib/napbu/repository";
import { ROSTER_FIELDS, ROSTER_FIELD_LABELS } from "@/lib/roster/columns";
import { rosterNeedsRefresh } from "@/lib/roster/service";

export const dynamic = "force-dynamic";

const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;

export default async function ClientsPage() {
  const [offices, clients] = await Promise.all([listOffices(), listClients()]);
  const refresh = await Promise.all(offices.map((o) => rosterNeedsRefresh(o)));

  return (
    <div className="mx-auto max-w-[1160px] p-8">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-extrabold text-[#111827]">거래처 명단</h1>
        <OfficeCreateForm />
      </div>
      <p className="mb-6 max-w-[75ch] text-sm text-[#4b5563]">
        세무사무소가 드라이브 &lsquo;거래처 명단&rsquo; 폴더에 넣은 엑셀에서 가장 최근 파일 하나를 읽어요. 사업자번호
        기준으로 추가·변경하고, 새 파일에 없는 거래처는 비활성으로만 바꿔요. 사무소를 등록한 뒤 드라이브에서 사무소
        폴더를 세무사무소 계정에 &lsquo;편집자&rsquo;로 공유해 주세요.
      </p>

      {offices.length === 0 && <p className="text-sm text-[#6b7280]">아직 등록한 사무소가 없어요.</p>}

      <div className="space-y-5">
        {offices.map((office, i) => {
          const mine = clients.filter((c) => c.officeId === office.id);
          const active = mine.filter((c) => c.active);
          const state = refresh[i];
          return (
            <GlassPanel key={office.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-[#111827]">{office.name}</h2>
                    {state === null ? (
                      <Badge tone="red">드라이브 확인 실패</Badge>
                    ) : state.needsRefresh ? (
                      <Badge tone="amber">새로고침 필요</Badge>
                    ) : state.latest ? (
                      <Badge tone="green">최신</Badge>
                    ) : (
                      <Badge tone="gray">명단 파일 없음</Badge>
                    )}
                  </div>
                  <p className="text-sm text-[#4b5563]">
                    세무사 {office.accountantName} · 직통 {office.phone} · 활성 거래처{" "}
                    <strong className="text-[#111827]">{active.length}</strong>곳
                    {mine.length > active.length && ` (비활성 ${mine.length - active.length})`}
                  </p>
                  <p className="text-sm text-[#4b5563]">
                    반영한 엑셀: {office.lastRosterFileName ?? "없음"}
                    {office.lastRosterSyncedAt && ` (${formatDate(office.lastRosterSyncedAt)})`}
                    {state?.needsRefresh && state.latest && ` → 새 파일: ${state.latest.name}`}
                  </p>
                  {office.columnMap && (
                    <p className="text-xs text-[#6b7280]">
                      열 매핑:{" "}
                      {ROSTER_FIELDS.map((f) => `${ROSTER_FIELD_LABELS[f]}=${office.columnMap![f]}`).join(" · ")}
                    </p>
                  )}
                  <p className="text-sm">
                    {office.driveFolderId && (
                      <a href={folderUrl(office.driveFolderId)} target="_blank" rel="noreferrer" className="underline">
                        사무소 폴더
                      </a>
                    )}
                    {office.rosterFolderId && (
                      <>
                        {" · "}
                        <a href={folderUrl(office.rosterFolderId)} target="_blank" rel="noreferrer" className="underline">
                          거래처 명단 폴더
                        </a>
                      </>
                    )}
                  </p>
                </div>
                <RosterSyncButton officeId={office.id} />
              </div>

              {mine.length > 0 && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium text-[#4b5563]">거래처 목록 보기</summary>
                  <table className="mt-3 w-full text-left text-sm">
                    <thead className="text-xs text-[#6b7280]">
                      <tr>
                        <th className="py-1.5 pr-3 font-medium">상호</th>
                        <th className="py-1.5 pr-3 font-medium">대표자명</th>
                        <th className="py-1.5 pr-3 font-medium">휴대폰</th>
                        <th className="py-1.5 pr-3 font-medium">사업자번호</th>
                        <th className="py-1.5 pr-3 font-medium">상태</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mine.map((c) => (
                        <tr key={c.id} className={`border-t border-black/5 ${c.active ? "" : "text-[#9ca3af]"}`}>
                          <td className="py-1.5 pr-3">
                            {c.driveFolderId ? (
                              <a href={folderUrl(c.driveFolderId)} target="_blank" rel="noreferrer" className="hover:underline">
                                {c.companyName}
                              </a>
                            ) : (
                              c.companyName
                            )}
                          </td>
                          <td className="py-1.5 pr-3">{c.ceoName}</td>
                          <td className="font-num py-1.5 pr-3">{c.phone ? maskPhone(c.phone) : "없음"}</td>
                          <td className="font-num py-1.5 pr-3">{maskBizNo(c.bizNo)}</td>
                          <td className="py-1.5 pr-3">{c.active ? "활성" : "비활성"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}
            </GlassPanel>
          );
        })}
      </div>
    </div>
  );
}
