import { Summary } from '../../../../components/summary.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.summary.title);

export default function Page() {
  return <Summary />;
}
