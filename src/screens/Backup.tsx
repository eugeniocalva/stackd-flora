import { Archive, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BackupError } from '../engine/backup.ts';
import { dayOf, type Garden } from '../engine/plants.ts';
import { checkBackup, lastBackup, restoreBackup, saveBackup, type Checked } from '../store/backup.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Confirm } from '../ui/Confirm.tsx';
import { useToday } from '../ui/useToday.ts';
import { Page } from './Page.tsx';

const t = text.backup;

function useLast() {
  const [last, setLast] = useState<string | null>(); // null when there is none
  useEffect(() => void lastBackup().then((on) => setLast(on ?? null)), []);
  return [last, setLast] as const;
}

/** Under your plants: the way to the backup, and how old the last one is. */
export function BackupRow({ open }: { open: () => void }) {
  const today = dayOf(useToday());
  const [last] = useLast();
  return (
    <section className="card rows first">
      <button type="button" className="row" data-opens="backup" onClick={open}>
        <span className="tile plain">
          <Archive aria-hidden />
        </span>
        <span className="main">
          <span className="name">{t.title}</span>
          <span className="meta">{last === undefined ? '\u00a0' : last ? t.last(last, today) : t.never}</span>
        </span>
        <ChevronRight className="chev" aria-hidden />
      </button>
    </section>
  );
}

export function BackupPage({ garden, back }: { garden: Garden; back: () => void }) {
  const today = dayOf(useToday());
  const [last, setLast] = useLast();
  const [busy, setBusy] = useState<string>();
  const [done, setDone] = useState<string>();
  const [trouble, setTrouble] = useState<readonly [string, string]>();
  const [found, setFound] = useState<Checked>();

  async function run(words: string, act: () => Promise<string | undefined>, wrong: readonly [string, string]) {
    setBusy(words);
    setDone(undefined);
    setTrouble(undefined);
    try {
      setDone(await act());
    } catch (error) {
      setTrouble(error instanceof BackupError ? t.faults[error.fault] : wrong);
    }
    setBusy(undefined);
  }
  const save = () =>
    run(
      t.saving,
      async () => {
        const saved = await saveBackup(garden, today, (at, of) => setBusy(t.photo(at + 1, of)));
        if (!saved) return undefined;
        setLast(today);
        return saved.missing ? t.savedWithout(saved.missing) : t.saved;
      },
      t.notSaved,
    );
  const check = (file: File) => run(t.checking, async () => void setFound(await checkBackup(file)), t.faults.broken);
  function restore() {
    const backup = found!;
    setFound(undefined);
    void run(
      t.restoring,
      async () => {
        await restoreBackup(backup);
        return t.restored(backup.garden.plants.length);
      },
      t.notRestored,
    );
  }

  return (
    <Page title={t.title} back={back}>
      <p className="sub">{t.why}</p>
      <div role="status">{(busy ?? done) && <p className="card first name">{busy ?? done}</p>}</div>
      {trouble && <Alert words={trouble} />}

      <h2 className="label">{t.save}</h2>
      <section className="card">
        <p className="name">{t.holds(garden.plants.length, garden.plants.reduce((sum, { photos }) => sum + photos.length, 0))}</p>
        <p className="meta">{last ? t.last(last, today) : t.never}</p>
        <button type="button" className="btn primary first" disabled={!!busy || !garden.plants.length} onClick={save}>
          {t.saveNow}
        </button>
        <p className="note">{t.open}</p>
      </section>

      <h2 className="label">{t.restore}</h2>
      <section className="card">
        <p>{t.restoreMore}</p>
        <label className="btn quiet picker first" aria-busy={!!busy}>
          <input
            type="file"
            accept=".txt,text/plain"
            disabled={!!busy}
            aria-label={t.choose}
            onChange={(event) => {
              const [file] = event.target.files!;
              if (file) void check(file);
              event.target.value = '';
            }}
          />
          {t.choose}
        </label>
        <p className="note">{t.not}</p>
      </section>
      {found && <Confirm words={t.ask(found.on, found.garden.plants.length, found.photos, garden.plants.length)} act={restore} close={() => setFound(undefined)} />}
    </Page>
  );
}
