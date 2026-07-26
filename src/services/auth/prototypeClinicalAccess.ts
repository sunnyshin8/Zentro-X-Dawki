import 'server-only';

import type { AuthUser } from './authStore';

export function canAccessPrototypeClinicalData(user: Pick<AuthUser, 'email' | 'role'>) {
  const demoClinicianEmail = (process.env.DEMO_CLINICIAN_EMAIL || 'hemalrtntest@gmail.com').trim().toLowerCase();
  return user.email.toLowerCase() === demoClinicianEmail && ['clinician', 'admin'].includes(user.role);
}
