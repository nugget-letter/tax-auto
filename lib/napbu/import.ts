import { extractText, getDocumentProxy } from "unpdf";
import { downloadFile, listPdfs } from "@/lib/google/drive";
import { syncRoster, type RosterSyncResult } from "@/lib/roster/service";
import { findBizNosInText } from "./format";
import {
  insertNapbuFile,
  knownDriveFileIds,
  listClients,
  listNapbuFilesForPeriod,
  listOffices,
  uploadNapbuPdf,
  upsertLink,
  type Client,
} from "./repository";

export type ImportSummary = {
  offices: { officeId: string; officeName: string; roster: RosterSyncResult["status"] | "error"; error?: string }[];
  newFiles: number;
  flaggedNew: number;
  failures: { clientId: string; fileName: string; error: string }[];
  links: number;
};

/** 납부기한 + 30일, 서울 기준 그날 끝. */
export function linkExpiry(dueDate: string): string {
  const due = new Date(`${dueDate}T23:59:59+09:00`);
  due.setUTCDate(due.getUTCDate() + 30);
  return due.toISOString();
}

/**
 * PDF 텍스트에서 사업자번호를 읽어 폴더 거래처와 비교한다(4-2의 유일한 검사).
 * 읽힌 번호가 하나도 없으면(지방세 이미지 PDF 등) 폴더를 믿고 통과한다.
 * 읽힌 번호 중 거래처 번호가 있으면 통과, 없으면 불일치.
 */
export async function checkBizNo(bytes: Uint8Array, clientBizNo: string): Promise<{ found: string | null; mismatch: boolean }> {
  let text = "";
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const result = await extractText(pdf, { mergePages: true });
    text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
  } catch (error) {
    console.error("[napbu] PDF 텍스트 추출 실패", error);
    return { found: null, mismatch: false };
  }
  const found = findBizNosInText(text);
  if (found.length === 0) return { found: null, mismatch: false };
  if (found.includes(clientBizNo)) return { found: clientBizNo, mismatch: false };
  return { found: found[0], mismatch: true };
}

async function importClientFolder(client: Client, period: string, summary: ImportSummary): Promise<void> {
  if (!client.driveFolderId) return;
  const pdfs = await listPdfs(client.driveFolderId);
  const known = await knownDriveFileIds(pdfs.map((f) => f.id));

  for (const pdf of pdfs) {
    if (known.has(pdf.id)) continue;
    try {
      const bytes = await downloadFile(pdf);
      const { found, mismatch } = await checkBizNo(bytes, client.bizNo);
      const key = `${client.id}/${pdf.id}.pdf`;
      await uploadNapbuPdf(key, bytes);
      const inserted = await insertNapbuFile({
        clientId: client.id,
        period,
        driveFileId: pdf.id,
        blobKey: key,
        originalName: pdf.name,
        bizNoFound: found,
        flag: mismatch ? "biz_no_mismatch" : null,
      });
      if (inserted) {
        summary.newFiles++;
        if (mismatch) summary.flaggedNew++;
      }
    } catch (error) {
      summary.failures.push({ clientId: client.id, fileName: pdf.name, error: String(error) });
      console.error("[napbu] 파일 가져오기 실패", client.id, pdf.id, error);
    }
  }
}

async function runPool<T>(items: T[], size: number, worker: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lanes = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await worker(item);
    }
  });
  await Promise.all(lanes);
}

/**
 * 드라이브에서 가져오기(4-2). 사무소마다 명단을 먼저 동기화한 뒤, 활성 거래처 폴더의
 * 처음 보는 PDF만 비공개 버킷에 저장하고 귀속월 파일이 있는 거래처마다 링크를 만든다.
 */
export async function importNapbu(period: string, dueDate: string): Promise<ImportSummary> {
  const summary: ImportSummary = { offices: [], newFiles: 0, flaggedNew: 0, failures: [], links: 0 };

  for (const office of await listOffices()) {
    try {
      const roster = await syncRoster(office);
      summary.offices.push({ officeId: office.id, officeName: office.name, roster: roster.status });
    } catch (error) {
      console.error("[napbu] 명단 동기화 실패", office.id, error);
      summary.offices.push({ officeId: office.id, officeName: office.name, roster: "error", error: String(error) });
    }

    const clients = (await listClients(office.id)).filter((c) => c.active && c.driveFolderId);
    await runPool(clients, 4, async (client) => {
      try {
        await importClientFolder(client, period, summary);
      } catch (error) {
        summary.failures.push({ clientId: client.id, fileName: "(폴더 목록)", error: String(error) });
        console.error("[napbu] 거래처 폴더 읽기 실패", client.id, error);
      }
    });
  }

  const clientIds = new Set((await listNapbuFilesForPeriod(period)).map((f) => f.clientId));
  const expiresAt = linkExpiry(dueDate);
  for (const clientId of clientIds) {
    await upsertLink({ clientId, period, dueDate, expiresAt });
    summary.links++;
  }

  return summary;
}
