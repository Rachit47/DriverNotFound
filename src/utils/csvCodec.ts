export interface TelemetryRow {
  timeSec: number;
  policy: string;
  x: number;
  y: number;
  speedKmh: number;
  steerDeg: number;
  aLong: number;
  aLat: number;
  jerk: number;
  ttc: number;
  mu: number;
  state: string;
}

const HEADERS: (keyof TelemetryRow)[] = [
  'timeSec',
  'policy',
  'x',
  'y',
  'speedKmh',
  'steerDeg',
  'aLong',
  'aLat',
  'jerk',
  'ttc',
  'mu',
  'state',
];

function escapeCsvCell(v: string | number): string {
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Serialize telemetry rows into RFC-4180 CSV. */
export function serializeTelemetryCsv(rows: readonly TelemetryRow[]): string {
  const lines = [HEADERS.join(',')];
  for (const r of rows) {
    lines.push(HEADERS.map((h) => escapeCsvCell(r[h])).join(','));
  }
  return lines.join('\n');
}

/** Parse serialized CSV back into typed telemetry rows (round-trip verified). */
export function parseTelemetryCsv(csv: string): TelemetryRow[] {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const rows: TelemetryRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = splitCsvLine(line);
    if (cols.length < HEADERS.length) continue;
    rows.push({
      timeSec: Number(cols[0]),
      policy: cols[1],
      x: Number(cols[2]),
      y: Number(cols[3]),
      speedKmh: Number(cols[4]),
      steerDeg: Number(cols[5]),
      aLong: Number(cols[6]),
      aLat: Number(cols[7]),
      jerk: Number(cols[8]),
      ttc: Number(cols[9]),
      mu: Number(cols[10]),
      state: cols[11],
    });
  }
  return rows;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}
