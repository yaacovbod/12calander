import type { EventCategory } from './events'

// ימי חופשה בחטיבה העליונה, שנת הלימודים תשפ"ז
// מקור: חוזר מנכ"ל "לוח שנת הלימודים תשפ"ז בחטיבות העליונות (לוח החופשות)"
// https://apps.education.gov.il/mankal/Hodaa.aspx?siduri=363
// end לא כולל: היום שבו חוזרים ללימודים (או היום שאחרי החופשה)
// ימים שהם ימי לימודים לפי החוזר (סיגד, יום ירושלים, ימי זיכרון) לא נכללים

export interface FixedEvent {
  summary: string
  description: string
  start: string
  end: string
  cat: EventCategory
}

const off = (summary: string, start: string, end: string): FixedEvent =>
  ({ summary, description: 'אין לימודים', start, end, cat: 'holiday' })

export const HOLIDAYS: FixedEvent[] = [
  off('ראש השנה',                       '20260911', '20260914'),
  off('יום הכיפורים',                    '20260920', '20260922'),
  off('חופשה בין יום הכיפורים לסוכות',    '20260922', '20260925'),
  off('חג הסוכות',                       '20260925', '20261005'),
  off('חנוכה',                           '20261206', '20261213'),
  off('פורים',                           '20270323', '20270325'),
  off('חופשת פסח',                       '20270413', '20270429'),
  off('יום העצמאות',                     '20270512', '20270513'),
  off('ל"ג בעומר',                       '20270525', '20270526'),
  off('חג השבועות',                      '20270610', '20270612'),
  { summary: 'יום הלימודים האחרון', description: '', start: '20270620', end: '20270621', cat: 'special' },
]
