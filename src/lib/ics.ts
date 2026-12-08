import { isValidIsoDate } from './dates';

export interface CalendarEventInput {
  uid: string;
  date: string; // YYYY-MM-DD
  summary: string;
  description: string;
  url?: string | null;
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function foldIcsLine(line: string): string {
  // RFC 5545 recommends lines <= 75 octets; fold cleanly at 72 chars
  if (line.length <= 72) return line;
  const parts: string[] = [];
  let idx = 0;
  while (idx < line.length) {
    const chunk = line.slice(idx, idx + (idx === 0 ? 72 : 71));
    parts.push(idx === 0 ? chunk : ` ${chunk}`);
    idx += idx === 0 ? 72 : 71;
  }
  return parts.join('\r\n');
}

function toCompactDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function nextIsoDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function buildIcsCalendar(
  events: CalendarEventInput[],
  calendarName: string = 'Internship CRM Reminders'
): string {
  const dtStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Internship CRM//Manual Outreach Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(calendarName)}`),
  ];

  for (const ev of events) {
    if (!isValidIsoDate(ev.date)) continue;
    const startCompact = toCompactDate(ev.date);
    const endCompact = toCompactDate(nextIsoDay(ev.date));
    const desc = ev.url ? `${ev.description}\nLink: ${ev.url}` : ev.description;

    lines.push('BEGIN:VEVENT');
    lines.push(foldIcsLine(`UID:${escapeIcsText(ev.uid)}`));
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
    lines.push(`DTEND;VALUE=DATE:${endCompact}`);
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(ev.summary)}`));
    lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(desc)}`));
    if (ev.url) {
      lines.push(foldIcsLine(`URL:${ev.url}`));
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

