import { Budget } from '../../../../components/budget.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.budget);

export default function Page() {
  return <Budget />;
}
