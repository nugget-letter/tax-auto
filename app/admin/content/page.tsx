import ContentExcelPanel from "@/components/napbu/ContentExcelPanel";
import { listClients, listOffices } from "@/lib/napbu/repository";
import { listPages } from "@/lib/pages/repository";
import { rosterNeedsRefresh } from "@/lib/roster/service";

export const dynamic = "force-dynamic";

// 콘텐츠 솔라피 엑셀(4-5). 콘텐츠 페이지는 기존 기능으로 만들고, 여기서는 발행된 콘텐츠를 골라
// 사무소별 엑셀만 만든다. 콘텐츠 생성·수정 기능은 건드리지 않는다.
export default async function ContentSendPage() {
  const [pages, offices, clients] = await Promise.all([listPages(), listOffices(), listClients()]);
  const refresh = await Promise.all(offices.map((o) => rosterNeedsRefresh(o)));

  const published = pages
    .filter((p) => p.status === "published" && p.publishedAt)
    .sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!))
    .map((p) => ({ id: p.id, title: p.title, slug: p.slug, publishedAt: p.publishedAt! }));

  const officeRows = offices.map((o, i) => ({
    id: o.id,
    name: o.name,
    activeCount: clients.filter((c) => c.officeId === o.id && c.active && c.phone).length,
    needsRefresh: refresh[i]?.needsRefresh ?? false,
  }));

  return (
    <div className="mx-auto max-w-[1160px] p-8">
      <h1 className="font-display text-2xl font-extrabold text-[#111827]">콘텐츠 발송</h1>
      <p className="mt-2 mb-6 max-w-[75ch] text-sm text-[#4b5563]">
        발행된 콘텐츠를 고르면 사무소별 솔라피 엑셀을 만들어요. 사무소마다 카카오 채널이 달라서 엑셀도 따로 받아요.
        활성 거래처 전체가 들어가요(빼야 할 거래처는 받은 엑셀에서 지워 주세요).
      </p>
      {published.length === 0 ? (
        <p className="text-sm text-[#6b7280]">발행된 콘텐츠가 없어요.</p>
      ) : (
        <ContentExcelPanel pages={published} offices={officeRows} />
      )}
    </div>
  );
}
