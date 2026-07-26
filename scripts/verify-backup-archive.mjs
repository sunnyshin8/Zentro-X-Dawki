import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';

const backupFile = process.env.BACKUP_FILE;
if (!backupFile) throw new Error('BACKUP_FILE is required.');
const manifest = JSON.parse(await readFile(`${backupFile}.manifest.json`, 'utf8'));
const actual = createHash('sha256').update(await readFile(backupFile)).digest();
const expected = Buffer.from(manifest.sha256, 'hex');
if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('Backup checksum mismatch.');
await new Promise((resolve, reject) => {
  const child = spawn('pg_restore', ['--list', backupFile], { stdio: ['ignore', 'ignore', 'inherit'] });
  child.on('error', reject);
  child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`pg_restore archive validation exited ${code}`)));
});
console.log('Backup checksum and PostgreSQL archive structure are valid. A disposable-database restore exercise is still required.');
