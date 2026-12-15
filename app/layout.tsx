import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Figtree } from 'next/font/google'
import Providers from '@/components/providers'
import PwaRegistration from '@/components/pwa-registration'
import './globals.css'
import '../features/business-dashboard/dashboard.css'

const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Kontorol — Run your business. Not around it.',
  description: 'Inventory, sales, and every moving part—together at last. Kontorol is the operating system for modern retail businesses.',
  applicationName: 'Kontorol',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Kontorol', statusBarStyle: 'default' },
  keywords: ['Kontorol', 'retail management', 'inventory management', 'point of sale', 'business operations'],
  openGraph: {
    title: 'Kontorol — Run your business. Not around it.',
    description: 'Inventory, sales, and every moving part—together at last. Kontorol is the operating system for modern retail businesses.',
    siteName: 'Kontorol',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Kontorol — Run your business. Not around it.',
    description: 'Inventory, sales, and every moving part—together at last. Kontorol is the operating system for modern retail businesses.',
  },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: '/icons/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#6d42b5',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={figtree.variable}>
      <body className="antialiased">
        <Providers>{children}</Providers>
        <PwaRegistration />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
