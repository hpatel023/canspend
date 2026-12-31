import type { HouseholdAssessment } from '@charles/eligibility';
import type { StageId } from './ages.ts';
import { groupOf } from './results.ts';
import type { Saved } from './saved.ts';

export type StepId = 'answers' | 'file' | 'claim' | 'budget' | 'goal' | 'bills';
export interface Step {
  id: StepId;
  done: boolean;
}

/** The first claim worth making, in the claim plan's order. A loan comes last, because it must be paid back. */
export const topClaim = (ranked: readonly HouseholdAssessment[]): HouseholdAssessment | undefined => {
  const free = ranked.filter((a) => a.program.type !== 'loan');
  return free.find((a) => groupOf(a) === 'gateway') ?? free.find((a) => groupOf(a) === 'claim') ?? ranked.find((a) => groupOf(a) === 'gateway');
};

/** A short list of what this household should do next, from its own answers. Filing comes before claims because most payments depend on it. */
export function nextSteps(saved: Saved, adults: number, ranked: readonly HouseholdAssessment[], questionsLeft: number): Step[] {
  const filed = saved.people.slice(0, adults).map((p) => p.answers['person.filedLatestReturn']);
  const started = ranked.some((a) => a.claim === 'claimed' || (saved.tracked[a.key]?.status ?? 'not-started') !== 'not-started');
  const steps: (Step | null)[] = [
    questionsLeft > 0 ? { id: 'answers', done: false } : null,
    filed.some((f) => f !== undefined) ? { id: 'file', done: filed.every((f) => f === true) } : null,
    started || topClaim(ranked) ? { id: 'claim', done: started } : null,
    { id: 'budget', done: saved.items.length > 0 },
    { id: 'goal', done: saved.goals.length > 0 },
    { id: 'bills', done: saved.subscriptions.length > 0 },
  ];
  return steps.filter((s) => s !== null);
}

/** The stage of life for an adult's age, the same groups as the Money by age page. */
export const stageFor = (age: number): StageId => (age < 25 ? 'starting' : age < 45 ? 'building' : age < 60 ? 'middleLife' : age < 65 ? 'near' : 'retired');
