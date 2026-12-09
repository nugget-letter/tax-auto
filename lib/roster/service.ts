import { createFolder, downloadFile, latestRosterFile, type DriveFile } from "@/lib/google/drive";
import { readFirstSheet } from "@/lib/excel/workbook";
import { clientFolderName } from "@/lib/napbu/format";
import {
  deactivateClients,
  insertClient,
  listClients,
  updateClient,
  updateOffice,
  type Office,
} from "@/lib/napbu/repository";
import {
  extractRosterRows,
  findHeaderRow,
  guessColumnMap,
  isCompleteColumnMap,
  type ColumnMap,
} from "./columns";
import { planRosterSync, type RosterError } from "./sync";

export type RosterFileInfo = { id: string; name: string; modifiedTime: string };

export type RosterSyncResult =
  | { status: "no_file" }
  | { status: "unchanged"; file: RosterFileInfo }
  | {
      status: "needs_mapping";
      file: RosterFileInfo;
      headers: string[];
      guess: Partial<ColumnMap>;
      /** 저장된 매핑의 머리글을 새 파일에서 못 찾았을 때 true */
      mappingBroken: boolean;
    }
  | {
      status: "synced";
      file: RosterFileInfo;
      counts: { added: number; changed: number; deactivated: number; errors: number };
      errors: RosterError[];
      deactivationBlocked: boolean;
      folderFailures: number;
    };

const fileInfo = (f: DriveFile): RosterFileInfo => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime });

/** 거래처 명단 폴더에 아직 반영하지 않은 새 파일이 있는가. 드라이브를 못 읽으면 null. */
export async function rosterNeedsRefresh(office: Office): Promise<{ needsRefresh: boolean; latest: RosterFileInfo | null } | null> {
  if (!office.rosterFolderId) return null;
  try {
    const latest = await latestRosterFile(office.rosterFolderId);
    if (!latest) return { needsRefresh: false, latest: null };
    const same =
      latest.id === office.lastRosterFileId &&
      office.lastRosterModifiedAt !== null &&
      Date.parse(latest.modifiedTime) === Date.parse(office.lastRosterModifiedAt);
    return { needsRefresh: !same, latest: fileInfo(latest) };
  } catch (error) {
    console.error("[roster] 명단 폴더 확인 실패", office.id, error);
    return null;
  }
}

/**
 * 거래처 명단 동기화(4-1). 명단 폴더에서 수정 시각이 가장 최근인 파일 하나만 읽는다.
 * - 지난번과 같은 파일이면 건너뛴다(force면 다시 읽는다)
 * - 사무소 첫 회(또는 저장된 머리글이 사라진 파일)는 매핑 확인이 필요하다고 돌려준다
 * - columnMap을 넘기면 사무소에 저장하고 그 매핑으로 반영한다
 */
export async function syncRoster(
  office: Office,
  options: { columnMap?: ColumnMap; force?: boolean } = {}
): Promise<RosterSyncResult> {
  if (!office.rosterFolderId || !office.driveFolderId) return { status: "no_file" };

  const latest = await latestRosterFile(office.rosterFolderId);
  if (!latest) {
    await ensureClientFolders(office);
    return { status: "no_file" };
  }

  const unchanged =
    latest.id === office.lastRosterFileId &&
    office.lastRosterModifiedAt !== null &&
    Date.parse(latest.modifiedTime) === Date.parse(office.lastRosterModifiedAt);
  if (unchanged && !options.force && !options.columnMap) {
    await ensureClientFolders(office);
    return { status: "unchanged", file: fileInfo(latest) };
  }

  const rows = readFirstSheet(await downloadFile(latest), latest.name);
  const map = options.columnMap ?? office.columnMap;

  const headerRow = isCompleteColumnMap(map) ? findHeaderRow(rows, map) : -1;
  if (!isCompleteColumnMap(map) || headerRow < 0) {
    const guessRow = findHeaderRow(rows);
    const headers = (rows[guessRow >= 0 ? guessRow : 0] ?? []).filter((h) => h !== "");
    return {
      status: "needs_mapping",
      file: fileInfo(latest),
      headers,
      guess: guessColumnMap(headers),
      mappingBroken: isCompleteColumnMap(map),
    };
  }

  const existing = await listClients(office.id);
  const plan = planRosterSync(existing, extractRosterRows(rows, headerRow, map));

  let folderFailures = 0;
  for (const fields of plan.inserts) {
    let folderId: string | null = null;
    try {
      folderId = await createFolder(clientFolderName(fields.companyName, fields.bizNo), office.driveFolderId);
    } catch (error) {
      // 폴더는 다음 동기화 때 다시 만든다(ensureClientFolders). 거래처 추가는 막지 않는다.
      console.error("[roster] 거래처 폴더 생성 실패", fields.bizNo, error);
      folderFailures++;
    }
    await insertClient(office.id, fields, folderId);
  }
  for (const update of plan.updates) {
    await updateClient(update.id, { fields: update.fields, ...(update.reactivate ? { active: true } : {}) });
  }
  await deactivateClients(plan.deactivations);
  folderFailures += await ensureClientFolders(office);

  await updateOffice(office.id, {
    ...(options.columnMap ? { columnMap: options.columnMap } : {}),
    lastRosterFileId: latest.id,
    lastRosterFileName: latest.name,
    lastRosterModifiedAt: latest.modifiedTime,
    lastRosterSyncedAt: new Date().toISOString(),
  });

  return {
    status: "synced",
    file: fileInfo(latest),
    counts: plan.counts,
    errors: plan.errors,
    deactivationBlocked: plan.deactivationBlocked,
    folderFailures,
  };
}

/** 폴더가 없는 활성 거래처(지난번 생성 실패 등)의 폴더를 만든다. 실패 수를 돌려준다. */
async function ensureClientFolders(office: Office): Promise<number> {
  if (!office.driveFolderId) return 0;
  const missing = (await listClients(office.id)).filter((c) => c.active && !c.driveFolderId);
  let failures = 0;
  for (const client of missing) {
    try {
      const id = await createFolder(clientFolderName(client.companyName, client.bizNo), office.driveFolderId);
      await updateClient(client.id, { driveFolderId: id });
    } catch (error) {
      console.error("[roster] 거래처 폴더 재생성 실패", client.id, error);
      failures++;
    }
  }
  return failures;
}
