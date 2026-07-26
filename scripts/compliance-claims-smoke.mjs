import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const roots = ['README.md', 'src/app', 'docs'];
const forbidden = [
  /\bHIPAA[ -]compliant\b/i,
  /\bHIPAA[ -]certified\b/i,
  /\bHIPAA[ -]ready\b/i,
  /\bfully compliant\b/i,
  /\bguaranteed compliance\b/i,
];
const allowedPolicy = new Set([
  'docs/compliance/VERIFIED_CLAIMS_POLICY.md',
  'docs/compliance/HIPAA_APPLICABILITY_AND_BA_ASSESSMENT.md',
]);

async function filesAt(target) {
  const stat = await import('node:fs/promises').then(({ stat }) => stat(target));
  if (stat.isFile()) return [target];
  const entries = await readdir(target, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => filesAt(path.join(target, entry.name))));
  return nested.flat();
}

const violations = [];
for (const root of roots) {
  for (const file of await filesAt(root)) {
    const normalized = file.replaceAll(path.sep, '/');
    if (allowedPolicy.has(normalized) || !/\.(?:md|ts|tsx|js|jsx)$/.test(file)) continue;
    const content = await readFile(file, 'utf8');
    for (const pattern of forbidden) if (pattern.test(content)) violations.push(`${normalized}: ${pattern}`);
  }
}
if (violations.length) throw new Error(`Unverified compliance claims found:\n${violations.join('\n')}`);
console.log('Compliance claim scope checks passed.');
