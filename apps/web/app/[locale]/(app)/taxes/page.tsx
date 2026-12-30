import { Taxes } from '../../../../components/taxes.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.taxes);

export default function Page() {
  return <Taxes />;
}
