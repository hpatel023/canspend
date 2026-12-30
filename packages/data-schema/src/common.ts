import { z } from 'zod';

export const JURISDICTIONS = ['ca', 'ab', 'bc', 'mb', 'nb', 'nl', 'ns', 'nt', 'nu', 'on', 'pe', 'qc', 'sk', 'yt'] as const;
export const Jurisdiction = z.enum(JURISDICTIONS);

export const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use lowercase words joined by hyphens');
export const Text = z.string().trim().min(1);
export const Bilingual = z.strictObject({ en: Text, fr: Text });

/** Money is always a whole number of cents. */
export const Cents = z.int();
export const NonNegativeCents = Cents.min(0);

/** Rates are decimal strings from "0" to "1", so no precision is lost: 15% is "0.15". */
export const Rate = z.string().regex(/^(0(\.\d+)?|1(\.0+)?)$/, 'write a rate as a decimal string between "0" and "1"');

/** A real calendar date. z.iso.date() also rejects dates such as 2026-02-30. */
export const IsoDate = z.iso.date();
export const HttpsUrl = z.url({ protocol: /^https$/ });

export const OfficialHosts = z.strictObject({
  /** Government domains. Subdomains are included. */
  government: z.array(Text).min(1),
  /** Crown corporations and administrators, each with the government page that names it. */
  named: z.array(z.strictObject({ host: Text, namedOn: HttpsUrl, checkedOn: IsoDate })),
});
export type OfficialHosts = z.infer<typeof OfficialHosts>;

export function matchesHost(url: string, hosts: readonly string[]): boolean {
  const host = new URL(url).hostname.toLowerCase();
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
}

export function isOfficial(url: string, hosts: OfficialHosts): boolean {
  return matchesHost(url, [...hosts.government, ...hosts.named.map((n) => n.host)]);
}
