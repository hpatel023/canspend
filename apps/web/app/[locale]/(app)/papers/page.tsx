import { Papers } from '../../../../components/papers.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.papers.title);

export default function Page() {
  return <Papers />;
}
