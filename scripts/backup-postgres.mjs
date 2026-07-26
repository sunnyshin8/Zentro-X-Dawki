import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';

const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const directory = process.env.BACKUP_DIRECTORY;
if (!databaseUrl || !directory) throw new Error('DATABASE_URL and BACKUP_DIRECTORY are required.');
if (process.env.BACKUP_STORAGE_ENCRYPTED !== 'true') throw new Error('Refusing backup without BACKUP_STORAGE_ENCRYPTED=true evidence.');
process.umask(0o077);
const parsedUrl = new URL(databaseUrl);
if (!['postgres:', 'postgresql:'].includes(parsedUrl.protocol)) throw new Error('DATABASE_URL must use PostgreSQL.');
await mkdir(directory, { recursive: true, mode: 0o700 });
const timestamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const backupFile = path.resolve(directory, `dawki-${timestamp}.dump`);

await new Promise((resolve, reject) => {
  const child = spawn('pg_dump', [
    '--format=custom', '--no-owner', '--no-privileges', `--file=${backupFile}`,
    `--host=${parsedUrl.hostname}`, `--port=${parsedUrl.port || '5432'}`,
    `--username=${decodeURIComponent(parsedUrl.username)}`, `--dbname=${decodeURIComponent(parsedUrl.pathname.slice(1))}`,
  ], {
    stdio: 'inherit',
    env: { ...process.env, PGPASSWORD: decodeURIComponent(parsedUrl.password), PGSSLMODE: parsedUrl.searchParams.get('sslmode') || process.env.PGSSLMODE || 'prefer' },
  });
  child.on('error', reject);
  child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`pg_dump exited ${code}`)));
});
const digest = createHash('sha256').update(await readFile(backupFile)).digest('hex');
const manifest = { version: 1, createdAt: new Date().toISOString(), file: path.basename(backupFile), sha256: digest, format: 'postgres-custom', encryptedStorageRequired: true };
await writeFile(`${backupFile}.manifest.json`, JSON.stringify(manifest, null, 2), { mode: 0o600 });
console.log(`Backup created: ${backupFile}`);
console.log(`SHA-256: ${digest}`);
