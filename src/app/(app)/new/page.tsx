'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { ContentType, ToneProfile } from '@/types'
import { useEffect } from 'react'

const CONTENT_TYPES: { value: ContentType; label: string; desc: string }[] = [
  { value: 'ebook', label: 'Ebook', desc: 'PLR, Entrepedia, or your own draft' },
  { value: 'blog', label: 'Blog post', desc: 'Paste, URL, or upload' },
  { value: 'novel', label: 'Novel / book', desc: 'Long-form fiction or non-fiction' },
  { value: 'children_book', label: "Children's book", desc: 'Age-appropriate rewrites' },
  { value: 'email', label: 'Email / newsletter', desc: 'Campaigns, sequences, newsletters' },
  { value: 'paste', label: 'Just paste it', desc: 'Anything else — paste and go' },
]

export default function NewProjectPage() {
  const [step, setStep] = useState<'type' | 'content' | 'tone'>('type')
  const [contentType, setContentType] = useState<ContentType>('ebook')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [url, setUrl] = useState('')
  const [fetchingUrl, setFetchingUrl] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [wordCount, setWordCount] = useState(0)
  const [tones, setTones] = useState<ToneProfile[]>([])
  const [selectedTone, setSelectedTone] = useState<string>('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    async function loadTones() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('tone_profiles').select('*').eq('user_id', user.id).order('created_at')
      setTones((data as ToneProfile[]) || [])
      const def = (data as ToneProfile[])?.find(t => t.is_default)
      if (def) setSelectedTone(def.id)
    }
    loadTones()
  }, [])

  async function fetchUrl() {
    if (!url.trim()) return
    setFetchingUrl(true); setError('')
    try {
      const res = await fetch('/api/fetch-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setContent(data.text)
      setWordCount(data.wordCount)
      if (!title) setTitle(data.title || url)
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to fetch URL') }
    finally { setFetchingUrl(false) }
  }

  async function handleFile(file: File) {
    setExtracting(true); setError('')
    try {
      const fd = new FormData(); fd.append('file', file)
      const res = await fetch('/api/extract', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setContent(data.text); setWordCount(data.wordCount)
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '))
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Extraction failed') }
    finally { setExtracting(false) }
  }

  async function createProject() {
    if (!content.trim() || !title.trim()) { setError('Add a title and some content first.'); return }
    setCreating(true); setError('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not logged in')
      const { data, error: err } = await supabase.from('projects').insert({
        user_id: user.id,
        title: title.trim(),
        content_type: contentType,
        original_content: content,
        source_url: url || null,
        word_count: wordCount || content.split(/\s+/).filter(Boolean).length,
        tone_profile_id: selectedTone || null,
        status: 'draft',
        pipeline_stage: 'parse',
        locked: false,
        updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      }).select().single()
      if (err) throw new Error(err.message)
      router.push(`/rewrite/${data.id}`)
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to create project'); setCreating(false) }
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="page-title">New project</div>
          <div className="page-subtitle">Step {step === 'type' ? '1' : step === 'content' ? '2' : '3'} of 3</div>
        </div>
      </div>
      <div className="content" style={{ maxWidth: '720px' }}>

        {/* Pipeline indicator */}
        <div className="pipeline" style={{ marginBottom: '28px' }}>
          {[{ key: 'type', label: 'Content type' }, { key: 'content', label: 'Add content' }, { key: 'tone', label: 'Choose tone' }].map((s, i) => (
            <div key={s.key} className={`pipeline-step ${step === s.key ? 'active' : ['content','tone'].indexOf(step) > i ? 'done' : ''}`}>
              <div className="step-num">{['content','tone'].indexOf(step) > i ? '✓' : i + 1}</div>
              {s.label}
            </div>
          ))}
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        {/* Step 1 — Type */}
        {step === 'type' && (
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '20px', marginBottom: '20px', color: 'var(--text)' }}>
              What are we writing?
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '24px' }}>
              {CONTENT_TYPES.map(ct => (
                <div key={ct.value} className={`tone-card ${contentType === ct.value ? 'selected' : ''}`} onClick={() => setContentType(ct.value)}>
                  <div className="tone-name">{ct.label}</div>
                  <div className="tone-desc">{ct.desc}</div>
                </div>
              ))}
            </div>
            <button className="btn btn-primary" onClick={() => setStep('content')}>Next →</button>
          </div>
        )}

        {/* Step 2 — Content */}
        {step === 'content' && (
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '20px', marginBottom: '20px', color: 'var(--text)' }}>
              Add your content
            </div>

            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">Project title</label>
              <input className="form-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Give it a working title..." />
            </div>

            {/* URL fetch */}
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label">Import from URL</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input className="form-input" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchUrl()} placeholder="https://..." style={{ flex: 1 }} />
                <button className="btn" onClick={fetchUrl} disabled={fetchingUrl || !url.trim()}>
                  {fetchingUrl ? <span className="spinner" /> : 'Fetch'}
                </button>
              </div>
            </div>

            {/* File upload */}
            <div
              className={`upload-zone ${dragging ? 'drag-over' : ''}`}
              style={{ marginBottom: '14px' }}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
              onClick={() => document.getElementById('file-in')?.click()}
            >
              {extracting ? (
                <><span className="spinner" style={{ margin: '0 auto 8px' }} /><div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Extracting...</div></>
              ) : content ? (
                <div style={{ color: 'var(--accent-dark)', fontSize: '12px' }}>✓ {wordCount.toLocaleString()} words loaded — drop another to replace</div>
              ) : (
                <>
                  <div style={{ fontSize: '24px', marginBottom: '8px', opacity: 0.3 }}>↑</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Drop a file or click to upload</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--text-muted)', marginTop: '4px', letterSpacing: '1px' }}>PDF · DOCX · TXT · MD</div>
                </>
              )}
              <input id="file-in" type="file" accept=".pdf,.docx,.txt,.md" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
            </div>

            {/* Paste */}
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label className="form-label">Or paste directly</label>
              <textarea
                className="form-textarea"
                rows={10}
                value={content}
                onChange={e => { setContent(e.target.value); setWordCount(e.target.value.split(/\s+/).filter(Boolean).length) }}
                placeholder="Paste your content here..."
              />
              {content && <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--text-muted)', marginTop: '4px', letterSpacing: '1px' }}>{wordCount.toLocaleString()} words</div>}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn" onClick={() => setStep('type')}>← Back</button>
              <button className="btn btn-primary" onClick={() => setStep('tone')} disabled={!content.trim()}>Next →</button>
            </div>
          </div>
        )}

        {/* Step 3 — Tone */}
        {step === 'tone' && (
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '20px', marginBottom: '8px', color: 'var(--text)' }}>
              Choose a tone
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '12.5px', marginBottom: '20px' }}>
              Pick an existing tone profile or create one later.
            </div>

            {tones.length === 0 ? (
              <div className="notice notice-info" style={{ marginBottom: '20px' }}>
                No tone profiles yet. The project will use the default Hatchet voice. <a href="/tones" style={{ color: 'var(--accent-dark)' }}>Create one →</a>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px', marginBottom: '20px' }}>
                {tones.map(t => (
                  <div key={t.id} className={`tone-card ${selectedTone === t.id ? 'selected' : ''}`} onClick={() => setSelectedTone(t.id)}>
                    <div className="tone-name">{t.name} {t.is_default && <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--accent-dark)', marginLeft: '6px', letterSpacing: '1px' }}>DEFAULT</span>}</div>
                    {t.description && <div className="tone-desc">{t.description}</div>}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                      {[`${t.directness}`, `${t.humour} humour`, `${t.profanity} profanity`].map(v => (
                        <span key={v} className="tag">{v}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn" onClick={() => setStep('content')}>← Back</button>
              <button className="btn btn-primary" onClick={createProject} disabled={creating}>
                {creating ? <><span className="spinner" /> Creating...</> : 'Create project →'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
