import { text } from '../text/en.ts';
import { Calathea, Empty } from '../ui/Empty.tsx';

export function Library() {
  const t = text.library;
  return (
    <>
      <h1>{t.title}</h1>
      <div className="first">
        <Empty drawing={<Calathea />} title={t.empty} more={t.emptyMore} phase="FL-1" />
      </div>
    </>
  );
}
