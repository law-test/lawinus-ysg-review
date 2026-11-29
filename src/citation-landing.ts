import type {Citation, LocatorPin, Note} from './reader-api';

export type Locator = {
  locatorStatus?: 'verified' | 'unresolved' | 'whole';
  locatorLabel?: string;
  locatorPages?: LocatorPin[];
  unresolvedPrintedPages?: (number|string)[];
  unresolvedLocators?: string[];
  sourcePage?: number;
};

export function knownPages(citation?: Citation): number[] {
  if (!citation || citation.locatorStatus === 'unresolved' || citation.locatorStatus === 'whole') return [];
  const pages = citation.previewPages?.filter(p => Number.isInteger(p) && p > 0) || [];
  if (pages.length) return [...new Set(pages)];
  return (citation.verified || citation.locatorStatus === 'verified') && citation.page && citation.page > 0 ? [citation.page] : [];
}

export function selectBibliographyCitation(notes: Note[], sourceId: string, sheet: number, noteNumber?: number) {
  const matches = notes.filter(note => note.sources.some(source => source.id === sourceId));
  if (noteNumber !== undefined) {
    const requested = matches.find(note => note.number === noteNumber);
    if (requested) return requested;
  }
  const verified = matches.filter(note => knownPages(note.sources.find(source => source.id === sourceId)).length > 0);
  return verified.find(note => note.page === sheet) || verified[0] || matches.find(note => note.page === sheet) || matches[0];
}

export function literatureLanding(citation: Citation | undefined, occurrence: Locator | undefined) {
  const status = occurrence?.locatorStatus || citation?.locatorStatus;
  if (status === 'unresolved' || status === 'whole') return {status, pages: [] as number[]};
  const pages = occurrence?.locatorPages?.length ? occurrence.locatorPages.map(pin=>pin.page) : knownPages(citation);
  const specific = occurrence?.sourcePage;
  // Older geometry used the first sheet as a placeholder even for a pinpoint.
  const page = specific && (specific > 1 || occurrence?.locatorStatus === 'verified') ? specific : pages[0];
  return {status: page ? 'verified' as const : status, page, pages};
}

