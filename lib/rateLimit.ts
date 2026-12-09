// 거래처 링크(/p/[token]) 조회 속도 제한. Redis 없이 서버 인스턴스 메모리로만 센다 —
// 인스턴스가 여럿이면 느슨해지지만, 토큰이 32바이트 랜덤이라 추측 공격은 어차피 성립하지 않고
// 이 제한은 무작위 대입을 귀찮게 만드는 정도면 충분하다.

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  if (buckets.size > 10_000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count++;
  return bucket.count <= limit;
}

export function clientIp(headers: Headers): string {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
