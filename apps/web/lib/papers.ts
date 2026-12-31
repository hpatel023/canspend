import type { HouseholdAssessment } from '@charles/eligibility';
import { ROUTINE, groupOf, inPlanOrder } from './results.ts';

type Text = { en: string; fr: string };
export interface Paper {
  /** The English name, which also marks the paper as gathered. */
  id: string;
  item: Text;
  whereToGet: Text;
  /** Needed only when the agency asks for it. */
  ifAsked: boolean;
  programs: { id: string; name: Text }[];
}

/** Records that word the same paper differently. */
const SAME: Record<string, string | undefined> = { 'Banking information, for direct deposit': 'Bank details for direct deposit' };
const IF_ASKED = /\bonly if\b|\bif CRA asks\b/;

/** Every paper the household's likely claims call for, each listed once, with the claims it is for. The most used come first. */
export function papersFor(all: readonly HouseholdAssessment[]): Paper[] {
  const papers = new Map<string, Paper>();
  for (const a of inPlanOrder(all)) {
    if (!['gateway', 'claim', 'tax', 'plan'].includes(groupOf(a)) || ROUTINE.has(a.program.id)) continue;
    for (const d of a.program.claim?.documents ?? []) {
      const id = SAME[d.item.en] ?? d.item.en;
      const paper = papers.get(id) ?? { id, item: d.item, whereToGet: d.whereToGet, ifAsked: IF_ASKED.test(d.item.en), programs: [] };
      if (!paper.programs.some((p) => p.id === a.program.id)) paper.programs.push({ id: a.program.id, name: a.program.name });
      papers.set(id, paper);
    }
  }
  return [...papers.values()].sort((a, b) => b.programs.length - a.programs.length);
}
