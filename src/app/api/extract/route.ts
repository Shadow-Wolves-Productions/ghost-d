import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const fd = await req.formData()
    const file = fd.get('file') as File
    if (!file) return NextResponse.json({ error: 'No file' }, { status: 400 })

    const ext = file.name.split('.').pop()?.toLowerCase()
    let text = ''

    if (ext === 'txt' || ext === 'md') {
      text = await file.text()
    } else if (ext === 'pdf') {
      const pdfParse = (await import('pdf-parse')).default
      const buf = Buffer.from(await file.arrayBuffer())
      const res = await pdfParse(buf)
      text = res.text
    } else if (ext === 'docx') {
      const mammoth = await import('mammoth')
      const buf = Buffer.from(await file.arrayBuffer())
      const res = await mammoth.extractRawText({ buffer: buf })
      text = res.value
    } else {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 })
    }

    const wordCount = text.split(/\s+/).filter(Boolean).length
    return NextResponse.json({ text, wordCount })
  } catch (err) {
    console.error('Extract error:', err)
    return NextResponse.json({ error: 'Extraction failed' }, { status: 500 })
  }
}
