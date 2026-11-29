import rows from './footnote-rows.json';
import type { PageTarget } from './page-text';

export const printedFootnotes = rows as Record<string, number[]>;
const sheetsByNote = new Map<number, number[]>();
for (const [sheet, numbers] of Object.entries(printedFootnotes)) {
  for (const number of new Set(numbers)) {
    if (!number) continue;
    const sheets = sheetsByNote.get(number) || [];
    sheets.push(Number(sheet));
    sheetsByNote.set(number, sheets);
  }
}

export function printedSheets(number: number) {
  return sheetsByNote.get(number) || [];
}

// A native footnote consists of a printed label and one or more lines.
// Its superscript in the main text remains an independent call to that note.
export function groupPrintedFootnotes(targets: PageTarget[], sheet: number) {
  const blocks = new Map<number, PageTarget>();
  const other: PageTarget[] = [];
  for (const target of targets) {
    const printed = target.nativeKind === 'footnote-marker' || target.nativeKind === 'footnote-text';
    if (target.kind !== 'note' || !target.number || !printed || target.sourceId || target.sourceGroup) {
      other.push(target);
      continue;
    }
    const existing = blocks.get(target.number);
    if (existing) {
      existing.rects!.push(target);
    } else {
      blocks.set(target.number, {
        ...target,
        noteNumber: target.number,
        noteGroup: 'footnote-' + target.number,
        firstPage: printedSheets(target.number)[0] ?? sheet,
        rects: [target],
      });
    }
  }
  return other.concat([...blocks.values()]);
}
