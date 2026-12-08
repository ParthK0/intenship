import * as XLSX from 'xlsx';

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function addCalendarDays(isoDate: string, days: number): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

export function diffCalendarDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (24 * 60 * 60 * 1000));
}

export function parseDateInput(raw: unknown): { value: string | null; valid: boolean; error?: string } {
  if (raw === null || raw === undefined) {
    return { value: null, valid: true };
  }
  if (raw instanceof Date) {
    if (isNaN(raw.getTime())) {
      return { value: null, valid: false, error: 'Invalid date object' };
    }
    return { value: getLocalDateString(raw), valid: true };
  }
  if (typeof raw === 'number' && !isNaN(raw)) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (!parsed || !parsed.y || !parsed.m || !parsed.d) {
      return { value: null, valid: false, error: `Invalid Excel serial date: ${raw}` };
    }
    const iso = `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    if (!isValidIsoDate(iso)) {
      return { value: null, valid: false, error: `Invalid calendar date from serial: ${raw}` };
    }
    return { value: iso, valid: true };
  }

  const str = String(raw).trim();
  if (!str) {
    return { value: null, valid: true };
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:T.*)?$/);
  if (isoMatch) {
    const iso = `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
    if (isValidIsoDate(iso)) return { value: iso, valid: true };
    return { value: null, valid: false, error: `Invalid date "${str}"` };
  }

  // DD-MM-YYYY or DD/MM/YYYY (common in India) vs MM/DD/YYYY
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    // Prefer DD/MM/YYYY if first > 12 or standard unambiguous; if second > 12 treat as MM/DD/YYYY
    let day = a;
    let month = b;
    if (b > 12 && a <= 12) {
      month = a;
      day = b;
    }
    const iso = `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (isValidIsoDate(iso)) return { value: iso, valid: true };
    return { value: null, valid: false, error: `Invalid date "${str}"` };
  }

  // Fallback JS Date.parse for formats like "08 Dec 2026" or "Dec 8, 2026"
  const timestamp = Date.parse(str);
  if (!isNaN(timestamp)) {
    const d = new Date(timestamp);
    return { value: getLocalDateString(d), valid: true };
  }

  return { value: null, valid: false, error: `Unrecognized date format "${str}" (use YYYY-MM-DD)` };
}

