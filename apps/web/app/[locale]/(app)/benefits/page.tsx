import { Benefits } from '../../../../components/benefits.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.benefits);

export default function Page() {
  return <Benefits />;
}
