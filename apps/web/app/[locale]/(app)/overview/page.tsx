import { Overview } from '../../../../components/overview.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.overview);

export default function Page() {
  return <Overview />;
}
