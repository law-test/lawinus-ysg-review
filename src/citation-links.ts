import data from './citation-link-data.json';
import spanData from './law-citation-spans.json';
import type {PageTarget} from './page-text';

const cases:Record<string,string>=data.sourceCases;
const destinations:Record<string,string>=data.caseDestinations;
const extra=data.extra as Record<string,PageTarget[]>;
const external=new Set(Object.values(extra).flat().filter(t=>t.kind==='external').map(t=>t.url));

export function bibliographyURL(url?:string){
  if(!url)return undefined;
  try{const parsed=new URL(url);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password&&!parsed.hostname.endsWith('.supabase.co')?parsed.href:undefined;}catch{return undefined;}
}

const additionalPublishers:Record<string,string>={
  'lbox.kr':'엘박스', 'bigcase.ai':'빅케이스', 'taxlaw.nts.go.kr':'국세법령정보시스템',
  'www.legislation.gov.uk':'영국 법령정보', 'www.british-history.ac.uk':'British History Online',
  'jahis.law.nagoya-u.ac.jp':'나고야대학 일본법령색인',
};

export function additionalPublisher(raw?:string){
  const href=bibliographyURL(raw);
  if(!href)return undefined;
  const name=additionalPublishers[new URL(href).hostname];
  return name?{href,name}:undefined;
}

export function catalogCase(sourceId?:string,record?:{caseNumbers?:string[]},inNote?:string[]){
  const numbers=record?.caseNumbers;
  return numbers?.find(number=>inNote?.includes(number))||numbers?.[0]||(sourceId?cases[sourceId]:undefined);
}

export function caseDestination(number:string){
  return destinations[number];
}

type CitationSpan = Pick<PageTarget, 'line' | 'label' | 'x' | 'y' | 'w' | 'h' | 'noteStart' | 'noteEnd'>;
type SpanEdit = {
  guard: [number, number, string];
  replace?: CitationSpan[];
  append?: CitationSpan[];
};
const citationSpans = spanData as unknown as Record<string, Record<string, SpanEdit>>;

// A printed citation can continue on the next line. Each rectangle opens the same
// verified destination; noteStart/noteEnd refer to the entire unwrapped citation.
function applyCitationSpans(page: number, targets: PageTarget[]): PageTarget[] {
  const edits = citationSpans[page];
  if (!edits) return targets;
  return targets.flatMap((target, index) => {
    const edit = edits[index];
    if (!edit) return [target];
    const [line, x, label] = edit.guard;
    if (target.line !== line || target.x !== x || target.label !== label) return [target];
    const expand = (span: CitationSpan): PageTarget => {
      let title = target.title;
      if (span.label && title?.endsWith(label)) {
        title = span.label.startsWith('같은 조')
          ? title + ' · ' + span.label
          : title.slice(0, title.length - label.length) + span.label;
      }
      return {...target, ...span, title};
    };
    const replaced = edit.replace ? edit.replace.map(expand) : [target];
    return edit.append ? [...replaced, ...edit.append.map(expand)] : replaced;
  });
}

export function repairCitationTargets(page:number,raw:PageTarget[]){
  const targets=raw;
  const repaired=targets.map(t=>{
    const url=t.kind==='case'&&t.label?destinations[t.label]:undefined;
    return url?{...t,url}:t;
  }).concat(extra[String(page)]??[]);
  return applyCitationSpans(page, repaired);
}
