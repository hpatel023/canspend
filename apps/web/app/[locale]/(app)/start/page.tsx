import { Start } from '../../../../components/start.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.start);

export default function Page() {
  return <Start />;
}
