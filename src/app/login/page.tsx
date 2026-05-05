'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const supabase = createClient()

  async function submit() {
    setLoading(true); setError('')
    try {
      if (mode === 'signup') {
        const { error: e } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } })
        if (e) throw e; setSent(true)
      } else {
        const { error: e } = await supabase.auth.signInWithPassword({ email, password })
        if (e) throw e; window.location.href = '/dashboard'
      }
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Auth failed') }
    finally { setLoading(false) }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-sidebar)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body)' }}>
      <div style={{ background: 'var(--bg)', borderRadius: '12px', padding: '40px', width: '380px', border: '0.5px solid var(--border)' }}>
        <div style={{ marginBottom: '32px', textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>
            GHOST<span style={{ color: 'var(--accent)' }}>'</span>D
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--text-muted)', letterSpacing: '2.5px' }}>GHOSTWRITING SUITE</div>
        </div>

        {sent ? (
          <div className="notice notice-success">Check your email to confirm your account.</div>
        ) : (
          <>
            {error && <div className="notice notice-error">{error}</div>}
            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label className="form-label">Email</label>
              <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
            </div>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label className="form-label">Password</label>
              <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
            </div>
            <button className="btn btn-primary btn-full" onClick={submit} disabled={loading || !email || !password} style={{ marginBottom: '14px' }}>
              {loading ? <span className="spinner" /> : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
            <div style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
              {mode === 'login' ? "Don't have an account? " : 'Already have one? '}
              <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} style={{ background: 'none', border: 'none', color: 'var(--accent-dark)', cursor: 'pointer', fontSize: '12px' }}>
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
