import Link from 'next/link';

interface MedicalDisclaimerProps {
  className?: string;
}

export default function MedicalDisclaimer({ className = '' }: MedicalDisclaimerProps) {
  return (
    <p className={`text-[11px] leading-4 text-gray-500 ${className}`}>
      Dawki provides general health information and care navigation only. It does not diagnose,
      prescribe, or replace a qualified clinician. In an emergency, contact local emergency services.{' '}
      <Link href="/terms" className="underline hover:text-blue-600">
        Terms
      </Link>
    </p>
  );
}

