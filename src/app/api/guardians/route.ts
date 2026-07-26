import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { currentUser } from '@/services/auth/currentUser';
import { changeCareDelegation, createCareDelegation, delegationPermissions, listCareDelegations } from '@/services/delegation/delegationStore';
import { enforceRateLimit } from '@/services/rateLimit';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';

const createSchema = z.object({
  invitedEmail: z.email().max(254), relationship: z.string().trim().min(2).max(80),
  permissions: z.array(z.enum(delegationPermissions)).min(1).max(delegationPermissions.length),
}).strict();
const actionSchema = z.object({ id: z.uuid(), action: z.enum(['accept', 'decline', 'revoke']) }).strict();

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const records = await listCareDelegations(user.tenantId, user.id, user.email);
  return NextResponse.json({ records, currentUserId: user.id }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'guardian-create', 10);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid email, relationship, and at least one permission.' }, { status: 400 });
  try {
    const record = await createCareDelegation({ tenantId: user.tenantId, ownerUserId: user.id, ownerEmail: user.email, ...parsed.data });
    await recordOperationalEventSafe({ type: 'audit.recorded', tenantId: user.tenantId, service: 'care-delegation',
      workflow: 'guardian_invitation', outcome: 'succeeded', correlationId: crypto.randomUUID(), subjectRef: `delegation:${record.id}`,
      metadata: { action: 'created', permission_count: record.permissions.length } });
    return NextResponse.json({ record }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'failed';
    const messages: Record<string, string> = { self_delegation: 'You cannot delegate access to yourself.', delegation_limit: 'Maximum three active or pending delegates.', delegation_exists: 'This person already has an invitation.' };
    return NextResponse.json({ error: messages[code] || 'Delegation could not be created.' }, { status: code === 'failed' ? 500 : 409 });
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'guardian-action', 20);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid delegation action.' }, { status: 400 });
  try {
    const record = await changeCareDelegation({ tenantId: user.tenantId, actorUserId: user.id, actorEmail: user.email, ...parsed.data });
    await recordOperationalEventSafe({ type: 'audit.recorded', tenantId: user.tenantId, service: 'care-delegation',
      workflow: 'guardian_invitation', outcome: 'succeeded', correlationId: crypto.randomUUID(), subjectRef: `delegation:${record.id}`,
      metadata: { action: parsed.data.action, permission_count: record.permissions.length } });
    return NextResponse.json({ record }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'failed';
    return NextResponse.json({ error: code === 'not_found' ? 'Delegation not found.' : 'You cannot perform this action.' }, { status: code === 'not_found' ? 404 : 403 });
  }
}
