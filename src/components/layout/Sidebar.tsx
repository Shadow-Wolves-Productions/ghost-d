'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const nav = [
  { href: '/dashboard', label: 'Projects', icon: '◈' },
  { href: '/tones', label: 'Tone profiles', icon: '◎' },
  { href: '/new', label: 'New project', icon: '⊕' },
]

const pipeline = [
  { href: '/rewrite', label: 'Rewrite lab', icon: '⚡' },
  { href: '/cover', label: 'Cover gen', icon: '▣' },
  { href: '/repurpose', label: 'Repurpose', icon: '⟳' },
  { href: '/export', label: 'Export', icon: '↗' },
]

export default function Sidebar({ userEmail }: { userEmail?: string }) {
  const path = usePathname()
  const active = (href: string) => path.startsWith(href) ? 'nav-item active' : 'nav-item'

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-wordmark">GHOST<span className="logo-apos">'</span>D</div>
        <div className="logo-tag">Ghostwriting suite</div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section">Workspace</div>
        {nav.map(n => (
          <Link key={n.href} href={n.href} className={active(n.href)}>
            <span style={{ fontSize: '13px' }}>{n.icon}</span>
            {n.label}
          </Link>
        ))}

        <div className="nav-section" style={{ marginTop: '8px' }}>Pipeline</div>
        {pipeline.map(n => (
          <Link key={n.href} href={n.href} className={active(n.href)}>
            <span style={{ fontSize: '13px' }}>{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>

      <div className="sidebar-foot">
        <div className="sidebar-user">
          {userEmail ? userEmail.split('@')[0].toUpperCase() : 'ACCOUNT'}
        </div>
        <form action="/auth/signout" method="post" style={{ marginTop: '8px' }}>
          <button type="submit" style={{ background: 'none', border: 'none', color: '#3A4A3A', fontFamily: 'var(--font-mono)', fontSize: '9px', letterSpacing: '1px', cursor: 'pointer', padding: 0 }}>
            Sign out
          </button>
        </form>
      </div>
    </aside>
  )
}
