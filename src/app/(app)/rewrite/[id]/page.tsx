'use client'
import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Project, QCResult, AnalysisResult, Chapter } from '@/types'

const PIPELINE = ['Parse', 'Analyse', 'Rewrite', 'QC Check', 'Cover', 'Export']

const SCORE_LABELS: Record<string, string> = {
  clarity: 'Clarity', structure: 'Structure', value: 'Value',
  voice_consistency: 'Voice consistency', momentum: 'Momentum',
  practicality: 'Practicality', readability: 'Readability',
  meaning_preserved: 'Meaning preserved', fluff_removed: 'Fluff removed',
  seo_readiness: 'SEO readiness'
}

export default function RewritePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const supabase = createClient()

  const [project, setProject] = useState<Project | null>(null)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null)
  const [rewritten, setRewritten] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [qcResult, setQcResult] = useState<QCResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [rewriting, setRewriting] = useState(false)
  const [analysing, setAnalysing] = useState(false)
  const [scoring, setScoring] = useState(false)
  const [locking, setLocking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [view, setView] = useState<'sidebyside' | 'chapter'>('sidebyside')
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects?id=${id}`)
    const data = await res.json()
    if (data.project) {
      setProject(data.project)
      setRewritten(data.project.rewritten_content || '')
      if (data.project.analysis_json) setAnalysis(data.project.analysis_json)
      if (data.project.score_breakdown && data.project.confidence_score) {
        setQcResult({ overall_score: data.project.confidence_score, pass_status: data.project.confidence_score >= 80 ? 'pass' : 'needs_work', breakdown: data.project.score_breakdown, strongest_parts: [], weakest_parts: [], recommended_fixes: [], consistency_notes: [] })
      }
    }
    if (data.project?.chapter_count) {
      const { data: ch } = await supabase.from('chapters').select('*').eq('project_id', id).order('chapter_number')
      setChapters((ch as Chapter[]) || [])
    }
    setLoading(false)
  }, [id])

  useEffect(() => { load() }, [load])

  async function runAnalyse() {
    if (!project) return
    setAnalysing(true); setStatus("Analysing your content..."); setError('')
    try {
      const res = await fetch('/api/analyse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId: id, content: project.original_content, contentType: project.content_type, title: project.title }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setAnalysis(data.result)
      await load()
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Analysis failed') }
    finally { setAnalysing(false); setStatus('') }
  }

  async function runRewrite(chapterOverride?: Chapter) {
    if (!project) return
    setRewriting(true); setError('')
    const isChapter = !!chapterOverride
    setStatus(isChapter ? `Rewriting "${chapterOverride!.title}"...` : 'Ghostwriting your content...')
    try {
      const body = isChapter ? {
        projectId: id, content: chapterOverride!.original_content, contentType: project.content_type,
        toneProfileId: project.tone_profile_id, mustKeepTerms: analysis?.must_keep_terms || [],
        chapterMode: true, chapterId: chapterOverride!.id, chapterTitle: chapterOverride!.title, chapterNum: chapterOverride!.chapter_number
      } : {
        projectId: id, content: project.original_content, contentType: project.content_type,
        toneProfileId: project.tone_profile_id, mustKeepTerms: analysis?.must_keep_terms || []
      }
      const res = await fetch('/api/rewrite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      if (isChapter) { await load() } else { setRewritten(data.rewritten); await load() }
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Rewrite failed') }
    finally { setRewriting(false); setStatus('') }
  }

  async function runQC() {
    if (!project || !rewritten) return
    setScoring(true); setStatus('Running QC check...'); setError('')
    try {
      const res = await fetch('/api/qc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId: id, original: project.original_content, rewritten, toneProfileId: project.tone_profile_id, contentType: project.content_type }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setQcResult(data.result)
      await load()
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'QC failed') }
    finally { setScoring(false); setStatus('') }
  }

  async function saveEdits() {
    setSaving(true)
    try {
      await fetch('/api/projects', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, rewritten_content: rewritten }) })
    } finally { setSaving(false) }
  }

  async function lockProject() {
    if (!project) return
    if (qcResult && qcResult.overall_score < 80) {
      if (!confirm(`Score is ${qcResult.overall_score}/100 — below 80. Lock anyway?`)) return
    }
    setLocking(true)
    await fetch('/api/projects', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, locked: true, status: 'locked', pipeline_stage: 'cover' }) })
    await load(); setLocking(false)
  }

  async function copy() {
    await navigator.clipboard.writeText(rewritten)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}><span className="spinner" /></div>
  if (!project) return <div className="content"><div className="notice notice-error">Project not found.</div></div>

  const stageIndex = ['parse', 'analyse', 'rewrite', 'qc', 'cover', 'export'].indexOf(project.pipeline_stage)
  const isLong = project.content_type === 'ebook' || project.content_type === 'novel'

  return (
    <>
      <div className="topbar">
        <div>
          <div className="page-title" style={{ fontSize: '22px' }}>{project.title}</div>
          <div className="page-subtitle">{project.content_type} · {project.word_count?.toLocaleString() || '—'} words · {project.status}</div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {project.locked ? (
            <span className="badge badge-locked" style={{ padding: '6px 12px', fontSize: '9px' }}>🔒 Locked</span>
          ) : (
            <>
              {rewritten && <button className="btn btn-sm" onClick={saveEdits} disabled={saving}>{saving ? <span className="spinner" /> : 'Save'}</button>}
              {rewritten && <button className="btn btn-sm" onClick={runQC} disabled={scoring}>{scoring ? <span className="spinner" /> : '◎ QC Check'}</button>}
              {rewritten && <button className="btn btn-sm btn-primary" onClick={lockProject} disabled={locking}>{locking ? <span className="spinner" /> : '🔒 Lock'}</button>}
            </>
          )}
          {project.locked && <button className="btn btn-sm btn-primary" onClick={() => router.push(`/cover/${id}`)}>Cover gen →</button>}
        </div>
      </div>

      <div className="content">

        {/* Pipeline */}
        <div className="pipeline" style={{ marginBottom: '20px' }}>
          {PIPELINE.map((s, i) => (
            <div key={s} className={`pipeline-step ${i === stageIndex ? 'active' : i < stageIndex ? 'done' : ''}`}>
              <div className="step-num">{i < stageIndex ? '✓' : i + 1}</div>
              {s}
            </div>
          ))}
        </div>

        {(rewriting || analysing || scoring) && (
          <div className="ai-banner">
            <div className="dot-pulse"><div className="dot" /><div className="dot" /><div className="dot" /></div>
            <span>{status}</span>
          </div>
        )}

        {error && <div className="notice notice-error">{error}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '20px', alignItems: 'start' }}>

          {/* Main editor area */}
          <div>
            {/* View toggle for long content */}
            {isLong && chapters.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', marginBottom: '14px' }}>
                <button className={`btn btn-sm ${view === 'sidebyside' ? 'btn-primary' : ''}`} onClick={() => setView('sidebyside')}>Side by side</button>
                <button className={`btn btn-sm ${view === 'chapter' ? 'btn-primary' : ''}`} onClick={() => setView('chapter')}>Chapter by chapter</button>
              </div>
            )}

            {/* Side-by-side editor */}
            {view === 'sidebyside' && (
              <div className="editor-grid">
                <div className="editor-panel">
                  <div className="panel-head">
                    <span className="panel-head-label">Original</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--text-muted)' }}>
                      {project.original_content?.split(/\s+/).filter(Boolean).length.toLocaleString()} words
                    </span>
                  </div>
                  <div className="panel-body">
                    <div style={{ fontSize: '13px', lineHeight: 1.8, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                      {project.original_content}
                    </div>
                  </div>
                  <div className="panel-foot">
                    {!analysis && (
                      <button className="btn btn-sm" onClick={runAnalyse} disabled={analysing} style={{ flex: 1 }}>
                        {analysing ? <span className="spinner" /> : '◈ Analyse first'}
                      </button>
                    )}
                    <button className="btn btn-sm btn-primary" onClick={() => runRewrite()} disabled={rewriting} style={{ flex: 1 }}>
                      {rewriting ? <span className="spinner" /> : "Ghost it →"}
                    </button>
                  </div>
                </div>

                <div className="editor-panel">
                  <div className="panel-head">
                    <span className="panel-head-label">Ghostwritten</span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {qcResult && (
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: qcResult.overall_score >= 80 ? 'var(--green)' : 'var(--amber)', letterSpacing: '1px' }}>
                          {qcResult.overall_score}/100
                        </span>
                      )}
                      {rewritten && <button className="btn btn-sm" onClick={copy}>{copied ? '✓' : 'Copy'}</button>}
                    </div>
                  </div>
                  <div className="panel-body">
                    {rewritten ? (
                      <textarea
                        className="ghost-textarea"
                        value={rewritten}
                        onChange={e => setRewritten(e.target.value)}
                        style={{ minHeight: '400px' }}
                      />
                    ) : (
                      <div style={{ color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic', lineHeight: 1.7 }}>
                        Your ghostwritten content appears here.<br /><br />
                        Edit inline once it's generated.
                      </div>
                    )}
                  </div>
                  {rewritten && (
                    <div className="panel-foot">
                      <button className="btn btn-sm" onClick={runQC} disabled={scoring} style={{ flex: 1 }}>
                        {scoring ? <span className="spinner" /> : '◎ QC Check'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Chapter view */}
            {view === 'chapter' && (
              <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '14px' }}>
                <div>
                  <div className="section-label" style={{ marginBottom: '8px' }}>Chapters</div>
                  {chapters.map(ch => (
                    <div key={ch.id} className={`chapter-item ${activeChapter?.id === ch.id ? 'active' : ''}`} onClick={() => setActiveChapter(ch)}>
                      <span className="chapter-num">{String(ch.chapter_number).padStart(2, '0')}</span>
                      <span className="chapter-title">{ch.title}</span>
                      {ch.confidence_score && <span className="chapter-score">{ch.confidence_score}</span>}
                      {ch.status === 'done' && <span style={{ color: 'var(--green)', fontSize: '10px' }}>✓</span>}
                    </div>
                  ))}
                </div>

                <div>
                  {activeChapter ? (
                    <div className="editor-grid">
                      <div className="editor-panel">
                        <div className="panel-head">
                          <span className="panel-head-label">{activeChapter.title} — original</span>
                        </div>
                        <div className="panel-body">
                          <div style={{ fontSize: '13px', lineHeight: 1.8, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                            {activeChapter.original_content || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Chapter content not yet split. Run full rewrite first.</span>}
                          </div>
                        </div>
                        <div className="panel-foot">
                          <button className="btn btn-sm btn-primary" onClick={() => runRewrite(activeChapter)} disabled={rewriting} style={{ flex: 1 }}>
                            {rewriting ? <span className="spinner" /> : 'Ghost this chapter →'}
                          </button>
                        </div>
                      </div>
                      <div className="editor-panel">
                        <div className="panel-head">
                          <span className="panel-head-label">{activeChapter.title} — ghostwritten</span>
                          {activeChapter.confidence_score && <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--green)' }}>{activeChapter.confidence_score}/100</span>}
                        </div>
                        <div className="panel-body">
                          {activeChapter.rewritten_content ? (
                            <div style={{ fontSize: '13px', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>{activeChapter.rewritten_content}</div>
                          ) : (
                            <div style={{ color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic' }}>Not yet rewritten.</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="card card-pad" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                      Select a chapter from the list.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

            {/* Tone */}
            {project.tone_profile && (
              <div className="card card-pad">
                <div className="section-kicker">Active tone</div>
                <div style={{ fontWeight: 500, fontSize: '13px', color: 'var(--text)', marginBottom: '8px' }}>{(project.tone_profile as { name: string }).name}</div>
                <div className="tag-row">
                  {[(project.tone_profile as { directness: string }).directness, (project.tone_profile as { humour: string }).humour, (project.tone_profile as { profanity: string }).profanity].map(v => (
                    <span key={v} className="tag">{v}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Analysis summary */}
            {analysis && (
              <div className="card card-pad">
                <div className="section-kicker">Analysis</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '10px' }}>{analysis.summary}</div>
                {analysis.must_keep_terms?.length > 0 && (
                  <>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--text-muted)', letterSpacing: '1.5px', marginBottom: '6px', textTransform: 'uppercase' }}>Must-keep terms</div>
                    <div className="tag-row">
                      {analysis.must_keep_terms.slice(0, 6).map(t => <span key={t} className="tag">{t}</span>)}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* QC Score */}
            {qcResult && (
              <div className="card card-pad">
                <div className="section-kicker">QC Score</div>
                <div className="score-ring" style={{ '--score': qcResult.overall_score } as React.CSSProperties}>
                  <div className="score-ring-inner">
                    <div className="score-num">{qcResult.overall_score}</div>
                    <div className="score-label">{qcResult.pass_status === 'pass' ? 'PASS' : 'NEEDS WORK'}</div>
                  </div>
                </div>

                {Object.entries(qcResult.breakdown).map(([key, val]) => (
                  <div key={key} className="score-bar-row">
                    <div className="score-bar-label">{SCORE_LABELS[key] || key}</div>
                    <div className="score-bar-track"><div className="score-bar-fill" style={{ width: `${(val as number) * 10}%` }} /></div>
                    <div className="score-bar-val">{val as number}</div>
                  </div>
                ))}

                {qcResult.recommended_fixes?.length > 0 && (
                  <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '0.5px solid var(--border)' }}>
                    <div className="section-kicker" style={{ marginBottom: '8px' }}>Fixes</div>
                    {qcResult.recommended_fixes.map((f, i) => (
                      <div key={i} style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px', lineHeight: 1.5 }}>· {f}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            {!analysis && (
              <button className="btn btn-full" onClick={runAnalyse} disabled={analysing}>
                {analysing ? <span className="spinner" /> : '◈ Analyse content'}
              </button>
            )}

            {project.locked && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button className="btn btn-full btn-primary" onClick={() => router.push(`/repurpose/${id}`)}>⟳ Repurpose</button>
                <button className="btn btn-full" onClick={() => router.push(`/cover/${id}`)}>▣ Cover gen</button>
                <button className="btn btn-full" onClick={() => router.push(`/export/${id}`)}>↗ Export</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
