import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { analyseContent } from '@/lib/ai'
import type { ContentType } from '@/types'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { projectId, content, contentType, title } = await req.json()
    if (!content) return NextResponse.json({ error: 'Missing content' }, { status: 400 })

    const result = await analyseContent(content, contentType as ContentType, title)

    if (projectId) {
      await supabase.from('projects').update({
        analysis_json: result,
        chapter_count: result.chapters?.length || null,
        status: 'draft',
        pipeline_stage: 'analyse',
        updated_at: new Date().toISOString()
      }).eq('id', projectId).eq('user_id', user.id)

      if (result.chapters?.length && (contentType === 'ebook' || contentType === 'novel')) {
        const { data: proj } = await supabase.from('projects').select('original_content').eq('id', projectId).single()
        if (proj?.original_content) {
          const chapterInserts = result.chapters.map(c => ({
            project_id: projectId,
            chapter_number: c.number,
            title: c.title,
            original_content: '',
            status: 'pending',
            created_at: new Date().toISOString()
          }))
          await supabase.from('chapters').insert(chapterInserts)
        }
      }
    }

    return NextResponse.json({ result })
  } catch (err) {
    console.error('Analyse error:', err)
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
