import {wordKey,specificKey} from './search-word.mjs';
import {normalize} from './search-utils.mjs';

export function matchesSection(record, section) {
  if (section === 'Arabic' || section === 'Translation') return record.kind === 'Quran';
  // A study may belong to several collections. Its primary label is unchanged.
  if (section === 'Independent') return record.kind === 'Articles' || !!record.independent;
  if (section === 'Connections') return record.kind === 'Quran' && !!(record.incoming?.length || record.outgoing?.length);
  return !section || (section === 'Studies' || section === 'Articles'
    ? ['Articles', 'Terminology'].includes(record.kind)
    : record.kind === section);
}

export function resultGroups(records, section) {
  // Keep the existing ranking, including direct verse results before inferred
  // root matches. The first hit in each section determines its position.
  const groups = new Map();
  for (const record of records) {
    const key = ['Independent','Connections'].includes(section) ? section : record.kind;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(record);
  }
  return groups;
}

export function queryContext(query, catalog) {
  const key = normalize(query), quoted = /^\s*".+"\s*$/.test(query);
  const studies = quoted ? [] : catalog.records.filter(r => r.aliases?.includes(key));
  const studyUrls = new Set(studies.map(r => r.url));
  const explicitRoot = !quoted && catalog.rootForms.includes(key);
  const arabic = wordKey(query);
  const {keys,forms} = catalog.lexicon;
  const precise=specificKey(query.trim());
  const term=precise && Object.hasOwn(keys,precise) ? precise : arabic;
  const ids = !quoted && !explicitRoot && Object.hasOwn(keys,term) ? keys[term] : [];
  const roots = new Set(ids.map(id=>forms[id][0]));
  if (!quoted && !roots.size && Object.hasOwn(catalog.rootWords,key)) {
    for (const root of catalog.rootWords[key]) roots.add(root);
  }
  // Each lemma belongs to a reader root. Compare verb forms within that
  // root only. A shared pattern is evidence of proximity, not synonymy.
  const tiers = new Map(ids.map(id=>[id,0]));
  if (roots.size) forms.forEach((form,id)=>{
    if (!form || tiers.has(id) || !roots.has(form[0])) return;
    const [root,pattern,role] = form;
    const formNumber=pattern || (role==='participle' ? 'I' : '');
    const near = formNumber && ids.some(i=>forms[i][0]===root && (forms[i][1] || 'I')===formNumber);
    tiers.set(id,near ? (role==='verb' ? 1 : 2) : 3);
  });
  return {key, quoted, studies, studyUrls, roots, explicitRoot, arabic, tiers, hasLemma:ids.length>0};
}

// Keep multiword matches within one field, with strict boundaries in Arabic.
function literalPositions(value,key,quoted) {
  if (!key || !value || !value.includes(key.split(' ',1)[0])) return [];
  const words=value.split(' '), terms=key.split(' ');
  const matches=[];
  if (quoted && terms.length>1) {
    for (let i=0;i<=words.length-terms.length;i++) {
      if (terms.every((term,j)=>words[i+j]===term)) terms.forEach((_,j)=>matches.push(i+j));
    }
  } else if (terms.every(term=>words.includes(term))) {
    words.forEach((word,i)=>{if (terms.includes(word)) matches.push(i);});
  }
  return matches;
}

function translationTerms(value,{key,quoted}) {
  if (!key || !value) return '';
  if (quoted) return (' '+value+' ').includes(' '+key+' ') ? key : '';
  const words=value.split(' '), matches=new Set();
  for (const term of key.split(' ')) {
    // Keep the complete matched word (e.g. اسلامشان) for highlighting.
    const prefix=/^[\p{Script=Arabic}]{3,}$/u.test(term);
    const found=words.filter(word=>word===term || (prefix && word.startsWith(term)));
    if (!found.length) return '';
    for (const word of found) matches.add(word);
  }
  return [...matches].join(' ');
}

function verseMatch(record,hit,context,section) {
  const {arabic,quoted,explicitRoot,hasLemma,roots,studyUrls,tiers}=context;
  const translationMatch=section!=='Arabic' && hit ? translationTerms(record.translationSearch,context) : '';
  const primary=[], related=[];
  let tier=Infinity, literal=false;
  if (section!=='Translation') {
    // A translated search alias such as "fasting" is useful in combined
    // search, but does not count as a word in the Arabic text.
    const allowRoot=section!=='Arabic' || explicitRoot || hasLemma;
    if (allowRoot && roots.size && record.roots.some(root=>roots.has(root))) {
      record.wordForms.forEach((id,i)=>{
        const level=tiers.get(id);
        if (level===undefined) return;
        (level===0 ? primary : related).push(i);
        tier=Math.min(tier,level);
      });
    }
    if (!explicitRoot && /\p{Script=Arabic}/u.test(arabic)) {
      for (const position of literalPositions(record.arabicSearch,arabic,quoted)) {
        const i=record.buttonAt?.[position] ?? position;
        if ((!hasLemma || !record.wordForms[i]) && !primary.includes(i)) primary.push(i);
        if (primary.includes(i)) literal=true;
      }
      if (primary.length) tier=0;
    }
    if (section!=='Arabic' && !hasLemma && !quoted && tier===Infinity && studyUrls.size
        && record.concepts?.some(url=>studyUrls.has(url))) tier=5;
  }
  if (translationMatch && tier>4) tier=4;
  if (tier===Infinity) return null;
  const reason=tier===5 ? 'concept' : tier>=1 && tier<=3 ? 'root' : '';
  return {...record,hit,reason,tier,primary,related,literal,translationMatch,bucket:'Quran'};
}

