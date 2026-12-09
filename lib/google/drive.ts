import { getDriveAccessToken } from "./auth";

// 드라이브 REST v3를 직접 부른다(googleapis 패키지는 너무 무겁다).
// 공유 드라이브로 옮겨도 동작하도록 supportsAllDrives를 항상 붙인다.

const API = "https://www.googleapis.com/drive/v3";
export const FOLDER_MIME = "application/vnd.google-apps.folder";
export const GOOGLE_SHEET_MIME = "application/vnd.google-apps.spreadsheet";
export const XLSX_FILE_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
};

async function driveFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getDriveAccessToken();
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`드라이브 API 실패 ${init.method ?? "GET"} ${path} (${response.status}): ${await response.text()}`);
  }
  return response;
}

function escapeQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/** 폴더 바로 아래의(휴지통 제외) 파일·폴더 목록. extraQuery로 mimeType 등을 더 거른다. */
export async function listChildren(folderId: string, extraQuery = ""): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      q: `'${escapeQuery(folderId)}' in parents and trashed = false${extraQuery ? ` and ${extraQuery}` : ""}`,
      fields: "nextPageToken, files(id, name, mimeType, modifiedTime, size)",
      pageSize: "1000",
      orderBy: "modifiedTime desc",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const data = (await (await driveFetch(`/files?${params}`)).json()) as {
      files: DriveFile[];
      nextPageToken?: string;
    };
    files.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);
  return files;
}

export async function createFolder(name: string, parentId: string): Promise<string> {
  const response = await driveFetch(`/files?supportsAllDrives=true&fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
  });
  const { id } = (await response.json()) as { id: string };
  return id;
}

/** 파일 내용을 내려받는다. 구글 시트는 xlsx로 내보낸다. */
export async function downloadFile(file: Pick<DriveFile, "id" | "mimeType">): Promise<Uint8Array> {
  const path =
    file.mimeType === GOOGLE_SHEET_MIME
      ? `/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(XLSX_FILE_MIME)}`
      : `/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
  const response = await driveFetch(path);
  return new Uint8Array(await response.arrayBuffer());
}

const ROSTER_MIMES = [
  XLSX_FILE_MIME,
  "application/vnd.ms-excel",
  "text/csv",
  "application/csv",
  GOOGLE_SHEET_MIME,
];

export function isRosterFile(file: DriveFile): boolean {
  return ROSTER_MIMES.includes(file.mimeType) || /\.(xlsx|xls|csv)$/i.test(file.name);
}

/** 거래처 명단 폴더에서 수정 시각이 가장 최근인 엑셀/CSV 하나. */
export async function latestRosterFile(rosterFolderId: string): Promise<DriveFile | null> {
  const files = await listChildren(rosterFolderId, `mimeType != '${FOLDER_MIME}'`);
  return files.filter(isRosterFile).sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime))[0] ?? null;
}

/** 거래처 폴더의 PDF 목록. */
export async function listPdfs(folderId: string): Promise<DriveFile[]> {
  const files = await listChildren(folderId, `mimeType != '${FOLDER_MIME}'`);
  return files.filter((f) => f.mimeType === "application/pdf" || /\.pdf$/i.test(f.name));
}
