import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { type DataFile, validateData } from '@charles/data-schema';

/** Usage: node scripts/validate-data.ts [data folder] */
const root = process.argv[2] ?? join(import.meta.dirname, '..', 'data');

const files: DataFile[] = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
  .map((entry) => {
    const full = join(entry.parentPath, entry.name);
    return { path: relative(root, full).split(sep).join('/'), text: readFileSync(full, 'utf8') };
  });

// en-CA formats dates as YYYY-MM-DD.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());
const errors = validateData(files, today);

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\nData validation failed: ${String(errors.length)} problem(s).`);
  process.exitCode = 1;
} else {
  console.log(`Data validation passed: ${String(files.length)} file(s) checked.`);
}
