import 'server-only';

import { readFileSync } from 'node:fs';

const cache = new Map<string, string | undefined>();

/**
 * Resolves a server secret from NAME_FILE first, then NAME. Mounted files let
 * Kubernetes, Podman secrets, and cloud secret-store CSI drivers avoid putting
 * secret values in application configuration. Never use this for NEXT_PUBLIC_*.
 */
export function secretValue(name: string) {
  if (name.startsWith('NEXT_PUBLIC_')) throw new Error('Public environment variables cannot hold secrets.');
  if (cache.has(name)) return cache.get(name);
  const file = process.env[`${name}_FILE`]?.trim();
  let value: string | undefined;
  if (file) {
    const resolved = readFileSync(file, 'utf8').trim();
    if (!resolved || Buffer.byteLength(resolved, 'utf8') > 16_384) {
      throw new Error(`${name}_FILE does not contain a valid secret.`);
    }
    value = resolved;
  } else {
    value = process.env[name]?.trim() || undefined;
  }
  if (value !== undefined) cache.set(name, value);
  return value;
}

export function managedSecretsReady() {
  const provider = process.env.SECRET_PROVIDER;
  const providerReady = provider === 'managed_environment' || provider === 'mounted_files';
  return {
    provider: provider || 'development_environment',
    providerReady,
    confirmed: process.env.MANAGED_SECRETS_CONFIRMED === 'true',
    publicSecretAbsent: !process.env.NEXT_PUBLIC_GEMINI_API_KEY,
  };
}
