import { Pay } from '../../../../components/pay.tsx';
import { titled } from '../../../../lib/titled.ts';

export const generateMetadata = titled((t) => t.nav.pay);

export default function Page() {
  return <Pay />;
}
