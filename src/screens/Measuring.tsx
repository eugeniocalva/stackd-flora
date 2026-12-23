// Taking one reading: the button, the black screen while it lasts, and what can go wrong.
import { useEffect, useRef, useState } from 'react';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { ChevronDown } from 'lucide-react';
import type { Reading } from '../engine/light.ts';
import { isSimulated, LightError, measure, type LightFault, type Step } from '../native/light.ts';
import { SCENES, simulation, type Scene } from '../native/lightSimulator.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Dialog } from '../ui/Dialog.tsx';

const t = text.light;

/** A finished measurement: what the camera says, before any adjustment. */
export interface Taken extends Reading {
  /** ISO time. */
  at: string;
  model: string;
}

/** `start` measures and hands over the reading. `parts` belongs on the page: the black screen, or what went wrong. */
export function useMeasuring(done: (taken: Taken) => void) {
  const [step, setStep] = useState<Step | 'starting' | null>(null);
  const [fault, setFault] = useState<LightFault | null>(null);
  const cancel = useRef(new AbortController());

  // Leaving the app stops the camera, so the measurement ends there too.
  useEffect(() => {
    const left = () => document.hidden && cancel.current.abort();
    document.addEventListener('visibilitychange', left);
    return () => document.removeEventListener('visibilitychange', left);
  }, []);

  async function start() {
    const { signal } = (cancel.current = new AbortController());
    setFault(null);
    setStep('starting');
    try {
      const reading = await measure(setStep, signal);
      done({ ...reading, at: new Date().toISOString() });
      Haptics.notification({ type: NotificationType.Success }).catch(() => {}); // not every browser can buzz
    } catch (error) {
      if (!signal.aborted) setFault(error instanceof LightError ? error.fault : 'noCamera');
    } finally {
      setStep(null);
    }
  }
  const parts = (
    <>
      {fault && <Alert words={t.faults[fault]} />}
      {step && <Measuring step={step} cancel={() => cancel.current.abort()} />}
    </>
  );
  return { start, parts };
}

/** How to lay the phone down. Open until you have done it once. */
export const HowTo = ({ steps, open }: { steps: string[]; open: boolean }) => (
  <>
    <details className="card fold" open={open}>
      <summary>
        <span className="name">{t.how}</span>
        <ChevronDown className="chev" aria-hidden />
      </summary>
      <ol className="steps">
        {steps.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </details>
    {isSimulated && <SimulatorPanel />}
  </>
);

function Measuring({ step, cancel }: { step: Step | 'starting'; cancel: () => void }) {
  const name = step === 'starting' ? step : step.name;
  const words = { starting: t.starting, countdown: t.stepBack, settling: t.settling, reading: t.reading };
  return (
    <Dialog className="darkroom" label={t.measuring} onClose={cancel}>
      <p className="huge">{step !== 'starting' && step.name === 'countdown' && step.left}</p>
      <p className="big" role="status">
        {words[name]}
      </p>
      <button type="button" className="btn" onClick={cancel}>
        {t.cancel}
      </button>
    </Dialog>
  );
}

/** Only in a browser: chooses what the pretend camera sees. */
function SimulatorPanel() {
  const s = text.simulator;
  const [choice, setChoice] = useState<string>(simulation.fault === 'none' ? simulation.scene : simulation.fault);
  function choose(value: string) {
    const isScene = value in SCENES;
    if (isScene) simulation.scene = value as Scene;
    simulation.fault = isScene ? 'none' : (value as LightFault);
    setChoice(value);
  }
  return (
    <section className="card simulator">
      <p className="name">{s.title}</p>
      <p className="meta">{s.more}</p>
      <label className="field first">
        {s.place}
        <select className="input" value={choice} onChange={(event) => choose(event.target.value)}>
          {Object.entries(s.scenes).map(([scene, name]) => (
            <option key={scene} value={scene}>
              {name}
            </option>
          ))}
          <optgroup label={s.problems}>
            {Object.entries(s.faults).map(([fault, name]) => (
              <option key={fault} value={fault}>
                {name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {choice in SCENES && <p className="note">{s.meter(SCENES[choice as Scene])}</p>}
    </section>
  );
}
