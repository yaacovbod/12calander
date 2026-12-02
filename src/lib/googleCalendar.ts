import type { EventCategory, EventItem, DateItem, MonthGroup } from '@/data/events'
import { HOLIDAYS } from '@/data/holidays'

// קריאת לוח גוגל דרך "הכתובת הסודית בפורמט iCal" והמרתו למבנה של האתר

const TZ = 'Asia/Jerusalem'

// הלוח בגוגל מלווה את המחזור משנה לשנה. מציגים רק את שנת הלימודים הנוכחית
export const SCHOOL_YEAR_START = '20260801'

const HEB_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']
const HEB_DAYS   = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

// סדר הבדיקה חשוב: "סימולציה בגרות" היא מתכונת, "מבחן" בודקים אחרי בגרות ומתכונת
const CATEGORY_RULES: { cat: EventCategory; words: string[] }[] = [
  { cat: 'metakonet', words: ['מתכונת', 'סימולציה'] },
  { cat: 'bagrut',    words: ['בגרות'] },
  { cat: 'marathon',  words: ['מרתון'] },
  { cat: 'mivhan',    words: ['מבחן', 'בוחן', 'מבדק'] },
  { cat: 'bagrut',    words: ["מועד ב'", 'מועד ב׳'] },
  { cat: 'memorial',  words: ['זיכרון', 'זכרון', 'השואה', 'עצרת'] },
  { cat: 'gdna',      words: ['גדנ"ע', 'גדנע', 'גדנ״ע'] },
  { cat: 'army',      words: ['צה"ל', "צה''ל", 'צהל', 'צה״ל', 'מכינות', 'שנות שירות', 'גיבוש', 'מיונים', 'משקית', 'ת״ש', 'ת"ש', 'תכלס'] },
  { cat: 'trip',      words: ['טיול', 'סיור', 'מסע'] },
  { cat: 'holiday',   words: ['חופשה', 'חופש', 'חג ', 'חנוכה', 'פורים', 'פסח', 'סוכות', 'שבועות', 'ראש השנה', 'יום כיפור', 'מחצית', 'אין לימודים'] },
  // שם של מקום בכותרת = סיור
  { cat: 'trip',      words: ['חיפה', 'ירושלים', 'תל אביב', 'אילת', 'גולן', 'גליל', 'כנרת', 'נגב', 'ים המלח', 'עיר דוד', 'יד ושם', 'עכו', 'צפת', 'מצדה', 'קיסריה', 'כרמל', 'עתלית', 'לטרון', 'באר שבע'] },
]

const CAT_LABEL: Record<EventCategory, string> = {
  bagrut: 'בגרות', metakonet: 'מתכונת', mivhan: 'מבחן', holiday: 'חג / חופשה',
  memorial: 'יום זיכרון', army: 'הכנה לצה"ל', trip: 'טיול', special: 'מיוחד',
  gdna: 'גדנ"ע', marathon: 'מרתון',
}

export function detectCategory(title: string): EventCategory {
  const t = ` ${title} `
  for (const rule of CATEGORY_RULES) {
    if (rule.words.some(w => t.includes(w))) return rule.cat
  }
  return 'special'
}

interface RawEvent {
  summary: string
  description: string
  start: string   // YYYYMMDD
  end: string     // YYYYMMDD, לא כולל (כמו בשאר האתר)
  time?: string   // HH:MM
  cat?: EventCategory  // קטגוריה קבועה (חופשות משרד החינוך), אחרת מזוהה מהכותרת
}

function unescapeText(s: string): string {
  return s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim()
}

function ymd(d: Date): string {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`
}

function parseYmd(s: string): Date {
  return new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)))
}

function addDays(s: string, n: number): string {
  const d = parseYmd(s)
  d.setUTCDate(d.getUTCDate() + n)
  return ymd(d)
}

// ממיר זמן UTC (עם Z) לתאריך ושעה בשעון ישראל
function utcToLocal(v: string): { date: string; time: string } {
  const d = new Date(Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(9, 11), +v.slice(11, 13)))
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).map(p => [p.type, p.value]),
  )
  return { date: `${parts.year}${parts.month}${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

function parseDateProp(params: string, value: string): { date: string; time?: string } {
  if (params.includes('VALUE=DATE') || value.length === 8) return { date: value.slice(0, 8) }
  if (value.endsWith('Z')) return utcToLocal(value)
  // זמן מקומי עם TZID: הלוח של בית הספר בשעון ישראל
  return { date: value.slice(0, 8), time: `${value.slice(9, 11)}:${value.slice(11, 13)}` }
}

export function parseIcs(ics: string): RawEvent[] {
  const lines = ics.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const events: RawEvent[] = []
  let cur: Record<string, { params: string; value: string }> | null = null

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue }
    if (line === 'END:VEVENT') {
      if (cur && cur.DTSTART && cur.STATUS?.value !== 'CANCELLED' && !cur['RECURRENCE-ID']) {
        const s = parseDateProp(cur.DTSTART.params, cur.DTSTART.value)
        const e = cur.DTEND ? parseDateProp(cur.DTEND.params, cur.DTEND.value) : null
        let end: string
        if (s.time) end = addDays(s.date, 1)                         // אירוע עם שעה: יום אחד
        else end = e && e.date > s.date ? e.date : addDays(s.date, 1) // אירוע יום שלם: DTEND כבר לא כולל
        events.push({
          summary: unescapeText(cur.SUMMARY?.value ?? ''),
          description: unescapeText(cur.DESCRIPTION?.value ?? ''),
          start: s.date,
          end,
          time: s.time,
        })
      }
      cur = null
      continue
    }
    if (!cur) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const head = line.slice(0, colon)
    const [rawName, ...rest] = head.split(';')
    const name = rawName.toUpperCase()
    if (!(name in cur)) cur[name] = { params: rest.join(';').toUpperCase(), value: line.slice(colon + 1) }
  }
  return events.filter(e => e.summary)
}

