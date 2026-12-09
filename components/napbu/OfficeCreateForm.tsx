"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// 사무소 등록. 저장하면 서버가 [코넥트 납부서] 아래에 사무소 폴더와 '거래처 명단' 폴더를 만든다.
export default function OfficeCreateForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [accountantName, setAccountantName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/offices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, accountantName, phone }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const fieldError = data.fieldErrors ? Object.values(data.fieldErrors).flat()[0] : null;
        setError((fieldError as string) ?? data.message ?? "등록하지 못했어요.");
        return;
      }
      setName("");
      setAccountantName("");
      setPhone("");
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-flame focus-flame px-4 py-2 text-sm">
        + 사무소 등록
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="glass-panel flex flex-wrap items-end gap-3 p-4">
      <label className="text-sm text-[#4b5563]">
        세무사무소명
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="하늘세무회계"
          className="glass-field focus-flame mt-1 block w-44 px-2.5 py-1.5 text-sm text-[#111827]"
        />
      </label>
      <label className="text-sm text-[#4b5563]">
        세무사 이름
        <input
          value={accountantName}
          onChange={(e) => setAccountantName(e.target.value)}
          placeholder="정우철"
          className="glass-field focus-flame mt-1 block w-28 px-2.5 py-1.5 text-sm text-[#111827]"
        />
      </label>
      <label className="text-sm text-[#4b5563]">
        직통번호
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="02-1234-5678"
          className="glass-field focus-flame mt-1 block w-36 px-2.5 py-1.5 text-sm text-[#111827]"
        />
      </label>
      <button type="submit" disabled={saving} className="btn-flame focus-flame px-4 py-2 text-sm disabled:opacity-50">
        {saving ? "폴더 만드는 중…" : "등록"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="btn-quiet focus-flame px-4 py-2 text-sm">
        취소
      </button>
      {error && <p className="w-full text-sm text-[#b91c1c]">{error}</p>}
    </form>
  );
}
