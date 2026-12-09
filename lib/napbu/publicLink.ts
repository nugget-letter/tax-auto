import { getClient, getLinkByToken, getOffice, listClientFilesForPeriod, type Client, type NapbuFile, type NapbuLink, type Office } from "./repository";

export type PublicLinkState =
  | { kind: "not_found" }
  | { kind: "expired"; office: Office | null }
  | { kind: "ok"; link: NapbuLink; client: Client; office: Office; files: NapbuFile[] };

// 토큰 형식(43자 URL-safe base64)부터 거른다 — 엉뚱한 문자열로 DB를 두드리지 않게.
const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;

export async function resolvePublicLink(token: string): Promise<PublicLinkState> {
  if (!TOKEN_RE.test(token)) return { kind: "not_found" };
  const link = await getLinkByToken(token);
  if (!link) return { kind: "not_found" };
  const client = await getClient(link.clientId);
  if (!client) return { kind: "not_found" };
  const office = await getOffice(client.officeId);
  if (!office) return { kind: "not_found" };
  if (Date.parse(link.expiresAt) <= Date.now()) return { kind: "expired", office };
  const files = await listClientFilesForPeriod(client.id, link.period);
  return { kind: "ok", link, client, office, files };
}
