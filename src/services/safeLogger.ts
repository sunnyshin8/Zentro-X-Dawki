import 'server-only';

type SafeScalar = string | number | boolean | null | undefined;
type SafeContext = Record<string, SafeScalar>;

const SENSITIVE_KEY = /name|email|phone|address|symptom|note|message|body|patient(?!_id)|medication|diagnosis/i;

function sanitize(context: SafeContext): Record<string, string | number | boolean | null> {
  return Object.fromEntries(
    Object.entries(context).map(([key, value]) => [
      key,
      SENSITIVE_KEY.test(key) ? '[REDACTED]' : value ?? null,
    ]),
  );
}

export function errorCode(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') return 'timeout';
  if (error instanceof Error) return error.name.toLowerCase().replaceAll(/[^a-z0-9_-]/g, '_');
  return 'unknown_error';
}

export function safeLog(
  level: 'info' | 'warn' | 'error',
  event: string,
  context: SafeContext = {},
) {
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...sanitize(context),
  });
  if (level === 'error') console.error(payload);
  else if (level === 'warn') console.warn(payload);
  else console.info(payload);
}

