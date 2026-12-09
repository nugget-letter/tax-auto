import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ColumnMap } from "@/lib/roster/columns";
import type { ClientFields } from "@/lib/roster/sync";

export const NAPBU_BUCKET = "napbu-files";

export type Office = {
  id: string;
  name: string;
  accountantName: string;
  phone: string;
  driveFolderId: string | null;
  rosterFolderId: string | null;
  columnMap: ColumnMap | null;
  lastRosterFileId: string | null;
  lastRosterFileName: string | null;
  lastRosterModifiedAt: string | null;
  lastRosterSyncedAt: string | null;
};

export type Client = {
  id: string;
  officeId: string;
  companyName: string;
  ceoName: string;
  phone: string;
  bizNo: string;
  driveFolderId: string | null;
  active: boolean;
};

export type NapbuFile = {
  id: string;
  clientId: string;
  period: string;
  driveFileId: string;
  blobKey: string;
  originalName: string;
  bizNoFound: string | null;
  flag: "biz_no_mismatch" | null;
  importedAt: string;
};

export type NapbuLink = {
  id: string;
  clientId: string;
  period: string;
  dueDate: string;
  token: string;
  expiresAt: string;
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const toOffice = (r: any): Office => ({
  id: r.id,
  name: r.name,
  accountantName: r.accountant_name,
  phone: r.phone,
  driveFolderId: r.drive_folder_id,
  rosterFolderId: r.roster_folder_id,
  columnMap: r.column_map,
  lastRosterFileId: r.last_roster_file_id,
  lastRosterFileName: r.last_roster_file_name,
  lastRosterModifiedAt: r.last_roster_modified_at,
  lastRosterSyncedAt: r.last_roster_synced_at,
});

const toClient = (r: any): Client => ({
  id: r.id,
  officeId: r.office_id,
  companyName: r.company_name,
  ceoName: r.ceo_name,
  phone: r.phone,
  bizNo: r.biz_no,
  driveFolderId: r.drive_folder_id,
  active: r.active,
});

const toFile = (r: any): NapbuFile => ({
  id: r.id,
  clientId: r.client_id,
  period: r.period,
  driveFileId: r.drive_file_id,
  blobKey: r.blob_key,
  originalName: r.original_name,
  bizNoFound: r.biz_no_found,
  flag: r.flag,
  importedAt: r.imported_at,
});

const toLink = (r: any): NapbuLink => ({
  id: r.id,
  clientId: r.client_id,
  period: r.period,
  dueDate: r.due_date,
  token: r.token,
  expiresAt: r.expires_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/* ── offices ── */

export async function listOffices(): Promise<Office[]> {
  const { data, error } = await getSupabaseServerClient().from("offices").select("*").order("created_at");
  if (error) throw error;
  return data.map(toOffice);
}

export async function getOffice(id: string): Promise<Office | null> {
  const { data, error } = await getSupabaseServerClient().from("offices").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toOffice(data) : null;
}

export async function insertOffice(input: {
  name: string;
  accountantName: string;
  phone: string;
  driveFolderId: string;
  rosterFolderId: string;
}): Promise<Office> {
  const { data, error } = await getSupabaseServerClient()
    .from("offices")
    .insert({
      name: input.name,
      accountant_name: input.accountantName,
      phone: input.phone,
      drive_folder_id: input.driveFolderId,
      roster_folder_id: input.rosterFolderId,
    })
    .select("*")
    .single();
  if (error) throw error;
  return toOffice(data);
}

export async function updateOffice(
  id: string,
  patch: Partial<{
    name: string;
    accountantName: string;
    phone: string;
    columnMap: ColumnMap;
    lastRosterFileId: string;
    lastRosterFileName: string;
    lastRosterModifiedAt: string;
    lastRosterSyncedAt: string;
  }>
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.accountantName !== undefined) row.accountant_name = patch.accountantName;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.columnMap !== undefined) row.column_map = patch.columnMap;
  if (patch.lastRosterFileId !== undefined) row.last_roster_file_id = patch.lastRosterFileId;
  if (patch.lastRosterFileName !== undefined) row.last_roster_file_name = patch.lastRosterFileName;
  if (patch.lastRosterModifiedAt !== undefined) row.last_roster_modified_at = patch.lastRosterModifiedAt;
  if (patch.lastRosterSyncedAt !== undefined) row.last_roster_synced_at = patch.lastRosterSyncedAt;
  const { error } = await getSupabaseServerClient().from("offices").update(row).eq("id", id);
  if (error) throw error;
}

/* ── clients ── */

export async function listClients(officeId?: string): Promise<Client[]> {
  let query = getSupabaseServerClient().from("clients").select("*").order("company_name");
  if (officeId) query = query.eq("office_id", officeId);
  const { data, error } = await query;
  if (error) throw error;
  return data.map(toClient);
}

export async function insertClient(officeId: string, fields: ClientFields, driveFolderId: string | null): Promise<void> {
  const { error } = await getSupabaseServerClient().from("clients").insert({
    office_id: officeId,
    company_name: fields.companyName,
    ceo_name: fields.ceoName,
    phone: fields.phone,
    biz_no: fields.bizNo,
    drive_folder_id: driveFolderId,
    active: true,
  });
  if (error) throw error;
}

export async function updateClient(
  id: string,
  patch: Partial<{ fields: ClientFields; active: boolean; driveFolderId: string }>
): Promise<void> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.fields) {
    row.company_name = patch.fields.companyName;
    row.ceo_name = patch.fields.ceoName;
    row.phone = patch.fields.phone;
  }
  if (patch.active !== undefined) row.active = patch.active;
  if (patch.driveFolderId !== undefined) row.drive_folder_id = patch.driveFolderId;
  const { error } = await getSupabaseServerClient().from("clients").update(row).eq("id", id);
  if (error) throw error;
}

