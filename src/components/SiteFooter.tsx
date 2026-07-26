import Link from 'next/link';
import MedicalDisclaimer from './MedicalDisclaimer';

const footerLinks = [
  { href: '/dawki/fever', label: 'Dawki intake' },
  { href: '/telehealth', label: 'Telehealth' },
  { href: '/clinician', label: 'Clinician portal' },
  { href: '/contact', label: 'Contact' },
  { href: '/terms', label: 'Terms & safety' },
  { href: '/privacy-policy', label: 'Privacy notice' },
  { href: '/privacy', label: 'Privacy controls' },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-7 md:flex-row md:items-start">
          <div className="max-w-md">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0b6f73] text-sm font-black text-white">Z</span>
              <span className="text-lg font-extrabold tracking-tight text-[#16383e]">Zentro</span>
            </Link>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Connected health workflows for safer navigation, operational visibility, and human-reviewed care.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-3" aria-label="Footer navigation">
            {footerLinks.map((link) => (
              <Link key={link.href} href={link.href} className="text-sm font-semibold text-slate-600 transition-colors hover:text-[#0b6f73]">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-col justify-between gap-3 pt-5 md:flex-row md:items-end">
          <MedicalDisclaimer className="max-w-3xl text-left" />
          <p className="shrink-0 text-xs text-slate-400">© {new Date().getFullYear()} Zentro</p>
        </div>
      </div>
    </footer>
  );
}
