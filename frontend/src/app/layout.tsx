import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'Tavlori | Empowering Every Voice. Building Confident Communicators.',
    template: '%s | Tavlori',
  },
  description:
    'Tavlori builds digital education technology and the Voxora K-12 Public Speaking & Debate Studio for Grades 5–12.',
  openGraph: {
    title: 'Tavlori | Empowering Every Voice. Building Confident Communicators.',
    description:
      'Tavlori builds digital education technology and the Voxora K-12 Public Speaking & Debate Studio for Grades 5–12.',
    siteName: 'Tavlori',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="antialiased font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
