import type { AppState, Fish, Owner } from '../types';
import { calculateQTPrice } from '../types';

// ---- Generic CSV helpers (RFC 4180-ish: quoted fields, embedded commas/quotes/newlines) ----

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  const pushField = () => {
    row.push(field);
    field = '';
  };
  const pushRow = () => {
    pushField();
    // Skip rows that are entirely empty
    if (row.length > 1 || row[0].trim() !== '') rows.push(row);
    row = [];
  };

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === ',') {
      pushField();
      i++;
      continue;
    }
    if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      pushRow();
      i++;
      continue;
    }
    if (ch === '\n') {
      pushRow();
      i++;
      continue;
    }
    field += ch;
    i++;
  }
  if (field !== '' || row.length > 0) pushRow();
  return rows;
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(rows: (string | number | undefined | null)[][]): string {
  return rows
    .map((row) => row.map((cell) => csvEscape(cell === undefined || cell === null ? '' : String(cell))).join(','))
    .join('\r\n');
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ---- Fish CSV import ----

export interface ParsedFishRow {
  line: number;               // 1-based line in the file (after header)
  species: string;
  quantity: number;
  ownerName: string;
  retailPrice?: number;
  costPrice?: number;
  notes?: string;
  isPaid: boolean;
  errors: string[];
}

export interface FishCsvResult {
  rows: ParsedFishRow[];
  errors: string[];           // File-level errors (bad header etc.)
}

const HEADER_ALIASES: Record<string, string[]> = {
  species: ['species', 'fish', 'name', 'fish species'],
  quantity: ['quantity', 'qty', 'count', 'amount', 'number'],
  owner: ['owner', 'owner name', 'customer', 'client', 'for'],
  retail: ['retail', 'retail price', 'price', 'retailprice'],
  cost: ['cost', 'our cost', 'cost price', 'costprice'],
  notes: ['notes', 'note', 'comments', 'comment', 'remarks'],
  paid: ['paid', 'is paid', 'ispaid', 'payment', 'paid?'],
};

function matchHeader(header: string): string | null {
  const normalized = header.trim().toLowerCase();
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(normalized)) return key;
  }
  return null;
}

function parseMoney(raw: string): number | undefined {
  const cleaned = raw.replace(/[$,\s]/g, '');
  if (cleaned === '') return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function parseFishCsv(text: string): FishCsvResult {
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return { rows: [], errors: ['File is empty.'] };
  }

  const headerRow = rows[0];
  const columnMap: Record<number, string> = {};
  headerRow.forEach((h, idx) => {
    const key = matchHeader(h);
    if (key) columnMap[idx] = key;
  });

  const mappedKeys = Object.values(columnMap);
  if (!mappedKeys.includes('species')) {
    return {
      rows: [],
      errors: [
        `Could not find a "Species" column. Found headers: ${headerRow.join(', ')}. ` +
          'Expected columns like: Species, Quantity, Owner, Retail Price, Cost, Notes, Paid.',
      ],
    };
  }

  const parsed: ParsedFishRow[] = rows.slice(1).map((cells, i) => {
    const record: Record<string, string> = {};
    cells.forEach((cell, idx) => {
      const key = columnMap[idx];
      if (key) record[key] = cell.trim();
    });

    const errors: string[] = [];
    const species = record.species || '';
    if (!species) errors.push('Missing species');

    let quantity = 1;
    if (record.quantity) {
      const q = Number(record.quantity);
      if (!Number.isFinite(q) || q < 1) {
        errors.push(`Invalid quantity "${record.quantity}"`);
      } else {
        quantity = Math.floor(q);
      }
    }

    const ownerName = record.owner || '';
    if (!ownerName) errors.push('Missing owner');

    const retailPrice = record.retail !== undefined && record.retail !== '' ? parseMoney(record.retail) : undefined;
    if (record.retail && retailPrice === undefined) errors.push(`Invalid retail price "${record.retail}"`);
    const costPrice = record.cost !== undefined && record.cost !== '' ? parseMoney(record.cost) : undefined;
    if (record.cost && costPrice === undefined) errors.push(`Invalid cost "${record.cost}"`);

    const paidRaw = (record.paid || '').toLowerCase();
    const isPaid = ['yes', 'y', 'true', '1', 'paid'].includes(paidRaw);

    return {
      line: i + 2,
      species,
      quantity,
      ownerName,
      retailPrice,
      costPrice,
      notes: record.notes || undefined,
      isPaid,
      errors,
    };
  });

  return { rows: parsed, errors: [] };
}

export const FISH_CSV_TEMPLATE = toCsv([
  ['Species', 'Quantity', 'Owner', 'Retail Price', 'Cost', 'Notes', 'Paid'],
  ['Yellow Tang', '1', 'Brett', '89.99', '45', 'Eating well', 'no'],
  ['Ocellaris Clownfish', '2', 'For Sale', '24.99', '10', '', 'no'],
]);

// ---- Fish CSV export ----

export function fishToCsv(fish: Fish[], owners: Owner[]): string {
  const ownerName = (id: string) => owners.find((o) => o.id === id)?.name || 'Unknown';
  const rows: (string | number | undefined)[][] = [
    ['Species', 'Quantity', 'Owner', 'Status', 'Retail Price', 'Cost', "QT'd Price", 'Sold Price', 'Paid', 'Added', 'Sold', 'Notes'],
  ];
  fish.forEach((f) => {
    const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
    rows.push([
      f.species,
      f.quantity,
      ownerName(f.ownerId),
      f.status,
      f.pricing?.retailPrice !== undefined ? f.pricing.retailPrice.toFixed(2) : '',
      f.pricing?.costPrice !== undefined ? f.pricing.costPrice.toFixed(2) : '',
      qt !== null ? qt.toFixed(2) : '',
      f.soldPrice !== undefined ? f.soldPrice.toFixed(2) : '',
      f.isPaid ? 'yes' : 'no',
      f.addedDate ? new Date(f.addedDate).toISOString().slice(0, 10) : '',
      f.soldDate ? new Date(f.soldDate).toISOString().slice(0, 10) : '',
      f.notes || '',
    ]);
  });
  return toCsv(rows);
}

// ---- Full JSON export (server also keeps daily SQLite backups) ----

export function buildBackup(state: AppState): string {
  return JSON.stringify(
    {
      app: 'ttm-tracker',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}
