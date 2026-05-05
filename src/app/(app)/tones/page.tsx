'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ToneProfile } from '@/types'

const DEFAULTS = {
  name: '', description: '', intensity: 3, directness: 'Direct' as const,
  profanity: 'None' as const, humour: 'Dry' as const, formality: 'Conversational' as const,
  reading_level: 'Standard' as const, pov: 'Second' as const,
  banned_phrases: [] as string[], must_use_phrases: [] as string[],
  custom_instructions: '', is_default: false
}

export default function TonesPage() {
  const [tones, setTones] = useState<ToneProfile[]>([])
  const [editing, setEditing] = useState<Partial<ToneProfile> | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [bannedInput, setBannedInput] = useState('')
  const [mustInput, setMustInput] = useState('')
  const supabase = createClient()

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('tone_profiles').select('*').eq('user_id', user.id).order('created_at')
    setTones((data as ToneProfile[]) || [])
  }

  useEffect(() => { load() }, [])

  async function save() {
    if (!editing?.name?.trim()) { setError('Give this tone a name.'); return }
    setSaving(true); setError('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not logged in')
      const payload = { ...editing, user_id: user.id, updated_at: new Date().toISOString() }
      if (editing.id) {
        const { error: e } = await supabase.from('tone_profiles').update(payload).eq('id', editing.id).eq('user_id', user.id)
        if (e) throw new Error(e.message)
      } else {
        const { error: e } = await supabase.from('tone_profiles').insert({ ...payload, created_at: new Date().toISOString() })
        if (e) throw new Error(e.message)
      }
      await load(); setEditing(null)
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Save failed') }
    finally { setSaving(false) }
  }

  async function deleteTone(id: string) {
    if (!confirm('Delete this tone profile?')) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('tone_profiles').delete().eq('id', id).eq('user_id', user.id)
    await load()
  }

  function addTag(field: 'banned_phrases' | 'must_use_phrases', val: string) {
    if (!val.trim()) return
    setEditing(e => ({ ...e, [field]: [...(e?.[field] || []), val.trim()] }))
    if (field === 'banned_phrases') setBannedInput('')
    else setMustInput('')
  }

  function removeTag(field: 'banned_phrases' | 'must_use_phrases', val: string) {
    setEditing(e => ({ ...e, [field]: (e?.[field] || []).filter((v: string) => v !== val) }))
  }

  const sel = (f: string, opts: string[]) => (
    <select className="form-select" value={(editing as Record<string,unknown>)?.[f] as string || ''} onChange={e => setEditing(prev => ({ ...prev, [f]: e.target.value }))}>
      {opts.map(o => <option key={o}>{o}</option>)}
    </select>
  )

  return (
    <>
      <div className="topbar">
        <div>
          <div className="page-title">Tone profiles</div>
          <div className="page-subtitle">{tones.length} saved · pick the voice, change everything</div>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ ...DEFAULTS })}>+ New tone</button>
      </div>

      <div className="content" style={{ display: 'grid', gridTemplateColumns: editing ? '1fr 380px' : '1fr', gap: '24px' }}>

        {/* Tone list */}
        <div>
          {tones.length === 0 && !editing && (
            <div className="card card-pad" style={{ textAlign: 'center', padding: '48px' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '20px', marginBottom: '10px' }}>No tones yet.</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '20px' }}>Create profiles for each type of writing you do.</div>
              <button className="btn btn-primary" onClick={() => setEditing({ ...DEFAULTS })}>Create first tone</button>
            </div>
          )}

          <div style={{ display: 'grid', gap: '10px' }}>
            {tones.map(t => (
              <div key={t.id} className="card card-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <div style={{ fontWeight: 500, fontSize: '14px', color: 'var(--text)' }}>{t.name}</div>
                    {t.is_default && <span className="badge badge-locked">Default</span>}
                  </div>
                  {t.description && <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '8px' }}>{t.description}</div>}
                  <div className="tag-row">
                    {[`Intensity ${t.intensity}/5`, t.directness, t.humour, t.profanity, t.formality, t.reading_level].map(v => (
                      <span key={v} className="tag">{v}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', marginLeft: '16px' }}>
                  <button className="btn btn-sm" onClick={() => { setEditing(t); setBannedInput(''); setMustInput('') }}>Edit</button>
                  <button className="btn btn-sm" onClick={() => deleteTone(t.id)} style={{ color: 'var(--red)' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Editor panel */}
        {editing && (
          <div className="card card-pad" style={{ position: 'sticky', top: '80px', height: 'fit-content', maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '18px', marginBottom: '16px', color: 'var(--text)' }}>
              {editing.id ? 'Edit tone' : 'New tone'}
            </div>

            {error && <div className="notice notice-error">{error}</div>}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Name</label>
                <input className="form-input" value={editing.name || ''} onChange={e => setEditing(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Blunt blog voice" />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <input className="form-input" value={editing.description || ''} onChange={e => setEditing(p => ({ ...p, description: e.target.value }))} placeholder="One line about this tone..." />
              </div>

              <div className="form-group">
                <label className="form-label">Intensity ({editing.intensity}/5)</label>
                <input type="range" min={1} max={5} step={1} value={editing.intensity || 3} onChange={e => setEditing(p => ({ ...p, intensity: Number(e.target.value) }))} style={{ width: '100%', accentColor: 'var(--accent-dark)' }} />
              </div>

              <div className="form-group"><label className="form-label">Directness</label>{sel('directness', ['Subtle', 'Balanced', 'Direct', 'Ruthless'])}</div>
              <div className="form-group"><label className="form-label">Profanity</label>{sel('profanity', ['None', 'Mild', 'Medium', 'Unfiltered'])}</div>
              <div className="form-group"><label className="form-label">Humour</label>{sel('humour', ['None', 'Dry', 'Warm', 'Playful', 'Dark'])}</div>
              <div className="form-group"><label className="form-label">Formality</label>{sel('formality', ['Casual', 'Conversational', 'Professional', 'Formal'])}</div>
              <div className="form-group"><label className="form-label">Reading level</label>{sel('reading_level', ['Simple', 'Standard', 'Advanced', 'Academic'])}</div>
              <div className="form-group"><label className="form-label">Point of view</label>{sel('pov', ['First', 'Second', 'Third'])}</div>

              <div className="form-group">
                <label className="form-label">Banned phrases</label>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                  <input className="form-input" value={bannedInput} onChange={e => setBannedInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTag('banned_phrases', bannedInput)} placeholder="e.g. game-changer" style={{ flex: 1 }} />
                  <button className="btn btn-sm" onClick={() => addTag('banned_phrases', bannedInput)}>Add</button>
                </div>
                <div className="tag-row">
                  {(editing.banned_phrases || []).map(p => (
                    <span key={p} className="tag" style={{ cursor: 'pointer' }} onClick={() => removeTag('banned_phrases', p)}>{p} ×</span>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Must-use phrases</label>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                  <input className="form-input" value={mustInput} onChange={e => setMustInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTag('must_use_phrases', mustInput)} placeholder="e.g. no fluff" style={{ flex: 1 }} />
                  <button className="btn btn-sm" onClick={() => addTag('must_use_phrases', mustInput)}>Add</button>
                </div>
                <div className="tag-row">
                  {(editing.must_use_phrases || []).map(p => (
                    <span key={p} className="tag" style={{ cursor: 'pointer', background: 'var(--accent-dim)', color: 'var(--accent-dark)' }} onClick={() => removeTag('must_use_phrases', p)}>{p} ×</span>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Custom instructions</label>
                <textarea className="form-textarea" rows={3} value={editing.custom_instructions || ''} onChange={e => setEditing(p => ({ ...p, custom_instructions: e.target.value }))} placeholder="Any additional instructions for this tone..." />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input type="checkbox" checked={editing.is_default || false} onChange={e => setEditing(p => ({ ...p, is_default: e.target.checked }))} />
                Set as default tone
              </label>

              <div className="divider" />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="btn" onClick={() => setEditing(null)}>Cancel</button>
                <button className="btn btn-primary" onClick={save} disabled={saving} style={{ flex: 1 }}>
                  {saving ? <span className="spinner" /> : 'Save tone'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
