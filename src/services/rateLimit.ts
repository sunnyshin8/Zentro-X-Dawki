import 'server-only';

import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { redisClient, redisConfigured } from '@/services/infrastructure/redis';
import { safeLog } from '@/services/safeLogger';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function rateLimitKey(request: NextRequest, scope: string, identifier?: string) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const client = forwarded || request.headers.get('x-real-ip') || 'local';
  const identifierHash = identifier
    ? createHash('sha256').update(identifier.trim().toLowerCase()).digest('hex').slice(0, 20)
    : 'shared';
  return `${scope}:${client}:${identifierHash}`;
}

export async function enforceRateLimit(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs = 60_000,
  identifier?: string,
): Promise<NextResponse | null> {
  const key = rateLimitKey(request, scope, identifier);
  const now = Date.now();
  if (redisConfigured()) {
    try {
      const redis = await redisClient();
      const redisKey = `dawki:rate:${createHash('sha256').update(key).digest('hex')}`;
      const count = await redis.incr(redisKey);
      if (count === 1) await redis.pExpire(redisKey, windowMs);
      if (count <= limit) return null;
      const ttl = await redis.pTTL(redisKey);
      return limitedResponse(Math.max(1, Math.ceil((ttl > 0 ? ttl : windowMs) / 1000)));
    } catch (error) {
      safeLog('error', 'distributed_rate_limit_unavailable', { error_code: error instanceof Error ? error.name : 'unknown' });
      if (process.env.NODE_ENV === 'production') {
        return NextResponse.json({ error: 'Request protection is temporarily unavailable.' }, { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } });
      }
    }
  }
  const current = buckets.get(key);
  const bucket = !current || current.resetAt <= now
    ? { count: 0, resetAt: now + windowMs }
    : current;
  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count <= limit) return null;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return limitedResponse(retryAfter);
}

export async function clearRateLimit(request: NextRequest, scope: string, identifier?: string) {
  const key = rateLimitKey(request, scope, identifier);
  buckets.delete(key);
  if (!redisConfigured()) return;
  try {
    const redisKey = `dawki:rate:${createHash('sha256').update(key).digest('hex')}`;
    await (await redisClient()).del(redisKey);
  } catch (error) {
    safeLog('warn', 'distributed_rate_limit_clear_failed', {
      error_code: error instanceof Error ? error.name : 'unknown',
    });
  }
}

function limitedResponse(retryAfter: number) {
  return NextResponse.json(
    { error: 'Too many requests. Please wait before trying again.' },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfter),
        'Cache-Control': 'no-store',
      },
    },
  );
}
