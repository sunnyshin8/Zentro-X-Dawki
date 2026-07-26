import 'server-only';

import { createClient, type RedisClientType } from 'redis';

const globalRedis = globalThis as typeof globalThis & { dawkiRedis?: RedisClientType };

export function redisConfigured() {
  return Boolean(process.env.REDIS_URL);
}

export async function redisClient() {
  if (!process.env.REDIS_URL) throw new Error('Redis is not configured.');
  const requireTransportEncryption = process.env.NODE_ENV === 'production'
    && process.env.ZENTRO_LOCAL_CONTAINER_VALIDATION !== 'true';
  if (requireTransportEncryption && !process.env.REDIS_URL.startsWith('rediss://')) {
    throw new Error('Production Redis must use TLS (rediss://).');
  }
  if (!globalRedis.dawkiRedis) {
    globalRedis.dawkiRedis = createClient({ url: process.env.REDIS_URL });
    globalRedis.dawkiRedis.on('error', () => undefined);
  }
  if (!globalRedis.dawkiRedis.isOpen) await globalRedis.dawkiRedis.connect();
  return globalRedis.dawkiRedis;
}

export async function redisReady() {
  if (!redisConfigured()) return false;
  return (await (await redisClient()).ping()) === 'PONG';
}
