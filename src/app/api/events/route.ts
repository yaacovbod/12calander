import { put } from '@vercel/blob'
import { NextResponse } from 'next/server'
import { getSchedule, BLOB_PATH } from '@/lib/getSchedule'

export const dynamic = 'force-dynamic'

export async function GET() {
  const data = await getSchedule()
  return NextResponse.json(data, { headers: { 'Access-Control-Allow-Origin': '*' } })
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    await put(BLOB_PATH, JSON.stringify(body), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('Blob POST error:', msg)
    return NextResponse.json({ ok: false, error: msg }, { status: 500 })
  }
}
