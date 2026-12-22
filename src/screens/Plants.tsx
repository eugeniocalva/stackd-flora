import { text } from '../text/en.ts';
import { Empty, Monstera } from '../ui/Empty.tsx';

export function Plants() {
  const t = text.plants;
  return (
    <>
      <h1>{t.title}</h1>
      <div className="first">
        <Empty drawing={<Monstera />} title={t.empty} more={t.emptyMore} phase="FL-2" />
      </div>
    </>
  );
}
