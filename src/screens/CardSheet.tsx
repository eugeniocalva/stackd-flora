import { useEffect, useState } from 'react';
import { shareFile } from '../native/share.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { drawCard, type Card } from '../ui/card.ts';
import { Dialog } from '../ui/Dialog.tsx';

const t = text.card;

/** The card as it will be sent, before it goes anywhere. */
export function CardSheet({ card, about, close }: { card: Card; about: string; close: () => void }) {
  const [drawn, setDrawn] = useState<{ blob: Blob; url: string }>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [first] = useState(card); // what you see is what you send, also when something changes behind the sheet
  useEffect(() => {
    let url = '';
    let gone = false;
    drawCard(first).then(
      (blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setDrawn({ blob, url });
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
      URL.revokeObjectURL(url);
    };
  }, [first]);
  async function share() {
    setBusy(true);
    setFailed(false);
    await shareFile(t.file, drawn!.blob).catch(() => setFailed(true));
    setBusy(false);
  }
  return (
    <Dialog className="sheet" label={t.title} onClose={close}>
      <h2 className="big" tabIndex={-1} data-focus>
        {t.title}
      </h2>
      <p className="sub">{t.shows}</p>
      {failed && <Alert words={t.failed} />}
      <div className="preview">{drawn && <img src={drawn.url} alt={about} />}</div>
      <button type="button" className="btn primary" disabled={!drawn || busy} onClick={share}>
        {t.share}
      </button>
      <button type="button" className="btn quiet" onClick={close}>
        {t.close}
      </button>
    </Dialog>
  );
}
