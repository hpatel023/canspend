/**
 * Exact fractions of a cent. Tax formulas chain several rates together, and rounding in the middle (or using
 * floating point) can move a result, so values stay exact until a form or guide says to round.
 */
export class Exact {
  readonly n: bigint;
  readonly d: bigint;

  private constructor(n: bigint, d: bigint) {
    this.n = n;
    this.d = d;
  }

  static readonly ZERO = new Exact(0n, 1n);

  static make(n: bigint, d: bigint): Exact {
    if (d === 0n) throw new RangeError('Division by zero');
    if (n === 0n) return Exact.ZERO;
    const sign = d < 0n ? -1n : 1n;
    let a = n < 0n ? -n : n;
    let b = d < 0n ? -d : d;
    while (b !== 0n) [a, b] = [b, a % b];
    return new Exact((sign * n) / a, (sign * d) / a);
  }

  /** A whole number: cents, a count of months, or a number of pay periods. */
  static of(value: number): Exact {
    if (!Number.isSafeInteger(value)) throw new RangeError(`Expected a whole number, got ${String(value)}`);
    return new Exact(BigInt(value), 1n);
  }

  /** A rate written as a decimal string, such as "0.0575". */
  static rate(text: string): Exact {
    const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
    if (!match) throw new RangeError(`Expected a decimal string, got "${text}"`);
    const decimals = match[2] ?? '';
    return Exact.make(BigInt((match[1] ?? '') + decimals), 10n ** BigInt(decimals.length));
  }

  plus(o: Exact): Exact {
    return Exact.make(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  minus(o: Exact): Exact {
    return Exact.make(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  times(o: Exact): Exact {
    return Exact.make(this.n * o.n, this.d * o.d);
  }
  over(o: Exact): Exact {
    return Exact.make(this.n * o.d, this.d * o.n);
  }
  isMoreThan(o: Exact): boolean {
    return this.n * o.d > o.n * this.d;
  }
  min(o: Exact): Exact {
    return this.isMoreThan(o) ? o : this;
  }
  max(o: Exact): Exact {
    return this.isMoreThan(o) ? this : o;
  }
  /** Forms say 'if negative, enter "0"'. */
  orZero(): Exact {
    return this.max(Exact.ZERO);
  }

  /** Rounds to the nearest whole number; exactly half rounds away from zero, as the CRA guides require. */
  round(): number {
    const size = this.n < 0n ? -this.n : this.n;
    const rounded = Number((2n * size + this.d) / (2n * this.d));
    return this.n < 0n && rounded !== 0 ? -rounded : rounded;
  }
  /** Drops the fraction, as the CPP basic exemption per pay period requires. */
  floor(): number {
    return Number(this.n / this.d);
  }
}

/** `cents` multiplied by a decimal-string rate, rounded to the cent. */
export function percentOf(cents: number, rate: string): number {
  return Exact.of(cents).times(Exact.rate(rate)).round();
}
