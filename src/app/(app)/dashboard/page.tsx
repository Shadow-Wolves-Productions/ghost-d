'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Project } from '@/types'

const TYPE_LABELS: Record<string, string> = {
  ebook: 'Ebook', blog: 'Blog', novel: 'Novel',
  children_book: "Children's book", email: 'Email', paste: 'Paste', url: 'URL'
}

function Badge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: 'badge badge-draft', review: 'badge badge-review',
    locked: 'badge badge-locked', rewriting: 'badge badge-rewrite',
    analysing: 'badge badge-rewrite', parsing: 'badge badge-rewrite',
    exported: 'badge badge-exported'
  }
  return <span className={map[status] || 'badge badge-draft'}>{status}</span>
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [stats, setStats] = useState({ total: 0, locked: 0, review: 0, avgScore: 0 })
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const [{ data: proj }, { count: total }, { count: locked }, { data: scores }] = await Promise.all([
        supabase.from('projects').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(10),
        supabase.from('projects').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('projects').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('locked', true),
        supabase.from('projects').select('confidence_score').eq('user_id', user.id).not('confidence_score', 'is', null),
      ])
      const avg = scores?.length ? Math.round(scores.reduce((a, b) => a + b.confidence_score, 0) / scores.length) : 0
      setProjects((proj as Project[]) || [])
      setStats({ total: total || 0, locked: locked || 0, review: 0, avgScore: avg })
      setLoading(false)
    }
    load()
  }, [])

  return (
    <>
      <div className="topbar">
        <div>
          <div className="page-title">Projects</div>
          <div className="page-subtitle">{stats.total} total · {stats.locked} locked</div>
        </div>
        <Link href="/new" className="btn btn-primary">+ New project</Link>
      </div>

      <div className="content">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total projects</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Avg score</div>
            <div className={`stat-value ${stats.avgScore ? 'accent' : ''}`}>{stats.avgScore || '—'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Locked</div>
            <div className="stat-value">{stats.locked}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">In review</div>
            <div className="stat-value">{stats.review}</div>
          </div>
        </div>

        <div className="section-header">
          <span className="section-label">Recent projects</span>
          <Link href="/new" className="btn btn-sm">+ New</Link>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px' }}><span className="spinner" /></div>
        ) : projects.length === 0 ? (
          <div className="card card-pad" style={{ textAlign: 'center', padding: '48px' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', color: 'var(--text)', marginBottom: '10px' }}>
              Nothing here yet.
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '20px' }}>
              Create your first project and let GHOST'D do the writing.
            </div>
            <Link href="/new" className="btn btn-primary">Start a project</Link>
          </div>
        ) : (
          <div className="project-list">
            {projects.map(p => (
              <Link key={p.id} href={`/rewrite/${p.id}`} className="project-row" style={{ textDecoration: 'none' }}>
                <div>
                  <div className="proj-name">{p.title}</div>
                  <div className="proj-meta">
                    {TYPE_LABELS[p.content_type] || p.content_type}
                    {p.word_count ? ` · ${p.word_count.toLocaleString()} words` : ''}
                    {p.confidence_score ? ` · Score: ${p.confidence_score}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {p.confidence_score ? (
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: p.confidence_score >= 80 ? 'var(--green)' : 'var(--amber)' }}>
                      {p.confidence_score}/100
                    </span>
                  ) : null}
                  <Badge status={p.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
