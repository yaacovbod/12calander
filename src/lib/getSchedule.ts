import { list } from '@vercel/blob'
import { schedule as staticSchedule, type MonthGroup } from '@/data/events'
import { fetchGoogleSchedule } from './googleCalendar'

export const BLOB_PATH = 'events-data.json'

// מקור הנתונים:
// 1. אם הוגדר GOOGLE_CALENDAR_ICS_URL, האירועים נקראים מגוגל קלנדר (המקור הראשי)
// 2. אחרת, הנתונים מהאדמין ב-Blob
// 3. ואם גם זה נכשל, הקובץ הסטטי events.ts כגיבוי
export async function getSchedule(): Promise<MonthGroup[]> {
  const googleUrl = process.env.GOOGLE_CALENDAR_ICS_URL
  if (googleUrl) {
    try {
      return await fetchGoogleSchedule(googleUrl)
    } catch (e) {
      console.error('Google Calendar fetch error:', e)
      return staticSchedule
    }
  }

  try {
    const { blobs } = await list({ prefix: BLOB_PATH })
    if (blobs.length > 0) {
      const res = await fetch(blobs[0].downloadUrl, { cache: 'no-store' })
      const data = await res.json()
      if (Array.isArray(data)) return data
    }
  } catch (e) {
    console.error('Blob GET error:', e)
  }
  return staticSchedule
}
