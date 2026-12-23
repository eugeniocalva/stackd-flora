import { Droplet } from 'lucide-react';
import { useState } from 'react';
import { newId, withCheck, type Check, type Day, type Finding } from '../engine/plants.ts';
import { weathered, type Look } from '../store/checks.ts';
import { changeGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { useReady } from '../ui/useReady.ts';
import { CheckSheet } from './CheckSheet.tsx';

const t = text.check;

/** The question about one plant, and its answers. */
export function Ask({ look: { plant, water }, today, answered }: { look: Look; today: Day; answered: (check: Check) => void }) {
  const [ready, run] = useReady();
  const [failed, setFailed] = useState(false);
  const [otherDay, setOtherDay] = useState(false);
  const answer = (found: Finding) =>
    run(async () => {
      setFailed(false);
      const check = { id: newId(), on: today, found };
      await changeGarden((garden) => withCheck(garden, plant.id, weathered(check, plant.id, garden))).then(
        () => answered(check),
        () => setFailed(true),
      );
    });
  const [yes, no] = t.answers(water, plant);
  return (
    <div className="ask">
      <p>{t.ask(water, plant)}</p>
      <div className="pair">
        <button type="button" className="btn primary" aria-disabled={!ready} onClick={() => answer('dry')}>
          <Droplet aria-hidden />
          {yes}
        </button>
        <button type="button" className="btn quiet" aria-disabled={!ready} onClick={() => answer('moist')}>
          {no}
        </button>
        <button type="button" className="btn bare" aria-disabled={!ready} onClick={() => answer('parched')}>
          {t.parched}
        </button>
        <button type="button" className="btn bare" onClick={() => setOtherDay(true)}>
          {t.otherDay}
        </button>
      </div>
      {failed && <Alert words={text.form.notSaved} />}
      {otherDay && <CheckSheet plant={plant} today={today} saved={answered} close={() => setOtherDay(false)} />}
    </div>
  );
}
