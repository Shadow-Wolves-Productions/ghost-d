import OpenAI from 'openai'
import type { ToneProfile, ContentType, AnalysisResult, QCResult, RepurposeResult } from '@/types'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

async function chat(system: string, user: string, maxTokens = 2000): Promise<string> {
  const res = await openai.chat.completions.create({
    model: 'gpt-4o', max_tokens: maxTokens,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
  })
  return res.choices[0].message.content || ''
}

function parseJson<T>(text: string): T {
  return JSON.parse(text.replace(/```json|```/g, '').trim()) as T
}

function toneStr(t: ToneProfile): string {
  return `Name: ${t.name}
Intensity: ${t.intensity}/5
Directness: ${t.directness}
Profanity: ${t.profanity}
Humour: ${t.humour}
Formality: ${t.formality}
Reading Level: ${t.reading_level}
Point of View: ${t.pov}
Banned Phrases: ${(t.banned_phrases || []).join(', ') || 'none'}
Must-Use Phrases: ${(t.must_use_phrases || []).join(', ') || 'none'}
${t.custom_instructions ? `Custom Instructions: ${t.custom_instructions}` : ''}`
}

export async function analyseContent(content: string, contentType: ContentType, title?: string): Promise<AnalysisResult> {
  const text = await chat(
    `You are an expert content analyst. Analyse the provided content before it gets rewritten.
Identify structure, themes, must-keep terms, tone, and risks. For books/ebooks, identify chapters.
Return ONLY valid JSON — no preamble, no backticks.`,
    `CONTENT TYPE: ${contentType}\nTITLE: ${title || 'Unknown'}\n\nCONTENT:\n${content.substring(0, 12000)}\n\n
Return JSON:
{
  "summary": "",
  "core_promise": "",
  "target_audience": "",
  "key_themes": [],
  "chapters": [{"number": 1, "title": "", "summary": "", "word_count": 0}],
  "must_keep_terms": [],
  "tone_observations": "",
  "structural_notes": "",
  "rewrite_risks": []
}`, 2000)
  return parseJson<AnalysisResult>(text)
}

export async function rewriteContent(content: string, contentType: ContentType, tone: ToneProfile, mustKeepTerms: string[] = [], customInstructions?: string): Promise<{ rewritten: string; changes: string[] }> {
  const typeContext: Record<string, string> = {
    ebook: 'Long-form ebook. Preserve chapter structure and educational depth. Remove padding between points.',
    blog: 'Blog post. Strong hook, direct value, no waffle. Short paragraphs.',
    novel: 'Fiction or non-fiction book. Preserve narrative voice, pacing, and character.',
    children_book: "Children's content. Age-appropriate language, simple sentences, warmth.",
    email: 'Email or newsletter. One clear purpose, short paragraphs, strong CTA.',
    paste: 'General content. Apply tone faithfully.',
    url: 'Web content. Clean up navigation artifacts if present.'
  }

  const text = await chat(
    `You are GHOST'D — a professional ghostwriting engine.
${typeContext[contentType] || ''}
Apply the tone profile EXACTLY. Never invent facts. Never add unsupported claims.
Preserve meaning. Cut fluff ruthlessly. Speak with the voice in the tone profile.
Return ONLY valid JSON — no preamble, no backticks.`,
    `CONTENT TYPE: ${contentType}
TONE PROFILE:
${toneStr(tone)}
MUST-KEEP TERMS: ${mustKeepTerms.join(', ') || 'none'}
${customInstructions ? `CUSTOM INSTRUCTIONS: ${customInstructions}` : ''}

ORIGINAL CONTENT:
${content}

Return JSON:
{
  "rewritten": "",
  "changes": []
}`, 6000)
  return parseJson(text)
}

export async function rewriteChapter(chapterContent: string, chapterTitle: string, chapterNum: number, contentType: ContentType, tone: ToneProfile, mustKeepTerms: string[] = []): Promise<{ rewritten: string; changes: string[] }> {
  const text = await chat(
    `You are GHOST'D rewriting chapter ${chapterNum}: "${chapterTitle}".
Apply the tone profile exactly. Preserve the chapter's meaning, structure, and key teaching points.
Never invent facts. Cut fluff. Return ONLY valid JSON.`,
    `CHAPTER ${chapterNum}: ${chapterTitle}
TONE PROFILE:\n${toneStr(tone)}
MUST-KEEP TERMS: ${mustKeepTerms.join(', ') || 'none'}

ORIGINAL:\n${chapterContent}

Return JSON: { "rewritten": "", "changes": [] }`, 6000)
  return parseJson(text)
}

export async function runQC(original: string, rewritten: string, tone: ToneProfile, contentType: ContentType): Promise<QCResult> {
  const text = await chat(
    `You are a ruthless quality-control editor. Score the rewritten content honestly out of 100.
Each breakdown category is out of 10. Pass threshold is 80.
Return ONLY valid JSON — no preamble, no backticks.`,
    `ORIGINAL:\n${original.substring(0, 4000)}\n\nREWRITTEN:\n${rewritten.substring(0, 4000)}\n\nTONE:\n${toneStr(tone)}\nTYPE: ${contentType}

Return JSON:
{
  "overall_score": 0,
  "pass_status": "pass",
  "breakdown": { "clarity": 0, "structure": 0, "value": 0, "voice_consistency": 0, "momentum": 0, "practicality": 0, "readability": 0, "meaning_preserved": 0, "fluff_removed": 0, "seo_readiness": 0 },
  "strongest_parts": [],
  "weakest_parts": [],
  "recommended_fixes": [],
  "consistency_notes": []
}`, 1500)
  return parseJson<QCResult>(text)
}

export async function repurposeContent(lockedContent: string, title: string, contentType: ContentType, tone: ToneProfile): Promise<RepurposeResult> {
  const text = await chat(
    `You are a content strategist and direct-response writer.
Generate all repurposed formats from the locked content.
Match the tone profile. Do not invent unsupported claims.
Return ONLY valid JSON — no preamble, no backticks.`,
    `TITLE: ${title}\nTYPE: ${contentType}\nTONE:\n${toneStr(tone)}\n\nCONTENT:\n${lockedContent.substring(0, 6000)}

Return JSON:
{
  "social_linkedin": "",
  "social_instagram": "",
  "social_x": "",
  "email_newsletter": "",
  "landing_page_summary": "",
  "pitch_blurb": "",
  "back_cover_blurb": "",
  "amazon_description": "",
  "seo_title": "",
  "meta_description": "",
  "primary_keyword": "",
  "secondary_keywords": [],
  "hashtags_broad": [],
  "hashtags_niche": [],
  "hashtags_longtail": []
}`, 3000)
  return parseJson<RepurposeResult>(text)
}

export async function generateCoverPrompt(title: string, contentType: ContentType, summary: string, style: 'cinematic' | 'minimal' | 'playful' | 'editorial'): Promise<string> {
  const text = await chat(
    `You are a cover art director. Write a precise, vivid image generation prompt for a book/ebook cover.
The prompt must work with FLUX image generation. Be specific about composition, lighting, mood, typography treatment.
No real people. No copyrighted characters. Return ONLY the prompt string, nothing else.`,
    `TITLE: ${title}\nCONTENT TYPE: ${contentType}\nSUMMARY: ${summary}\nSTYLE DIRECTION: ${style}`, 400)
  return text.trim()
}
