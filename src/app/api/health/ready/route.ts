import { NextResponse } from 'next/server';
import { postgresConfigured, postgresReady } from '@/services/infrastructure/postgres';
import { redisConfigured, redisReady } from '@/services/infrastructure/redis';
import { pilotPolicyStatus } from '@/services/pilot/pilotPolicy';
import { managedSecretsReady, secretValue } from '@/services/infrastructure/secrets';

async function downstream(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000), cache: 'no-store' });
    return response.ok;
  } catch { return false; }
}

export async function GET() {
  const postgres = postgresConfigured() ? await postgresReady().catch(() => false) : false;
  const redis = redisConfigured() ? await redisReady().catch(() => false) : false;
  const [java, dawki, ml] = await Promise.all([
    downstream(`${process.env.JAVA_SERVICE_URL || 'http://localhost:8081'}/actuator/health`),
    downstream(`${process.env.DAWKI_SERVICE_URL || 'http://localhost:8082'}/health`),
    downstream(`${process.env.DAWKI_ML_URL || 'http://localhost:8083'}/health`),
  ]);
  const secrets = Boolean(
    secretValue('AUTH_SESSION_SECRET')
    && Buffer.byteLength(secretValue('AUTH_SESSION_SECRET') || '', 'utf8') >= 32
    && process.env.EMAIL_USER
    && secretValue('EMAIL_PASSWORD'),
  );
  const production = process.env.NODE_ENV === 'production'
    && process.env.ZENTRO_LOCAL_CONTAINER_VALIDATION !== 'true';
  const secretManagement = managedSecretsReady();
  const serviceUrls = [process.env.JAVA_SERVICE_URL, process.env.DAWKI_SERVICE_URL, process.env.DAWKI_ML_URL, process.env.BACKEND_URL]
    .filter((value): value is string => Boolean(value));
  const transportSecurity = !production || (
    process.env.TLS_ENFORCED === 'true'
    && serviceUrls.every((value) => value.startsWith('https://'))
    && Boolean(process.env.REDIS_URL?.startsWith('rediss://'))
    && process.env.POSTGRES_SSL === 'true'
  );
  const atRestEncryption = !production || process.env.DATA_AT_REST_ENCRYPTION_CONFIRMED === 'true';
  const managedSecrets = !production || (secretManagement.providerReady && secretManagement.confirmed && secretManagement.publicSecretAbsent);
  const pilot = pilotPolicyStatus();
  const deploymentGate = !pilot.paused && (pilot.mode !== 'patient' || pilot.patientActivationReady);
  const ready = (production ? postgres && redis && java && dawki && ml && secrets && transportSecurity && atRestEncryption && managedSecrets : java && dawki && ml)
    && deploymentGate;
  return NextResponse.json({
    status: ready ? 'ready' : 'not_ready',
    checks: {
      postgres: postgres ? 'ready' : postgresConfigured() ? 'unavailable' : 'not_configured',
      redis: redis ? 'ready' : redisConfigured() ? 'unavailable' : 'not_configured',
      java: java ? 'ready' : 'unavailable',
      dawki: dawki ? 'ready' : 'unavailable',
      ml: ml ? 'ready_shadow' : 'unavailable',
      productionSecrets: secrets ? 'configured' : 'incomplete',
      managedSecrets: managedSecrets ? 'ready' : 'blocked',
      publicSecretExposure: secretManagement.publicSecretAbsent ? 'clear' : 'blocked',
      transportEncryption: transportSecurity ? 'ready' : 'blocked',
      atRestEncryption: atRestEncryption ? 'confirmed' : 'blocked',
      deploymentGate: deploymentGate ? 'ready' : 'blocked',
    },
    pilot,
  }, { status: ready ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}

export const runtime = 'nodejs';
