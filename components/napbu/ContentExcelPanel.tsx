"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Badge from "./Badge";

export type ContentPageOption = { id: string; title: string; slug: string; publishedAt: string };
export type ContentOfficeRow = {
  id: string;
  name: string;
  activeCount: number;
  /** 거래처 명단 폴더에 아직 반영 안 한 새 파일이 있다 */
  needsRefresh: boolean;
};

export default function ContentExcelPanel({ pages, offices }: { pages: ContentPageOption[]; offices: ContentOfficeRow[] }) {
  const [query, setQuery] = useState("");
  const [pageId, setPageId] = useState(pages[0]?.id ?? "");
  const [title, setTitle] = useState(pages[0]?.title ?? "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? pages.filter((p) => p.title.toLowerCase().includes(q) || p.slug.includes(q)) : pages;
  }, [pages, query]);
  const selected = pages.find((p) => p.id === pageId);

  function choose(id: string) {
    setPageId(id);
    setTitle(pages.find((p) => p.id === id)?.title ?? "");
  }

  const href = (office: string) =>
    `/api/content/excel?${new URLSearchParams({ office, page: pageId, title }).toString()}`;
  const anyRefresh = offices.some((o) => o.needsRefresh);

  return (
    <div className="space-y-5">
      <div className="glass-panel space-y-3 p-5">
        <label className="block text-sm text-[#4b5563]">
          발행된 콘텐츠 (최근 발행순)
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="제목으로 검색"
            className="glass-field focus-flame mt-1 block w-full max-w-md px-2.5 py-1.5 text-sm text-[#111827]"
          />
        </label>
        <select
          value={pageId}
          onChange={(e) => choose(e.target.value)}
          size={Math.min(8, Math.max(3, filtered.length))}
          className="glass-field focus-flame block w-full max-w-2xl px-2 py-1.5 text-sm text-[#111827]"
        >
          {filtered.map((p) => (
            <option key={p.id} value={p.id}>
              {p.publishedAt.slice(0, 10)} · {p.title}
            </option>
          ))}
        </select>

        {selected && (
          <div className="grid max-w-2xl gap-3 sm:grid-cols-[1fr_auto]">
            <label className="text-sm text-[#4b5563]">
              콘텐츠제목 (알림톡에 들어가요. 이모지를 붙여도 돼요)
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="glass-field focus-flame mt-1 block w-full px-2.5 py-1.5 text-sm text-[#111827]"
              />
            </label>
            <label className="text-sm text-[#4b5563]">
              콘텐츠링크
              <input
                readOnly
                value={`c/${selected.slug}`}
                className="glass-field font-num mt-1 block w-44 px-2.5 py-1.5 text-sm text-[#4b5563]"
              />
            </label>
          </div>
        )}
      </div>

      {anyRefresh && (
        <div className="glass-panel glass-panel-warn p-4 text-sm text-[#92400e]">
          &lsquo;거래처 명단&rsquo; 폴더에 반영하지 않은 새 엑셀이 있는 사무소가 있어요.{" "}
          <Link href="/admin/clients" className="font-semibold underline">
            명단 새로고침 후 받기
          </Link>
        </div>
      )}

      <div className="glass-panel overflow-x-auto p-2">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-[#6b7280]">
            <tr>
              <th className="px-3 py-2 font-medium">사무소</th>
              <th className="px-3 py-2 font-medium">활성 거래처 수</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {offices.map((o) => (
              <tr key={o.id} className="border-t border-black/5">
                <td className="px-3 py-2">
                  {o.name} {o.needsRefresh && <Badge tone="amber">명단 새로고침 필요</Badge>}
                </td>
                <td className="font-num px-3 py-2">{o.activeCount}</td>
                <td className="px-3 py-2 text-right">
                  <a
                    href={href(o.id)}
                    className={`btn-quiet focus-flame inline-block px-3.5 py-1.5 ${
                      !selected || o.activeCount === 0 ? "pointer-events-none opacity-40" : ""
                    }`}
                  >
                    엑셀 받기
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <a
        href={href("all")}
        className={`btn-flame focus-flame inline-block px-4 py-2 text-sm ${
          !selected || offices.length === 0 ? "pointer-events-none opacity-40" : ""
        }`}
      >
        전체 사무소 한 번에 받기 (zip)
      </a>
    </div>
  );
}
