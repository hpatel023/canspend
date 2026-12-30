import { Plans } from '../../../../components/plans.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.plans);

export default function Page() {
  return <Plans />;
}
