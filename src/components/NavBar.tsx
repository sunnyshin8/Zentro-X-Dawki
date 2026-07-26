'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import { IconButton } from '@mui/material';

interface StoredUser {
  fullName: string;
  email: string;
  role: string;
}

const links = [
  { href: '/dawki/fever', label: 'Dawki' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/telehealth', label: 'Telehealth' },
  { href: '/clinician', label: 'Clinician' },
  { href: '/guardians', label: 'Guardians' },
  { href: '/about', label: 'About' },
];

async function readUser(): Promise<StoredUser | null> {
  try {
    const response = await fetch('/api/auth/session', { cache: 'no-store' });
    if (!response.ok) return null;
    const body = await response.json() as { user?: StoredUser };
    return body.user || null;
  } catch {
    return null;
  }
}

export default function NavBar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const visibleLinks = links.filter((link) =>
    link.href !== '/clinician' || (user && ['clinician', 'admin'].includes(user.role))
  );

  useEffect(() => {
    const updateUser = () => { void readUser().then(setUser); };
    const initialTimer = window.setTimeout(updateUser, 0);
    window.addEventListener('storage', updateUser);
    window.addEventListener('auth-changed', updateUser);
    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener('storage', updateUser);
      window.removeEventListener('auth-changed', updateUser);
    };
  }, []);

  const isActive = (href: string) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    window.dispatchEvent(new Event('auth-changed'));
    window.location.assign('/');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-xl">
      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Primary navigation">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Zentro home">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#0b6f73] text-base font-black text-white shadow-sm transition-transform group-hover:-translate-y-0.5">
            Z<span className="sr-only">entro</span>
          </span>
          <span className="text-[1.2rem] font-extrabold tracking-[-0.025em] text-[#16383e]">Zentro</span>
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {visibleLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                isActive(link.href)
                  ? 'bg-[#edf6f5] text-[#086b6c]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              <span className="max-w-40 truncate text-sm font-semibold text-slate-600">
                {user.fullName || user.email.split('@')[0]}
              </span>
              <button onClick={handleLogout} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950">
                Log out
              </button>
            </>
          ) : (
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Log in
            </Link>
          )}
          <Link href="/dawki/fever" className="rounded-xl bg-[#0b6f73] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#075e62] hover:shadow-md">
            Start Dawki
          </Link>
        </div>

        <IconButton
          className="lg:!hidden"
          onClick={() => setIsMobileMenuOpen((open) => !open)}
          aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMobileMenuOpen}
          sx={{ color: '#193d43' }}
        >
          {isMobileMenuOpen ? <CloseRoundedIcon /> : <MenuRoundedIcon />}
        </IconButton>
      </nav>

      <AnimatePresence initial={false}>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-100 bg-white lg:hidden"
          >
            <div className="mx-auto max-w-7xl space-y-1 px-4 py-4 sm:px-6">
              {visibleLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`block rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive(link.href) ? 'bg-[#edf6f5] text-[#086b6c]' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                {user ? (
                  <button onClick={handleLogout} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700">Log out</button>
                ) : (
                  <Link href="/login" onClick={() => setIsMobileMenuOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-bold text-slate-700">Log in</Link>
                )}
                <Link href="/dawki/fever" onClick={() => setIsMobileMenuOpen(false)} className="rounded-xl bg-[#0b6f73] px-4 py-2.5 text-center text-sm font-bold text-white">Start Dawki</Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
