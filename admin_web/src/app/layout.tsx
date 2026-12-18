import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Fraunces, JetBrains_Mono } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';

import './globals.css';
import { ThemeProvider } from '@/app/theme';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/features/auth/AuthContext';
import { OrgProvider } from '@/features/organizations/OrgContext';

// Fraunces (variable, SIL OFL) is the global UI font; see --font-sans in globals.css.
const fraunces = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-fraunces',
});
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: {
    default: 'Resiliencesoft Briefly AI',
    template: '%s — Resiliencesoft Briefly AI',
  },
  description: 'Client meetings, AI transcripts & analyses, structured project plans, and team workspace.',
  icons: { icon: '/logo.png' },
};

const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem('briefly_theme')||'system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <OrgProvider>{children}</OrgProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
        {process.env.VERCEL === '1' && <SpeedInsights />}
      </body>
    </html>
  );
}