export function rankResults(hits, catalog, query, section = '') {
  const context = queryContext(query, catalog);
  const matched = new Map();
  for (const hit of hits) {
    if ((!context.explicitRoot || section==='Translation') && hit.words?.length) matched.set(hit.id,hit);
  }
  const candidates = [];
  for (const record of catalog.records) {
    if (!matchesSection(record, section)) continue;
    const hit=matched.get(record.id);
    if (record.kind === 'Quran') {
      const verse=verseMatch(record,hit,context,section);
      if (verse) candidates.push(verse);
      continue;
    }
    let reason = '';
    if (context.studyUrls.has(record.url)) reason = 'concept';
    if (context.explicitRoot && record.annotatedRoots?.some(root=>context.roots.has(root))) reason = 'concept';
    if (record.kind === 'Roots' && context.roots.has(record.root)) reason = 'root';
    if (!hit && !reason) continue;
    const bucket = record.kind === 'Principles' ? 'Principles'
      : record.kind === 'Roots' && context.roots.has(record.root) ? 'MatchedRoots' : 'Relevant';
    const title = normalize(record.title);
    const titleMatch = title === context.key ? 3
      : (' '+title+' ').includes(' '+context.key+' ') ? 2 : 0;
    const priority = record.kind === 'Guide' ? -1
      : record.kind === 'Principles' ? (title === context.key ? 4 : context.studyUrls.has(record.url) ? 3 : titleMatch)
      : context.studyUrls.has(record.url) ? 4 : titleMatch;
    candidates.push({...record,hit,reason,bucket,priority,score:hit?.score || 0});
  }
  const bands = {Quran: 0, Principles: 1, MatchedRoots: 2, Relevant: 3};
  return candidates.sort((a,b) => bands[a.bucket] - bands[b.bucket]
    || (a.bucket==='Quran' ? a.tier-b.tier || b.literal-a.literal || a.chapter-b.chapter || a.verseNumber-b.verseNumber
      : b.priority - a.priority || b.score - a.score || a.url.localeCompare(b.url)));
}

export function parseReference(value, surahs) {
  const raw = String(value).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
    .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/：/g,':').trim();
  const numeric = raw.match(/^(\d{1,3})\s*[:/\-]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/);
  let chapter, start, end;
  if (numeric) [chapter,start,end] = [Number(numeric[1]),Number(numeric[2]),Number(numeric[3] || numeric[2])];
  else {
    const named = raw.match(/^(.+?)\s+(?:verse\s+|آیه\s+|آية\s+)?(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/i);
    if (!named) return null;
    const compact = s => normalize(s).replace(/^al /,'').replace(/ /g,'');
    const surah = surahs.find(s => [s.enName,s.faName,s.enMeaning,s.faMeaning,...s.aliases.split(' ')]
      .some(name => compact(name) === compact(named[1])));
    if (!surah) return null;
    [chapter,start,end] = [surah.number,Number(named[2]),Number(named[3] || named[2])];
  }
  const max = surahs.find(s => s.number === chapter)?.ayahs;
  return {chapter,start,end,valid: Boolean(max && start >= 1 && end >= start && end <= max)};
}

export function referenceResults(reference, catalog, section = '') {
  if (!reference.valid) return [];
  const verses = catalog.records.filter(r => r.kind === 'Quran' && r.chapter === reference.chapter
    && r.verseNumber >= reference.start && r.verseNumber <= reference.end)
    .sort((a,b) => a.verseNumber - b.verseNumber).map(r => ({...r,bucket:'Quran',reason:''}));
  if (!section || ['Quran','Arabic','Translation'].includes(section)) return verses;
  if (section === 'Reflection') {
    const byVerse = new Map(catalog.records.filter(r=>r.kind==='Reflection').map(r=>[r.url.replace('?in=reflection',''),r]));
    return verses.map(r=>byVerse.get(r.url)).filter(Boolean);
  }
  if (section === 'Roots') {
    const roots = new Set(verses.flatMap(r=>r.roots));
    return catalog.records.filter(r=>r.kind==='Roots' && roots.has(r.root)).sort((a,b)=>a.url.localeCompare(b.url));
  }
  return verses.filter(r=>matchesSection(r,section));
}

// Literal, unexpanded search for individual Arabic words and quoted passages.
export function arabicResults(catalog, query) {
  const key=wordKey(query), quoted=/^\s*".+"\s*$/.test(query);
  return catalog.records.filter(r=>r.kind==='Quran' && literalPositions(r.arabicSearch,key,quoted).length)
    .sort((a,b)=>a.chapter-b.chapter || a.verseNumber-b.verseNumber)
    .map(r=>({...r,bucket:'Quran',reason:''}));
}
