import { Bills } from '../../../../components/bills.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.bills);

export default function Page() {
  return <Bills />;
}
