import { redirect } from 'next/navigation';

export default function ClinicianSignupPage() {
  redirect('/signup?account=clinician');
}
