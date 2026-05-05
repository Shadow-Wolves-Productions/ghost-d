import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { runQC } from '@/lib/ai'
import type { ContentType, ToneProfile } from '@/types'

const DEFAULT_TONE: ToneProfile = {
  id: 'default', user_id: '', name: "GHOST'D Default", created_at: '',
  intensity: 3, directness: 'Direct', profanity: 'None', humour: 'Dry',
  formality: 'Conversational', reading_level: 'Standard', pov: 'Second',
  banned_phrases: [], must_use_phrases: [], is_default: true
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { projectId, original, rewritten, toneProfileId, contentType } = await req.json()

    let tone: ToneProfile = DEFAULT_TONE
    if (toneProfileId) {
      const { data } = await supabase.from('tone_profiles').select('*').eq('id', toneProfileId).eq('user_id', user.id).single()
      if (data) tone = data as ToneProfile
    }

    const result = await runQC(original, rewritten, tone, contentType as ContentType)

    if (projectId) {
      await supabase.from('projects').update({
        confidence_score: result.overall_score,
        score_breakdown: result.breakdown,
        status: result.pass_status === 'pass' ? 'review' : 'review',
        pipeline_stage: 'qc',
        updated_at: new Date().toISOString()
      }).eq('id', projectId).eq('user_id', user.id)
    }

    return NextResponse.json({ result })
  } catch (err) {
    console.error('QC error:', err)
    return NextResponse.json({ error: 'QC failed' }, { status: 500 })
  }
}
