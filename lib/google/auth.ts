import { getVercelOidcToken } from "@vercel/oidc";

// 구글 서비스 계정 키(JSON) 없이 드라이브에 접근한다.
// nugget.im 조직 정책이 서비스 계정 키 생성을 막고 있어서, Vercel이 요청마다 발급하는
// OIDC 토큰을 구글 워크로드 아이덴티티 제휴(STS)로 바꾼 뒤 서비스 계정(tax-auto-drive)을 가장한다.
//   Vercel OIDC 토큰 ─(STS 교환)→ 연합 토큰 ─(generateAccessToken)→ 서비스 계정 액세스 토큰
// 구글 쪽 설정: 프로젝트 tax-auto-517217 / 풀 vercel / 공급업체 vercel
//   (발급자 https://oidc.vercel.com/nugget3, 대상 https://vercel.com/nugget3,
//    조건 assertion.sub.startsWith("owner:nugget3:project:tax-auto:")).
// 환경 변수는 모두 비밀값이 아니다.

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

type CachedToken = { token: string; expiresAt: number };
let cached: CachedToken | null = null;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} 환경 변수가 필요합니다.`);
  return value;
}

export async function getDriveAccessToken(): Promise<string> {
  if (cached && cached.expiresAt - 60_000 > Date.now()) return cached.token;

  // 로컬 개발: 구글 OAuth Playground 등에서 받은 액세스 토큰을 직접 넣어 시험할 수 있다.
  if (process.env.GOOGLE_DRIVE_ACCESS_TOKEN) return process.env.GOOGLE_DRIVE_ACCESS_TOKEN;

  const projectNumber = requireEnv("GCP_PROJECT_NUMBER");
  const poolId = requireEnv("GCP_WORKLOAD_IDENTITY_POOL_ID");
  const providerId = requireEnv("GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID");
  const serviceAccount = requireEnv("GCP_SERVICE_ACCOUNT_EMAIL");

  const subjectToken = await getVercelOidcToken();

  const stsResponse = await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      audience: `//iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/${poolId}/providers/${providerId}`,
      scope: "https://www.googleapis.com/auth/cloud-platform",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectToken,
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
    }),
  });
  if (!stsResponse.ok) {
    throw new Error(`구글 STS 토큰 교환 실패 (${stsResponse.status}): ${await stsResponse.text()}`);
  }
  const { access_token: federatedToken } = (await stsResponse.json()) as { access_token: string };

  const saResponse = await fetch(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(serviceAccount)}:generateAccessToken`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${federatedToken}` },
      body: JSON.stringify({ scope: [DRIVE_SCOPE], lifetime: "3600s" }),
    }
  );
  if (!saResponse.ok) {
    throw new Error(`서비스 계정 토큰 발급 실패 (${saResponse.status}): ${await saResponse.text()}`);
  }
  const { accessToken, expireTime } = (await saResponse.json()) as { accessToken: string; expireTime: string };

  cached = { token: accessToken, expiresAt: Date.parse(expireTime) };
  return accessToken;
}
