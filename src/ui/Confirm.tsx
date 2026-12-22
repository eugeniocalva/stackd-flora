import { Dialog } from './Dialog.tsx';

interface Props {
  words: { title: string; more: string; yes: string; no: string };
  act: () => void;
  close: () => void;
}

/** Asks before something is lost for good. The harmless button has the focus. */
export function Confirm({ words: { title, more, yes, no }, act, close }: Props) {
  return (
    <Dialog className="sheet" label={title} onClose={close}>
      <h2 className="big">{title}</h2>
      <p className="sub">{more}</p>
      <button type="button" className="btn danger" onClick={act}>
        {yes}
      </button>
      <button type="button" className="btn quiet" data-focus onClick={close}>
        {no}
      </button>
    </Dialog>
  );
}
