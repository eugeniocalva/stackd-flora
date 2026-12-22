import credits from './photos.json';

/** Whose photo it is, for every guide. */
export const CREDITS: Record<string, { by: string; licence: string; page: string }> = credits;

export const photoOf = (id: string) => `/plants/${id}.webp`;
/** 144 px square, for a row in a list. */
export const smallPhotoOf = (id: string) => `/plants/${id}-small.webp`;

/** The text of a licence. The public domain has none. */
export function licenceUrl(licence: string): string | undefined {
  if (licence === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  const [, kind, version] = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(licence) ?? [];
  return kind && `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`;
}
