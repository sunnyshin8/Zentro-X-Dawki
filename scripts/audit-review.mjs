import { createHmac, timingSafeEqual } from 'node:crypto';

const url = `${(process.env.JAVA_SERVICE_URL || 'http://localhost:8081').replace(/\/$/, '')}/api/audit/export`;
const accessKey = process.env.AUDIT_EXPORT_ACCESS_KEY;
const signingKey = process.env.AUDIT_EXPORT_SIGNING_KEY;
if (!accessKey || !signingKey) throw new Error('Audit export access and signing keys are required.');
const response = await fetch(url, { headers: { 'X-Audit-Export-Key': accessKey } });
if (!response.ok) throw new Error(`Audit export failed with ${response.status}.`);
const body = await response.json();
if (!body.chainValid) throw new Error('Audit hash chain is invalid.');
const expected = createHmac('sha256', signingKey).update(body.signedPayload).digest();
const supplied = Buffer.from(body.signature, 'hex');
if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) throw new Error('Audit export signature is invalid.');
const payload = JSON.parse(body.signedPayload);
const failures = payload.events.filter((event) => event.outcome === 'failed' || event.eventType === 'audit.failed');
console.log(JSON.stringify({ generatedAt: payload.generatedAt, chainValid: true, eventCount: payload.events.length, failureCount: failures.length }));
if (failures.length) process.exitCode = 2;
