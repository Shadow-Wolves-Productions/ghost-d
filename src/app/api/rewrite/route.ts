import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rewriteContent, rewriteChapter } from '@/lib/ai'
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

    const body = await req.json()
    const { projectId, content, contentType, toneProfileId, mustKeepTerms, customInstructions, chapterMode, chapterId, chapterTitle, chapterNum } = body

    if (!content) return NextResponse.json({ error: 'Missing content' }, { status: 400 })

    let tone: ToneProfile = DEFAULT_TONE
    if (toneProfileId) {
      const { data } = await supabase.from('tone_profiles').select('*').eq('id', toneProfileId).eq('user_id', user.id).single()
      if (data) tone = data as ToneProfile
    }

    let result
    if (chapterMode && chapterId) {
      result = await rewriteChapter(content, chapterTitle || 'Chapter', chapterNum || 1, contentType as ContentType, tone, mustKeepTerms || [])
      await supabase.from('chapters').update({ rewritten_content: result.rewritten, status: 'done', updated_at: new Date().toISOString() }).eq('id', chapterId).eq('project_id', projectId)
    } else {
      result = await rewriteContent(content, contentType as ContentType, tone, mustKeepTerms || [], customInstructions)
      if (projectId) {
        await supabase.from('projects').update({ rewritten_content: result.rewritten, status: 'review', pipeline_stage: 'rewrite', updated_at: new Date().toISOString() }).eq('id', projectId).eq('user_id', user.id)
      }
    }

    return NextResponse.json({ rewritten: result.rewritten, changes: result.changes })
  } catch (err) {
    console.error('Rewrite error:', err)
    return NextResponse.json({ error: 'Rewrite failed' }, { status: 500 })
  }
}
