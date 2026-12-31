import { calculateYear } from './annual.ts';
import type { Adult } from './household.ts';
import { Exact } from './exact.ts';
import { type Table, orZero, part } from './table.ts';

export interface TuitionPlan {
  /** Fees the student needs this year to lower their own federal tax. This part comes first. */
  usedCents: number;
  /** Fees worth sending to a partner, parent or grandparent this year. */
  sendCents: number;
  /** What the family saves this year by sending them. */
  sendSavesCents: number;
  /** Fees left for the student's later years if some are sent, and if none are. */
  keptAfterSendingCents: number;
  keptCents: number;
  /** What the student could save later with everything kept, at this year's lowest rate. */
  keptSavesCents: number;
}

/** Schedule 11: the student uses fees first, then up to the yearly limit can go to one supporter, who can only use what they owe. */
export function tuitionPlan(student: Omit<Adult, 'tuition'>, tuitionCents: number, supporter: Adult, federal: Table): TuitionPlan {
  const tax = (adult: Adult): { federalTax: number; tuitionLeft: number } => {
    const [result] = calculateYear({ residence: 'on', adults: [adult] }, federal, null).adults;
    if (!result) throw new Error('No result');
    return result;
  };
  const kept = tax({ ...student, tuition: tuitionCents, tuitionCarriedForward: 0 }).tuitionLeft;
  const used = tuitionCents - kept;
  const allowed = orZero(Math.min(tuitionCents, federal.cents('tuition-transfer')) - used);
  const useful = Exact.of(tax(supporter).federalTax).over(federal.lowestRate).round();
  const send = Math.min(allowed, useful);
  return {
    usedCents: used, sendCents: send, sendSavesCents: part(send, federal.lowestRate),
    keptAfterSendingCents: kept - send, keptCents: kept, keptSavesCents: part(kept, federal.lowestRate),
  };
}
