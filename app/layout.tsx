import type { Metadata } from 'next'
import { Newsreader, IBM_Plex_Sans, IBM_Plex_Mono, Outfit } from 'next/font/google'
import './globals.css'
import './glass.css'
import ReportChoiceHost from '@/components/dashboard/ReportChoiceHost'

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
})

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-plex-sans',
  display: 'swap',
})

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
})

// The portals' typeface (see glass.css); the public site keeps Newsreader and Plex.
const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'JE Academy',
  description: 'A structured academy experience for Primary through Intermediate — with real-time attendance, results, and progress shared directly with parents.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${newsreader.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable} ${outfit.variable}`}>
      <body>
        {children}
        <ReportChoiceHost />
      </body>
    </html>
  )
}
