import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EMPLOYEE_SEED_HEADERS,
  type EmployeeSeed,
  employeeSeedCsvRowSchema,
} from '../app/schema/employee-seed';
import { type ScriptDb, getScriptDb } from './db';
import {
  DEFAULT_USER_PASSWORD,
  isMainModule,
  isRemoteOrProduction,
  resolveSeedPassword,
  upsertSeedUser,
} from './seed-user';

type CsvRow = {
  lineNumber: number;
  values: string[];
};

export const DEFAULT_EMPLOYEES_CSV_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'data',
  'employees.csv'
);

function normalizePathForCompare(filePath: string): string {
  const resolved = path.resolve(filePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function isBundledSampleCsv(filePath: string): boolean {
  return normalizePathForCompare(filePath) === normalizePathForCompare(DEFAULT_EMPLOYEES_CSV_PATH);
}

/**
 * Parses RFC 4180 CSV text (BOM-safe, CRLF/LF, quoted fields & escaped quotes)
 * while tracking the starting 1-based line number of each non-empty row.
 */
export function parseCsvRows(content: string): CsvRow[] {
  const text = content.startsWith('\uFEFF') ? content.slice(1) : content;
  const rows: CsvRow[] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let justClosedQuote = false;
  let lineNumber = 1;
  let rowStartLine = 1;

  const pushRow = () => {
    const isBlankLine = row.length === 1 && row[0].trim().length === 0;
    if (!isBlankLine) {
      rows.push({ lineNumber: rowStartLine, values: row });
    }
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          justClosedQuote = true;
        }
      } else {
        field += ch;
        if (ch === '\r') {
          if (text[i + 1] === '\n') {
            field += '\n';
            i += 1;
          }
          lineNumber += 1;
        } else if (ch === '\n') {
          lineNumber += 1;
        }
      }
      continue;
    }

    if (ch === ',') {
      justClosedQuote = false;
      row.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      justClosedQuote = false;
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      pushRow();
      lineNumber += 1;
      rowStartLine = lineNumber;
    } else if (justClosedQuote) {
      throw new Error(
        `Malformed CSV at line ${lineNumber}: unexpected character after closing quote.`
      );
    } else if (ch === '"') {
      if (field.length > 0) {
        throw new Error(`Malformed CSV at line ${lineNumber}: unexpected quote in unquoted field.`);
      }
      inQuotes = true;
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error(`Malformed CSV at line ${rowStartLine}: unclosed quoted field.`);
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    pushRow();
  }

  return rows;
}

