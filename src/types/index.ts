export type ContentType = 'ebook' | 'blog' | 'novel' | 'children_book' | 'email' | 'paste' | 'url'
export type ProjectStatus = 'draft' | 'parsing' | 'analysing' | 'rewriting' | 'review' | 'locked' | 'exported'
export type PipelineStage = 'parse' | 'analyse' | 'rewrite' | 'qc' | 'cover' | 'export'

export interface ToneProfile {
  id: string
  user_id: string
  name: string
  description?: string
  intensity: number
  directness: 'Subtle' | 'Balanced' | 'Direct' | 'Ruthless'
  profanity: 'None' | 'Mild' | 'Medium' | 'Unfiltered'
  humour: 'None' | 'Dry' | 'Warm' | 'Playful' | 'Dark'
  formality: 'Casual' | 'Conversational' | 'Professional' | 'Formal'
  reading_level: 'Simple' | 'Standard' | 'Advanced' | 'Academic'
  pov: 'First' | 'Second' | 'Third'
  banned_phrases: string[]
  must_use_phrases: string[]
  custom_instructions?: string
  is_default: boolean
  created_at: string
}

export interface Project {
  id: string
  user_id: string
  title: string
  content_type: ContentType
  status: ProjectStatus
  pipeline_stage: PipelineStage
  original_content?: string
  rewritten_content?: string
  source_url?: string
  word_count?: number
  chapter_count?: number
  tone_profile_id?: string
  tone_profile?: ToneProfile
  analysis_json?: AnalysisResult
  confidence_score?: number
  score_breakdown?: ScoreBreakdown
  locked: boolean
  cover_image_url?: string
  created_at: string
  updated_at: string
}

export interface Chapter {
  id: string
  project_id: string
  chapter_number: number
  title: string
  original_content: string
  rewritten_content?: string
  confidence_score?: number
  status: 'pending' | 'rewriting' | 'done' | 'locked'
  created_at: string
}

export interface AnalysisResult {
  summary: string
  core_promise: string
  target_audience: string
  key_themes: string[]
  chapters: Array<{ number: number; title: string; summary: string; word_count: number }>
  must_keep_terms: string[]
  tone_observations: string
  structural_notes: string
  rewrite_risks: string[]
}

export interface ScoreBreakdown {
  clarity: number
  structure: number
  value: number
  voice_consistency: number
  momentum: number
  practicality: number
  readability: number
  meaning_preserved: number
  fluff_removed: number
  seo_readiness: number
}

export interface QCResult {
  overall_score: number
  pass_status: 'pass' | 'needs_work'
  breakdown: ScoreBreakdown
  strongest_parts: string[]
  weakest_parts: string[]
  recommended_fixes: string[]
  consistency_notes: string[]
}

export interface RepurposeResult {
  social_linkedin: string
  social_instagram: string
  social_x: string
  email_newsletter: string
  landing_page_summary: string
  pitch_blurb: string
  back_cover_blurb: string
  amazon_description: string
  seo_title: string
  meta_description: string
  primary_keyword: string
  secondary_keywords: string[]
  hashtags_broad: string[]
  hashtags_niche: string[]
  hashtags_longtail: string[]
}
