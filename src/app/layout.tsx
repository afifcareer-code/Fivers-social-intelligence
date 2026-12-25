import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'UripTani Social Intelligence',
  description:
    'AI-powered cross-platform social media analytics and content intelligence for UripTani across TikTok, Instagram, Threads, and YouTube.',
  openGraph: {
    title: 'UripTani Social Intelligence',
    description:
      'AI-powered cross-platform social media analytics and content intelligence for UripTani across TikTok, Instagram, Threads, and YouTube.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#F3F5F8] text-[#0F172A] antialiased selection:bg-[#10B981]/20 selection:text-[#0F172A]">
        {children}
      </body>
    </html>
  );
}
