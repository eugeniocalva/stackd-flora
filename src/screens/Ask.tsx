import { Droplet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { newId, withCheck, type Check, type Day, type Finding } from '../engine/plants.ts';
import { weathered, type Look } from '../store/checks.ts';
import { changeGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { CheckSheet } from './CheckSheet.tsx';

const t = text.check;

/** The question about one plant, and its answers. */
export function Ask({ look: { plant, water }, today, answered }: { look: Look; today: Day; answered: (check: Check) => void }) {
  // The next plant's buttons appear right where the last ones were, so the second tap of a double tap must not count.
  const [ready, setReady] = useState(false);
  const answering = useRef(false); // counts at once, before the buttons are drawn again
  const [failed, setFailed] = useState(false);
  const [otherDay, setOtherDay] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);

  async function answer(found: Finding) {
    if (!ready || answering.current) return;
    answering.current = true;
    setReady(false);
    setFailed(false);
    const check = { id: newId(), on: today, found };
    try {
      await changeGarden((garden) => withCheck(garden, plant.id, weathered(check, plant.id, garden)));
      answered(check);
    } catch {
      setFailed(true);
    }
    answering.current = false;
    setReady(true);
  }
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
