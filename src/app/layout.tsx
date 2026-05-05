import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = { title: "GHOST'D — Ghostwriting Suite", description: 'The invisible pen.' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
