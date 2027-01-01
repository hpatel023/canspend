import type { z } from 'zod';
import { OfficialHosts, isOfficial, matchesHost } from './common.ts';
import { Discovery, Excluded, KeyDates, Merchants, Planning } from './lists.ts';
import { Program } from './program.ts';
import { TaxYear } from './tax.ts';

export interface DataFile {
  /** Path relative to the data folder, with forward slashes. */
  path: string;
  text: string;
}

/** Checks every data file and returns one plain-language line per problem. */
export function validateData(files: readonly DataFile[], today: string): string[] {
  const errors: string[] = [];
  const report = (path: string, message: string): void => {
    errors.push(`${path}: ${message}`);
  };

  const parse = <T>(file: DataFile, schema: z.ZodType<T>): T | undefined => {
    let json: unknown;
    try {
      json = JSON.parse(file.text);
    } catch {
      report(file.path, 'is not valid JSON');
      return undefined;
    }
    const result = schema.safeParse(json);
    if (result.success) return result.data;
    for (const issue of result.error.issues) report(file.path, `${issue.path.join('.') || '(file)'}: ${issue.message}`);
    return undefined;
  };

  const required = <T>(path: string, schema: z.ZodType<T>): T | undefined => {
    const file = files.find((f) => f.path === path);
    if (file) return parse(file, schema);
    report(path, 'is missing');
    return undefined;
  };

  const hosts = required('official-hosts.json', OfficialHosts);
  const excluded = required('excluded.json', Excluded) ?? [];
  const merchants = required('merchants.json', Merchants) ?? [];

  const dates = required('dates.json', KeyDates) ?? [];
  const discovery = required('discovery.json', Discovery) ?? [];
  const planning = required('planning.json', Planning);

  const checkDate = (path: string, date: string): void => {
    if (date > today) report(path, `date ${date} is in the future`);
  };
  const checkOfficial = (path: string, url: string): void => {
    if (hosts && !isOfficial(url, hosts)) report(path, `${url} is not on an official site`);
  };
  const checkUnique = (path: string, ids: readonly string[]): void => {
    for (const id of new Set(ids.filter((v, i) => ids.indexOf(v) !== i))) report(path, `"${id}" appears twice`);
  };

  for (const n of hosts?.named ?? []) {
    checkDate('official-hosts.json', n.checkedOn);
    if (hosts && !matchesHost(n.namedOn, hosts.government)) {
      report('official-hosts.json', `${n.host} must be named on a government page`);
    }
  }
  for (const m of merchants) checkDate('merchants.json', m.checkedOn);
  checkUnique('merchants.json', merchants.map((m) => m.id));
  for (const d of dates) {
    checkDate('dates.json', d.checkedOn);
    checkOfficial('dates.json', d.url.en);
    checkOfficial('dates.json', d.url.fr);
  }
  checkUnique('dates.json', dates.map((d) => d.id));
  for (const s of planning ? Object.values(planning).flatMap((group) => group.sources) : []) {
    checkDate('planning.json', s.checkedOn);
    checkOfficial('planning.json', s.url.en);
    checkOfficial('planning.json', s.url.fr);
  }
  for (const e of excluded) {
    checkDate('excluded.json', e.checkedOn);
    checkOfficial('excluded.json', e.url);
  }
  checkUnique('excluded.json', excluded.map((e) => e.id));

  for (const d of discovery) checkOfficial('discovery.json', d.url);
  checkUnique('discovery.json', discovery.map((d) => d.url));

  const programs = new Map<string, { path: string; program: Program }>();
  for (const file of files) {
    if (['official-hosts.json', 'excluded.json', 'merchants.json', 'dates.json', 'discovery.json', 'planning.json'].includes(file.path)) continue;
    const [kind, folder, name, ...rest] = file.path.split('/');
    if (rest.length > 0 || !folder || !name?.endsWith('.json') || (kind !== 'tax' && kind !== 'programs')) {
      report(file.path, 'is not in a recognized place');
      continue;
    }
    const base = name.slice(0, -'.json'.length);

    if (kind === 'tax') {
      const tax = parse(file, TaxYear);
      if (!tax) continue;
      if (String(tax.year) !== folder || tax.jurisdiction !== base) report(file.path, 'year or jurisdiction does not match the file path');
      for (const s of tax.sources) {
        checkDate(file.path, s.checkedOn);
        checkOfficial(file.path, s.url);
      }
      continue;
    }

    const program = parse(file, Program);
    if (!program) continue;
    if (program.jurisdiction !== folder || program.id !== base) report(file.path, 'jurisdiction or id does not match the file path');
    const twin = programs.get(program.id);
    if (twin) report(file.path, `id is already used by ${twin.path}`);
    programs.set(program.id, { path: file.path, program });
    if (excluded.some((e) => e.id === program.id)) report(file.path, 'is also listed in excluded.json');
    if (program.verifiedOn) checkDate(file.path, program.verifiedOn);
    for (const s of program.sources) {
      checkDate(file.path, s.checkedOn);
      checkOfficial(file.path, s.url);
    }
    if (program.claim) {
      checkOfficial(file.path, program.claim.applyUrl);
      for (const f of program.claim.forms) checkOfficial(file.path, f.pageUrl);
    }
    if (program.reviewStatus === 'published' && program.status === 'upcoming' && program.effectiveFrom && program.effectiveFrom <= today) {
      report(file.path, 'has started, so its status can no longer be "upcoming"');
    }
    if (program.status === 'active' && program.effectiveFrom && program.effectiveFrom > today) {
      report(file.path, 'has not started, so its status cannot be "active"');
    }
    if (program.status === 'active' && program.effectiveTo && program.effectiveTo < today) {
      report(file.path, 'has ended, so its status cannot be "active"');
    }
  }

  for (const { path, program } of programs.values()) {
    for (const field of ['excludes', 'reduces', 'unlocks'] as const) {
      for (const id of program[field]) {
        if (id === program.id) report(path, `${field} refers to the program itself`);
        else if (!programs.has(id)) report(path, `${field} refers to "${id}", which does not exist`);
      }
    }
  }
  for (const d of dates) for (const id of d.programs) if (!programs.has(id)) report('dates.json', `${d.id} refers to "${id}", which does not exist`);
  return errors;
}