export async function deactivateClients(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await getSupabaseServerClient()
    .from("clients")
    .update({ active: false, updated_at: new Date().toISOString() })
    .in("id", ids);
  if (error) throw error;
}

/* ── napbu files ── */

export async function knownDriveFileIds(driveFileIds: string[]): Promise<Set<string>> {
  if (driveFileIds.length === 0) return new Set();
  const { data, error } = await getSupabaseServerClient()
    .from("napbu_files")
    .select("drive_file_id")
    .in("drive_file_id", driveFileIds);
  if (error) throw error;
  return new Set(data.map((r) => r.drive_file_id as string));
}

/** drive_file_id가 UNIQUE라 동시에 두 번 가져와도 한 번만 들어간다. 이미 있으면 false. */
export async function insertNapbuFile(input: Omit<NapbuFile, "id" | "importedAt">): Promise<boolean> {
  const { error } = await getSupabaseServerClient().from("napbu_files").insert({
    client_id: input.clientId,
    period: input.period,
    drive_file_id: input.driveFileId,
    blob_key: input.blobKey,
    original_name: input.originalName,
    biz_no_found: input.bizNoFound,
    flag: input.flag,
  });
  if (error) {
    if (error.code === "23505") return false;
    throw error;
  }
  return true;
}

export async function listNapbuFilesForPeriod(period: string): Promise<NapbuFile[]> {
  const { data, error } = await getSupabaseServerClient()
    .from("napbu_files")
    .select("*")
    .eq("period", period)
    .order("imported_at");
  if (error) throw error;
  return data.map(toFile);
}

export async function listClientFilesForPeriod(clientId: string, period: string): Promise<NapbuFile[]> {
  const { data, error } = await getSupabaseServerClient()
    .from("napbu_files")
    .select("*")
    .eq("client_id", clientId)
    .eq("period", period)
    .order("imported_at");
  if (error) throw error;
  return data.map(toFile);
}

export async function uploadNapbuPdf(key: string, bytes: Uint8Array): Promise<void> {
  const { error } = await getSupabaseServerClient()
    .storage.from(NAPBU_BUCKET)
    .upload(key, bytes, { contentType: "application/pdf", upsert: true });
  if (error) throw error;
}

export async function signedNapbuUrl(key: string, seconds = 120): Promise<string> {
  const { data, error } = await getSupabaseServerClient().storage.from(NAPBU_BUCKET).createSignedUrl(key, seconds);
  if (error) throw error;
  return data.signedUrl;
}

/* ── napbu links ── */

export async function listLinksForPeriod(period: string): Promise<NapbuLink[]> {
  const { data, error } = await getSupabaseServerClient().from("napbu_links").select("*").eq("period", period);
  if (error) throw error;
  return data.map(toLink);
}

export async function getLinkByToken(token: string): Promise<NapbuLink | null> {
  const { data, error } = await getSupabaseServerClient()
    .from("napbu_links")
    .select("*")
    .eq("token", token)
    .maybeSingle();
  if (error) throw error;
  return data ? toLink(data) : null;
}

export async function getClient(id: string): Promise<Client | null> {
  const { data, error } = await getSupabaseServerClient().from("clients").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toClient(data) : null;
}

/**
 * 거래처·귀속월마다 링크 하나. 이미 있으면 토큰은 그대로 두고 납부기한·만료일만 맞춘다
 * (이미 보낸 알림톡의 링크가 깨지지 않게).
 */
export async function upsertLink(input: { clientId: string; period: string; dueDate: string; expiresAt: string }): Promise<void> {
  const supabase = getSupabaseServerClient();
  const { data: existing, error: readError } = await supabase
    .from("napbu_links")
    .select("id")
    .eq("client_id", input.clientId)
    .eq("period", input.period)
    .maybeSingle();
  if (readError) throw readError;

  if (existing) {
    const { error } = await supabase
      .from("napbu_links")
      .update({ due_date: input.dueDate, expires_at: input.expiresAt })
      .eq("id", existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("napbu_links").insert({
    client_id: input.clientId,
    period: input.period,
    due_date: input.dueDate,
    expires_at: input.expiresAt,
    token: newToken(),
  });
  // 동시에 두 번 눌러 UNIQUE(client_id, period)에 걸리면 먼저 만든 것을 쓴다.
  if (error && error.code !== "23505") throw error;
}

/** 32바이트 랜덤, URL-safe base64 (43자). */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
