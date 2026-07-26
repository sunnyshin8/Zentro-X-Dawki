import type { Metadata } from "next";
import NavBar from '@/components/NavBar';
import ChatWidget from '@/components/ChatWidget';
import SiteFooter from '@/components/SiteFooter';
import ThemeRegistry from './ThemeRegistry';
import "./globals.css";

export const metadata: Metadata = {
  title: "Zentro | Dawki Health Workflow Intelligence",
  description: "Structured health navigation, clinician escalation, scheduling, and operational safety through Dawki.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <ThemeRegistry>
          <NavBar />
          <main className="min-h-screen">
            {children}
          </main>
          <SiteFooter />
          <ChatWidget />
        </ThemeRegistry>
      </body>
    </html>
  );
}
