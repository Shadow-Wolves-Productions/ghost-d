import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { repurposeContent } from '@/lib/ai'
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

    const { projectId, content, title, contentType, toneProfileId } = await req.json()

    let tone: ToneProfile = DEFAULT_TONE
    if (toneProfileId) {
      const { data } = await supabase.from('tone_profiles').select('*').eq('id', toneProfileId).eq('user_id', user.id).single()
      if (data) tone = data as ToneProfile
    }

    const result = await repurposeContent(content, title, contentType as ContentType, tone)

    if (projectId) {
      await supabase.from('projects').update({ updated_at: new Date().toISOString() }).eq('id', projectId).eq('user_id', user.id)
    }

    return NextResponse.json({ result })
  } catch (err) {
    console.error('Repurpose error:', err)
    return NextResponse.json({ error: 'Repurpose failed' }, { status: 500 })
  }
}
