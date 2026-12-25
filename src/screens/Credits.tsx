import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { GUIDES } from '../library/guides.ts';
import { CREDITS, licenceUrl } from '../library/photos.ts';
import { SOURCES } from '../library/sources.ts';
import { text } from '../text/en.ts';
import { OutLink, Page } from './Page.tsx';

const byCommon = [...GUIDES].sort((a, b) => a.common.localeCompare(b.common, 'en'));
const licences = [...new Set(Object.values(CREDITS).map((photo) => photo.licence))].filter(licenceUrl).sort();

export function Credits({ back }: { back: () => void }) {
  const t = text.credits;
  const [legal, setLegal] = useState('');
  return (
    <Page title={t.title} back={back}>
      <p className="sub">{t.more}</p>
      <h2 className="label">{t.facts}</h2>
      <ul className="card links">
        {Object.entries(SOURCES).map(([id, [who, what, url]]) => (
          <OutLink key={id} href={url} name={who} more={what} />
        ))}
      </ul>
      <h2 className="label">{t.names}</h2>
      <ul className="card links">
        <OutLink href="https://www.wikidata.org/" name="Wikidata" more={t.wikidata} />
      </ul>
      <h2 className="label">{t.recognise}</h2>
      <p className="note under">{t.recogniseMore}</p>
      <ul className="card links">
        <OutLink href="https://huggingface.co/brunopaiva15/iris" name="Iris 9" more={t.model} />
        <OutLink href="https://github.com/eugeniocalva/stackd-flora/blob/main/tools/examples.json" name={t.examplesName} more={t.examples} />
        <OutLink href="https://github.com/google-ai-edge/LiteRT" name="LiteRT" more={t.engine} />
      </ul>
      <h2 className="label">{t.photos}</h2>
      <p className="note under">{t.photosMore}</p>
      <ul className="card links">
        {byCommon.map(({ id, common }) => (
          <OutLink key={id} href={CREDITS[id].page} name={common} more={`${CREDITS[id].by}, ${CREDITS[id].licence}`} />
        ))}
      </ul>
      <h2 className="label">{t.licences}</h2>
      <ul className="card links">
        {licences.map((licence) => (
          <OutLink key={licence} href={licenceUrl(licence)!} name={licence} />
        ))}
      </ul>
      <h2 className="label">{t.software}</h2>
      <details className="card fold" onToggle={() => legal || void fetch('/licences.txt').then((file) => file.text()).then(setLegal)}>
        <summary>
          <span className="name">{t.legal}</span>
          <ChevronDown className="chev" aria-hidden />
        </summary>
        <p className="legal">{legal}</p>
      </details>
    </Page>
  );
}
