import { Bell, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { dayOf, type Garden } from '../engine/plants.ts';
import { planReminders } from '../engine/reminders.ts';
import { dueDays } from '../store/checks.ts';
import { setReminder, useReminder, type ReminderState } from '../store/reminder.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { useToday } from '../ui/useToday.ts';

const t = text.reminder;

/** Offers the daily reminder once. After that it is a row that says how it is set. */
export function Reminder({ garden }: { garden: Garden }) {
  const reminder = useReminder();
  const [open, setOpen] = useState(false);
  if (!reminder) return null;
  const bell = (
    <span className="tile">
      <Bell aria-hidden />
    </span>
  );
  return (
    <>
      <h2 className="label">{t.title}</h2>
      {reminder.on === undefined ? (
        <section className="card">
          <div className="shown">
            {bell}
            <span className="main">
              <span className="name">{t.offer}</span>
              <span className="meta">{t.offerMore}</span>
            </span>
          </div>
          <div className="pair">
            <button type="button" className="btn primary" onClick={() => setReminder({ on: true })}>
              {t.yes}
            </button>
            <button type="button" className="btn quiet" onClick={() => setReminder({ on: false })}>
              {t.no}
            </button>
          </div>
        </section>
      ) : (
        <section className="card rows">
          <button type="button" className="row" onClick={() => setOpen(true)}>
            {bell}
            <span className="main">
              <span className="name">{t.title}</span>
              <span className="meta">{t.state(reminder)}</span>
            </span>
            <ChevronRight className="chev" aria-hidden />
          </button>
        </section>
      )}
      {open && <ReminderSheet garden={garden} reminder={reminder} close={() => setOpen(false)} />}
    </>
  );
}

function ReminderSheet({ garden, reminder: { on, at, allowed }, close }: { garden: Garden; reminder: ReminderState; close: () => void }) {
  const now = useToday();
  const [next] = on && allowed === 'granted' ? planReminders(dueDays(garden, now), at, now) : [];
  return (
    <Dialog className="sheet" label={t.title} onClose={close}>
      <h2 className="big" tabIndex={-1} data-focus>
        {t.title}
      </h2>
      <p className="sub">{t.more}</p>
      {on && allowed === 'denied' && <Alert words={t.refused} />}
      <div className="form">
        <Choice label={t.switch} options={t.sides} value={on ? 'on' : 'off'} change={(side) => side && setReminder({ on: side === 'on' })} />
        {on && (
          <label className="field">
            {t.at}
            <input className="input" type="time" value={at} onChange={(event) => event.target.value && setReminder({ at: event.target.value })} />
          </label>
        )}
        {next && <p className="note">{t.next(next.on, at, next.plants, dayOf(now))}</p>}
      </div>
      <button type="button" className="btn primary" onClick={close}>
        {t.done}
      </button>
    </Dialog>
  );
}