export function parseEmployeesCsv(content: string, sourceLabel = 'CSV'): EmployeeSeed[] {
  const rows = parseCsvRows(content);
  if (rows.length === 0) {
    throw new Error(`${sourceLabel}: CSV file is empty.`);
  }

  const [headerRow, ...dataRows] = rows;
  const headers = headerRow.values.map((header) => header.trim());
  const seenHeaders = new Set<string>();

  for (const header of headers) {
    if (seenHeaders.has(header)) {
      throw new Error(
        `${sourceLabel} line ${headerRow.lineNumber}: duplicate column header "${header}".`
      );
    }
    seenHeaders.add(header);
  }

  const expectedSet = new Set<string>(EMPLOYEE_SEED_HEADERS);
  const missingHeaders = EMPLOYEE_SEED_HEADERS.filter((header) => !seenHeaders.has(header));
  const extraHeaders = headers.filter((header) => !expectedSet.has(header));

  if (missingHeaders.length > 0 || extraHeaders.length > 0) {
    const details: string[] = [];
    if (missingHeaders.length > 0) details.push(`missing [${missingHeaders.join(', ')}]`);
    if (extraHeaders.length > 0) details.push(`unexpected [${extraHeaders.join(', ')}]`);
    throw new Error(
      `${sourceLabel} line ${headerRow.lineNumber}: invalid CSV headers (${details.join('; ')}).`
    );
  }

  if (dataRows.length === 0) {
    throw new Error(`${sourceLabel}: CSV contains no employee rows.`);
  }

  const employees: EmployeeSeed[] = [];
  const errors: string[] = [];
  const seenUsernames = new Map<string, number>();
  const seenSlugs = new Map<string, number>();
  const seenEmails = new Map<string, number>();
  const seenNips = new Map<string, number>();

  const checkDuplicate = (
    seen: Map<string, number>,
    field: string,
    value: string | null,
    lineNumber: number
  ) => {
    if (value === null) return;
    const firstLine = seen.get(value);
    if (firstLine !== undefined) {
      errors.push(
        `line ${lineNumber}: duplicate ${field} "${value}" (already seen on line ${firstLine})`
      );
      return;
    }
    seen.set(value, lineNumber);
  };

  for (const dataRow of dataRows) {
    if (dataRow.values.length !== headers.length) {
      errors.push(
        `line ${dataRow.lineNumber}: expected ${headers.length} columns, found ${dataRow.values.length}`
      );
      continue;
    }

    const rawRecord: Record<string, string> = {};
    for (let col = 0; col < headers.length; col += 1) {
      rawRecord[headers[col]] = dataRow.values[col];
    }

    const parsed = employeeSeedCsvRowSchema.safeParse(rawRecord);
    if (!parsed.success) {
      const issueSummary = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`)
        .join(', ');
      errors.push(`line ${dataRow.lineNumber}: ${issueSummary}`);
      continue;
    }

    const duplicateCountBefore = errors.length;
    checkDuplicate(seenUsernames, 'username', parsed.data.username, dataRow.lineNumber);
    checkDuplicate(seenSlugs, 'slug', parsed.data.slug, dataRow.lineNumber);
    checkDuplicate(seenEmails, 'email', parsed.data.email, dataRow.lineNumber);
    checkDuplicate(seenNips, 'nip', parsed.data.nip, dataRow.lineNumber);

    if (errors.length === duplicateCountBefore) {
      employees.push(parsed.data);
    }
  }

  if (errors.length > 0) {
    throw new Error(`${sourceLabel}: invalid employee CSV data:\n  - ${errors.join('\n  - ')}`);
  }

  return employees;
}

export function resolveEmployeesCsvPath(argv: readonly string[] = process.argv): {
  filePath: string;
  isBundledSample: boolean;
} {
  const args = argv.slice(2);
  let explicitPath: string | null = null;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--file') {
      const next = args[i + 1];
      if (!next || next.trim().length === 0 || next.startsWith('--')) {
        throw new Error('Missing file path after --file. Usage: --file <path/to/employees.csv>');
      }
      explicitPath = next.trim();
      i += 1;
    } else if (arg.startsWith('--file=')) {
      const value = arg.slice('--file='.length).trim();
      if (value.length === 0) {
        throw new Error('Missing file path after --file=. Usage: --file=<path/to/employees.csv>');
      }
      explicitPath = value;
    }
  }

  const filePath = explicitPath ? path.resolve(explicitPath) : DEFAULT_EMPLOYEES_CSV_PATH;
  return { filePath, isBundledSample: isBundledSampleCsv(filePath) };
}

export function loadEmployeesFromCsv(filePath: string): EmployeeSeed[] {
  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
      throw new Error(`Employee CSV file not found: ${filePath}`, { cause: err });
    }
    throw err;
  }

  return parseEmployeesCsv(content, filePath);
}

export async function seedEmployees(
  context?: ScriptDb,
  options?: { filePath?: string; employees?: readonly EmployeeSeed[] }
) {
  const filePath = options?.filePath
    ? path.resolve(options.filePath)
    : resolveEmployeesCsvPath().filePath;
  const isBundledSample = isBundledSampleCsv(filePath);

  if (isRemoteOrProduction() && isBundledSample && !process.argv.includes('--allow-sample-seed')) {
    throw new Error(
      'Refusing to seed bundled sample employees with --ssh or NODE_ENV=production. Pass --file <path/to/employees.csv> for real data or --allow-sample-seed for staging demo accounts.'
    );
  }

  const employees = options?.employees ?? loadEmployeesFromCsv(filePath);
  const defaultPassword = resolveSeedPassword('DEFAULT_USER_PASSWORD', DEFAULT_USER_PASSWORD);
  const forceUpdate = process.argv.includes('--force-update');

  let ownContext: ScriptDb | null = null;
  const scriptDb = context ?? (ownContext = await getScriptDb());

  try {
    console.log(`🌱 Seeding ${employees.length} employee account(s) from ${filePath}...`);

    const counts = { created: 0, updated: 0, repaired: 0, skipped: 0 };

    for (const employee of employees) {
      const result = await upsertSeedUser(
        scriptDb.db,
        {
          ...employee,
          password: defaultPassword,
        },
        { forceUpdate }
      );

      if (result.status === 'created') counts.created += 1;
      else if (result.status === 'updated') counts.updated += 1;
      else if (result.status === 'profile-repaired') counts.repaired += 1;
      else counts.skipped += 1;
    }

    console.log(
      `✅ Employees processed: ${counts.created} created, ${counts.updated} updated, ${counts.repaired} profile-repaired, ${counts.skipped} skipped.`
    );
  } finally {
    if (ownContext) {
      await ownContext.close();
    }
  }
}

if (isMainModule(import.meta.url)) {
  seedEmployees().catch((err) => {
    console.error('❌ Failed to seed employees:', err);
    process.exitCode = 1;
  });
}
