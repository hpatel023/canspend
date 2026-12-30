import { Exact } from './exact.ts';
import { type Table, orZero, part } from './table.ts';

export interface CppInput {
  months: number;
  /** Pensionable earnings on T4 slips. */
  employment: number;
  /** CPP actually deducted: base and first additional together, and second additional. */
  deducted: number;
  deductedSecond: number;
  selfEmployment: number;
}

export interface CppResult {
  /** Line 30800. */
  employmentCredit: number;
  /** Line 22215. */
  employmentDeduction: number;
  /** Line 31000. */
  selfCredit: number;
  /** Line 22200. */
  selfDeduction: number;
  /** Line 42100. */
  payable: number;
  /** Line 44800. */
  overpaid: number;
}

/** CRA Schedule 8, parts 2 to 5. Line numbers in comments are the schedule's own. */
export function scheduleEight(input: CppInput, federal: Table): CppResult {
  const base = federal.rate('cpp-base-rate');
  const first = federal.rate('cpp-first-rate');
  const second = federal.rate('cpp-second-rate');
  const both = base.plus(first);
  const baseShare = base.over(both);
  const half = Exact.rate('0.5');
  const two = Exact.of(2);

  // Part 2: limits for the number of months in which CPP applied.
  const months = Exact.of(input.months).over(Exact.of(12));
  const limit = part(federal.cents('ympe'), months);
  const secondLimit = part(federal.cents('yampe'), months);
  const exemption = part(federal.cents('cpp-exemption'), months);

  // Part 3: employment.
  const p3l2 = Math.min(secondLimit, input.employment);
  const p3l4 = orZero(p3l2 - limit);
  const p3l7 = orZero(p3l2 - p3l4 - exemption);
  const actualBase = part(input.deducted, baseShare); // 9
  const actualFirst = input.deducted - actualBase; // 10
  const needBase = part(p3l7, base); // 11
  const needFirst = part(p3l7, first); // 12
  const needSecond = part(p3l4, second); // 22
  const gapBase = actualBase - needBase; // 16
  const gapFirst = actualFirst - needFirst; // 19
  const gapBoth = gapBase + gapFirst; // 20
  const gapSecond = input.deductedSecond - needSecond; // 23
  const gapAll = gapBoth + gapSecond; // 24

  // Part 3b: when too little was deducted, only what was paid counts. Extra in one part can cover another.
  const employment = (): { credit: number; deduction: number } => {
    if (gapAll > 0) return { credit: needBase, deduction: needFirst + needSecond };
    let credit = needBase;
    let usedFromSecond = 0; // 35
    if (gapBase < 0) {
      const fromFirst = gapFirst > 0 ? Math.min(gapFirst, -gapBase) : 0;
      const stillShort = -gapBase - fromFirst;
      usedFromSecond = gapSecond > 0 && stillShort > 0 ? Math.min(gapSecond, stillShort) : 0;
      credit = actualBase + fromFirst + usedFromSecond;
    }
    let firstPart = needFirst;
    if (gapFirst < 0) {
      const fromBase = gapBase > 0 ? Math.min(gapBase, -gapFirst) : 0;
      const stillShort = -gapFirst - fromBase;
      const fromSecond = gapSecond > 0 && stillShort > 0 ? Math.min(stillShort, gapSecond - usedFromSecond) : 0;
      firstPart = actualFirst + fromBase + fromSecond;
    }
    let secondPart = needSecond;
    if (gapSecond < 0) secondPart = input.deductedSecond + (gapBoth > 0 ? Math.min(gapBoth, -gapSecond) : 0);
    return { credit, deduction: firstPart + secondPart };
  };
  const work = employment();
  const none = { selfCredit: 0, selfDeduction: 0, payable: 0 };
  const onlyEmployment = { employmentCredit: work.credit, employmentDeduction: work.deduction, ...none, overpaid: orZero(gapAll) };
  const self = orZero(input.selfEmployment);
  if (self === 0) return onlyEmployment;

  if (input.employment === 0 && input.deducted === 0) {
    // Part 4: self-employment only. Both halves are paid.
    const l4 = Math.min(secondLimit, self);
    const l6 = orZero(l4 - limit);
    const l9 = orZero(l4 - l6 - exemption);
    const l10 = part(l9, base.times(two));
    const l13 = part(l9, first.times(two)) + part(l6, second.times(two));
    const credit = part(l10, half);
    return { employmentCredit: 0, employmentDeduction: 0, selfCredit: credit, selfDeduction: l10 - credit + l13, payable: l10 + l13, overpaid: 0 };
  }

  // Part 5: both kinds of earnings.
  const l7 = input.deducted - orZero(gapBoth);
  const l9 = gapBoth < 0 && gapSecond > 0 ? Math.min(gapSecond, -gapBoth) : 0;
  const l10 = l7 + l9;
  const l13 = input.deductedSecond - orZero(gapSecond);
  const l15 = gapBoth > 0 && gapSecond < 0 ? Math.min(gapBoth, -gapSecond) : 0;
  const l16 = l13 + l15;
  const l19 = orZero(limit - exemption);
  const l21 = orZero(l19 - Exact.of(l10).over(both).round());
  const l22 = Math.min(self, l21);
  const l25 = orZero(exemption - input.employment);
  const l29 = orZero(l25 - orZero(self - l19));
  const l30 = orZero(l22 - l29);
  let l42 = 0;
  if (self + p3l2 > limit) {
    const l36 = secondLimit - limit - Exact.of(l16).over(second).round();
    l42 = orZero(Math.min(l36, self - l25 - l30));
  }
  if (l30 === 0 && l42 === 0) return onlyEmployment;
  const l43 = part(l30, base.times(two));
  const l44 = part(l30, first.times(two));
  const l45 = part(l42, second.times(two));
  const l49 = l43 + l44 + l45 - 2 * orZero(gapAll);
  const l70 = part(l43, half);
  const l71 = part(l44, half);
  const l73 = orZero(gapAll);
  const l74 = l70 + l71 - l73;
  const a75 = Math.min(l70 + l71, l73);
  const l75 = part(a75, baseShare);
  const l84 = part(l45, half);
  const l87 = l74 < 0 ? orZero(l84 + l74) : l84;
  return {
    employmentCredit: work.credit,
    employmentDeduction: work.deduction,
    selfCredit: l70,
    selfDeduction: l70 - l75 + l71 + (l71 - (a75 - l75)) + l84 + l87,
    payable: orZero(l49),
    overpaid: l49 < 0 ? part(-l49, half) : 0,
  };
}
