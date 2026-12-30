import { Ready } from '../../../components/ready.tsx';
import { localeOf, titled } from '../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.ready.title);

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  return <Ready locale={await localeOf(props)} />;
}
