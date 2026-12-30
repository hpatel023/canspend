import { z } from 'zod';
import { HttpsUrl, IsoDate, Jurisdiction, Slug, Text } from './common.ts';

export const Excluded = z.array(
  z.strictObject({ id: Slug, name: Text, jurisdiction: Jurisdiction, reason: Text, url: HttpsUrl, checkedOn: IsoDate }),
);

/** Cancellation pages belong to the company, so they are not limited to government sites. */
export const Merchants = z.array(z.strictObject({ id: Slug, name: Text, cancelUrl: HttpsUrl, checkedOn: IsoDate }));
