import { Settings } from '../../../../components/settings.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.settings);

export default function Page() {
  return <Settings />;
}