// הרצאות, שיחות וסדנאות מקבלות תווית "הרצאות". באירוע "מיוחד" היא מחליפה את התווית "מיוחד"
const LECTURE_WORDS = /הרצא|שיחה|שיחת|סדנ/

function tagsFor(cat: EventCategory, title: string, description: string): string[] {
  const extra = description
    .replace(/<[^>]+>/g, ' ')            // גוגל לפעמים שומר את התיאור כ-HTML
    .split(/[,\n]/)
    .map(s => s.trim())
    .filter(s => s && s.length <= 25)
    .slice(0, 4)
  const isLecture = LECTURE_WORDS.test(title)
  const base = isLecture
    ? (cat === 'special' ? ['הרצאות'] : [CAT_LABEL[cat], 'הרצאות'])
    : [CAT_LABEL[cat]]
  return [...new Set([...base, ...extra])]
}

function dayLabel(start: string, end: string): string {
  const s = parseYmd(start).getUTCDay()
  const last = addDays(end, -1)
  if (last === start) return `יום ${HEB_DAYS[s]}`
  return `${HEB_DAYS[s]} עד ${HEB_DAYS[parseYmd(last).getUTCDay()]}`
}

function displayLabel(start: string, end: string): string {
  const fmt = (x: string) => `${x.slice(6, 8)}/${x.slice(4, 6)}/${x.slice(0, 4)}`
  const last = addDays(end, -1)
  if (last === start) return fmt(start)
  if (last.slice(0, 6) === start.slice(0, 6)) return `${start.slice(6, 8)}–${fmt(last)}`
  return `${fmt(start)}–${fmt(last)}`
}

// סימון שכבה בסוגריים בסוף הכותרת יורד: "(יב)", "(י"ב)", "(יא+יב)", "(י'-י"ב)".
// סוגריים עם תוכן אחר, כמו "(מתמטיקה)", נשארים
const GRADE_TOKEN = `י\\s*["״'׳]{0,2}\\s*[אב]?\\s*["״'׳]?`
const GRADE_SUFFIX = new RegExp(`\\s*\\(\\s*${GRADE_TOKEN}(?:\\s*[-+,ו]\\s*${GRADE_TOKEN})*\\s*\\)\\s*$`)

export function stripGrade(title: string): string {
  return title.replace(GRADE_SUFFIX, '').trim()
}

export function toSchedule(raw: RawEvent[]): MonthGroup[] {
  // אירועים עם אותו טווח תאריכים מתקבצים לכרטיס אחד, כמו בנתונים הידניים
  const byRange = new Map<string, DateItem>()
  const sorted = [...raw].sort((a, b) =>
    a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || (a.time ?? '').localeCompare(b.time ?? ''))

  for (const r of sorted) {
    const key = `${r.start}-${r.end}`
    let item = byRange.get(key)
    if (!item) {
      item = { start: r.start, end: r.end, day: dayLabel(r.start, r.end), display: displayLabel(r.start, r.end), events: [] }
      // מזהה ייחודי כשיש שני כרטיסים שמתחילים באותו יום
      if ([...byRange.values()].some(i => i.start === r.start)) item.id = key
      byRange.set(key, item)
    }
    const cat = r.cat ?? detectCategory(r.summary)
    const ev: EventItem = { title: stripGrade(r.summary), cat, tags: tagsFor(cat, r.summary, r.description) }
    if (r.time) ev.time = r.time
    item.events.push(ev)
  }

  const groups: MonthGroup[] = []
  for (const item of byRange.values()) {
    const month = `${HEB_MONTHS[+item.start.slice(4, 6) - 1]} ${item.start.slice(0, 4)}`
    let g = groups.find(x => x.month === month)
    if (!g) { g = { month, items: [] }; groups.push(g) }
    g.items.push(item)
  }
  return groups
}

export async function fetchGoogleSchedule(url: string): Promise<MonthGroup[]> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Google Calendar ${res.status}`)
  const text = await res.text()
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Google Calendar: not an iCal response')
  const fromGoogle = parseIcs(text).filter(e => e.end > SCHOOL_YEAR_START)
  // חופשה שכבר הוזנה בגוגל באותו תאריך לא תוצג פעמיים
  const holidays = HOLIDAYS.filter(h => !fromGoogle.some(g => g.start === h.start && detectCategory(g.summary) === h.cat))
  return toSchedule([...fromGoogle, ...holidays])
}
